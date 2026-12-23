import { createAppClient } from '../../_shared/server.ts';

async function handler(req: Request) {
  try {
    const app = createAppClient(req);
    if (!(await app.auth.isAuthenticated())) return Response.json({ error: 'Please sign in.' }, { status: 401 });
    const user = await app.auth.me();
    const body = await req.json();
    const admin = user.role === 'admin', service = app.asServiceRole.entities;
    const fail = (error, status = 400) => Response.json({ error }, { status });
    if (!['list', 'save', 'delete'].includes(body.action)) return fail('Choose a valid notes action.');
    let existing = null;
    if (body.id) {
      if (typeof body.id !== 'string' || body.id.length > 100) return fail('Choose a valid note.');
      existing = await service.CareNote.get(body.id);
      if (!existing) return fail('Note not found.', 404);
      if (existing.note_category === 'locked_concern' && existing.author_id !== user.id) return fail('Only the author can change a locked note of concern.', 403);
    if (!admin && existing.author_id !== user.id && body.action !== 'list') return fail('Only the author or an admin can change this note.', 403);
    }
    const clientId = existing?.client_id || body.client_id;
    if (typeof clientId !== 'string' || !clientId || clientId.length > 100) return fail('Choose a client.');
    const client = await app.entities.Client.get(clientId);
    if (!client) return fail('Client not found.', 404);
    if (!admin) {
      const [shifts, team] = await Promise.all([
        service.Shift.filter({ client_id: clientId, worker_id: user.id }, '-date', 1),
        service.SupportTeamMember.filter({ client_id: clientId, worker_id: user.id, status: 'approved' }, '-created_date', 1),
      ]);
      if (!shifts.length && !team.length) return fail('Notes are available only for your assigned clients.', 403);
    }
    if (body.action === 'list') {
      const notes = await service.CareNote.filter({ client_id: clientId }, '-created_date', 200);
      const visible = notes.filter(n => n.note_category !== 'locked_concern' || n.author_id === user.id);
      // Incident reports that link to these notes (managers see all; workers their own).
      // The incident_reports table may not exist yet, so this is best effort.
      const incidents = await service.IncidentReport.filter(admin ? { client_id: clientId } : { client_id: clientId, reporter_id: user.id }, '-occurred_at', 100).catch(() => []);
      const incidentsFor = id => incidents.filter(r => (r.linked_note_ids || []).includes(id)).map(r => ({ id: r.id, reference: r.reference }));
      // The support worker note is for the author and managers only.
      const shown = visible.map(n => (admin || n.author_id === user.id ? n : { ...n, worker_note: '' }));
      return Response.json({ notes: shown.map(n => ({ ...n, linked_note_ids: n.linked_note_ids || [], incidents: incidentsFor(n.id), can_manage: admin || n.author_id === user.id })), client_name: client.full_name, limited: notes.length === 200 });
    }
    if (body.action === 'delete') {
      if (!existing) return fail('Choose a note to delete.');
      await service.CareNote.delete(existing.id);
      return Response.json({ ok: true });
    }
    const categories = ['general', 'support', 'supports', 'progress', 'medication', 'observation', 'behavioural', 'behaviours', 'moods', 'locked_concern'];
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    if (!content || content.length > 20000) return fail('Enter a note of up to 20,000 characters.');
    if (!categories.includes(body.note_category)) return fail('Choose a note category.');
    const shiftId = existing?.shift_id || body.shift_id || '';
    if (typeof shiftId !== 'string' || shiftId.length > 100) return fail('Choose a valid support.');
    if (shiftId) {
      const shift = await service.Shift.get(shiftId);
      if (!shift || shift.client_id !== clientId || (!admin && shift.worker_id !== user.id)) return fail('This support is not assigned to you for this client.', 403);
    }
    const status = ['draft', 'final'].includes(body.status) ? body.status : (existing?.status || 'final');
    const payload: Record<string, any> = { content, note_category: body.note_category, status };
    // Three-part notes: evidence of support and the support worker's own note.
    const part = (value) => (typeof value === 'string' ? value.trim() : null);
    const evidence = part(body.evidence_note), workerNote = part(body.worker_note);
    if ((evidence && evidence.length > 10000) || (workerNote && workerNote.length > 10000)) return fail('Each part of the note can be up to 10,000 characters.');
    if (evidence !== null) payload.evidence_note = evidence;
    if (workerNote !== null) payload.worker_note = workerNote;
    // Notes drafted with the AI assistant are marked so they can be found and audited.
    if (!existing && body.ai_assisted === true) payload.ai_assisted = true;
    // Links to other notes about the same participant (for example another worker's
    // note about the same personal care). Only sent by the app when links are used.
    if (Array.isArray(body.linked_note_ids)) {
      const wanted = [...new Set(body.linked_note_ids.filter(id => typeof id === 'string' && id.length <= 100 && id !== existing?.id))].slice(0, 20);
      const found = wanted.length ? await service.CareNote.filter({ id: { $in: wanted }, client_id: clientId }, '-created_date', 20) : [];
      payload.linked_note_ids = found.filter(n => n.note_category !== 'locked_concern').map(n => n.id);
    }
    if (body.note_category === 'behavioural') {
      if (!['positive', 'negative'].includes(body.behavioural_subtype)) return fail('Choose a positive or negative behaviour subtype.');
      payload.behavioural_subtype = body.behavioural_subtype;
    }
    const write = (values) => (existing ? service.CareNote.update(existing.id, values) : service.CareNote.create({ ...values, client_id: clientId, shift_id: shiftId, author_id: user.id, author_name: user.full_name || user.email }));
    let note;
    const missing = (error, columns) => new RegExp(columns).test(error?.message || '');
    const marker = '(Drafted with the AI note assistant and checked by the author.)';
    try { note = await write(payload); }
    catch (error) {
      // Database not updated with the newer columns yet. First drop only the AI marker
      // column, then, if the three-part columns are missing too, keep every part in the note text.
      if (!missing(error, 'evidence_note|worker_note|ai_assisted')) throw error;
      const { ai_assisted, ...rest } = payload;
      if (ai_assisted) rest.content = `${content}\n\n${marker}`;
      try { note = await write(rest); }
      catch (retryError) {
        if (!missing(retryError, 'evidence_note|worker_note')) throw retryError;
        const { evidence_note, worker_note, ...older } = rest;
        older.content = [content, evidence_note && `Evidence of support: ${evidence_note}`, worker_note && `Support worker note: ${worker_note}`, ai_assisted && marker].filter(Boolean).join('\n\n');
        note = await write(older);
      }
    }
    return Response.json({ note });
  } catch (error) {
    return Response.json({ error: 'Unable to complete this notes action. Please try again.' }, { status: 500 });
  }
}

export default handler;
