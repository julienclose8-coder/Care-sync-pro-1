// Incident reports. A support worker reports an incident; it goes straight to the
// managers (admins), who are emailed and see it in the app. Managers review it and
// record NDIS Commission / SafeWork notifications. Reports are never deleted.
//
// Actions: access, context, list, get, create, review.
import { createAppClient } from '../../_shared/server.ts';
import {
  INCIDENT_TYPES, BODY_PARTS, INJURY_KINDS, TREATMENTS, PERSON_ROLES, EMERGENCY_SERVICES,
  INCIDENT_STATUSES, REPORTABLE_CATEGORIES, keys, label, looksReportable,
} from '../../_shared/incidents.js';

class Invalid extends Error {}

// The table is added by a SQL script run by hand; cope until it exists.
const missingTable = (error: any) => /incident_reports|linked_note_ids/.test(error?.message || '') && /(does not exist|Could not find|schema cache)/i.test(error?.message || '');

function text(value: unknown, max: number, required = false) {
  if (value == null || value === '') {
    if (required) throw new Invalid('Please fill in the required fields.');
    return '';
  }
  if (typeof value !== 'string' || value.length > max) throw new Invalid('Some answers are too long. Please shorten them.');
  const v = value.trim();
  if (required && !v) throw new Invalid('Please fill in the required fields.');
  return v;
}
const pick = (value: unknown, options: string[], fallback = '') => (typeof value === 'string' && options.includes(value) ? value : fallback);
const pickMany = (value: unknown, options: string[]) => (Array.isArray(value) ? [...new Set(value.filter(v => typeof v === 'string' && options.includes(v)))] : []);
const ids = (value: unknown, max = 20) => (Array.isArray(value) ? [...new Set(value.filter(v => typeof v === 'string' && v.length > 0 && v.length <= 100))].slice(0, max) : []);
const dateOnly = (value: unknown) => {
  const v = text(value, 10);
  if (v && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))) throw new Invalid('Enter a valid date.');
  return v || null;
};

async function handler(req: Request) {
  try {
    const app = createAppClient(req);
    if (!(await app.auth.isAuthenticated())) return Response.json({ error: 'Please sign in.' }, { status: 401 });
    const user = await app.auth.me();
    const manager = user.role === 'admin';
    const service = app.asServiceRole.entities;
    const body = await req.json().catch(() => ({}));
    const action = body.action || 'list';
    const fail = (error: string, status = 400) => Response.json({ error }, { status });
    const name = user.full_name || user.email || 'App user';

    // Clients this person may report about: all for managers, assigned for workers.
    const myClients = async () => {
      if (manager) return (await service.Client.list('full_name', 1000)).filter((c: any) => c.status !== 'archived');
      const [shifts, team] = await Promise.all([
        service.Shift.filter({ worker_id: user.id }, '-date', 500),
        service.SupportTeamMember.filter({ worker_id: user.id, status: 'approved' }, '-created_date', 200),
      ]);
      const clientIds = [...new Set([...shifts.map((s: any) => s.client_id), ...team.map((t: any) => t.client_id)].filter(Boolean))];
      return clientIds.length ? service.Client.filter({ id: { $in: clientIds } }, 'full_name', 500) : [];
    };
    const notesFor = async (clientId: string) => {
      const notes = await service.CareNote.filter({ client_id: clientId }, '-created_date', 50);
      return notes
        .filter((n: any) => n.note_category !== 'locked_concern' && (n.status !== 'draft' || n.author_id === user.id))
        .map((n: any) => ({ id: n.id, author_name: n.author_name, note_category: n.note_category, created_date: n.created_date, content: String(n.content || '').slice(0, 400) }));
    };
    const ownReport = (r: any) => {
      if (manager) return r;
      // Workers see what they sent and its progress, not the manager's working notes.
      const { manager_actions, reportable, reportable_category, commission_notified_at, safework_notified_at, family_informed, activity, ...visible } = r;
      return visible;
    };

    if (action === 'access') {
      try { await service.IncidentReport.count({ reporter_id: user.id }); }
      catch (error) { if (missingTable(error)) return Response.json({ can_manage: manager, setup_needed: true }); throw error; }
      const waiting = manager ? await service.IncidentReport.count({ status: 'submitted' }) : 0;
      return Response.json({ can_manage: manager, waiting });
    }

    if (action === 'context') {
      const clients = await myClients();
      const clientId = typeof body.client_id === 'string' ? body.client_id : '';
      const notes = clientId && clients.some((c: any) => c.id === clientId) ? await notesFor(clientId) : [];
      return Response.json({
        clients: clients.map((c: any) => ({ id: c.id, full_name: c.full_name })),
        notes,
        me: { id: user.id, name },
      });
    }

    if (action === 'list') {
      const filter: Record<string, unknown> = manager && body.scope !== 'mine' ? {} : { reporter_id: user.id };
      if (body.status) filter.status = pick(body.status, keys(INCIDENT_STATUSES), 'submitted');
      if (typeof body.client_id === 'string' && body.client_id) filter.client_id = body.client_id;
      try {
        const records = await service.IncidentReport.filter(filter, '-occurred_at', 100);
        return Response.json({ can_manage: manager, records: records.map(ownReport) });
      } catch (error) {
        if (missingTable(error)) return Response.json({ can_manage: manager, setup_needed: true, records: [] });
        throw error;
      }
    }

    if (action === 'get') {
      const record = await service.IncidentReport.get(text(body.id, 100, true)).catch(() => null);
      if (!record || (!manager && record.reporter_id !== user.id)) return fail('Incident report not found.', 404);
      const linked = record.linked_note_ids?.length ? await service.CareNote.filter({ id: { $in: record.linked_note_ids } }, 'created_date', 20) : [];
      const notes = linked
        .filter((n: any) => n.note_category !== 'locked_concern' || n.author_id === user.id)
        .map((n: any) => ({ id: n.id, author_name: n.author_name, note_category: n.note_category, created_date: n.created_date, content: n.content }));
      return Response.json({ record: ownReport(record), notes, can_manage: manager });
    }

    if (action === 'create') {
      const clients = await myClients();
      const clientId = text(body.client_id, 100);
      const client = clientId ? clients.find((c: any) => c.id === clientId) : null;
      if (clientId && !client) return fail('You can only report incidents for participants you support.', 403);

      const occurred = text(body.occurred_at, 40);
      const occurredAt = occurred && !Number.isNaN(Date.parse(occurred)) ? new Date(occurred) : new Date();
      if (occurredAt.getTime() > Date.now() + 10 * 60 * 1000) return fail('The incident time cannot be in the future.');

      const types = pickMany(body.incident_types, keys(INCIDENT_TYPES));
      if (!types.length) return fail('Choose what kind of incident it was.');
      const whatHappened = text(body.what_happened, 10000, true);
      const anyoneInjured = body.anyone_injured === true;

      const injuries = anyoneInjured ? (Array.isArray(body.injuries) ? body.injuries : []).slice(0, 10).map((i: any) => ({
        name: text(i?.name, 160, true),
        role: pick(i?.role, keys(PERSON_ROLES), 'other'),
        body_parts: pickMany(i?.body_parts, keys(BODY_PARTS)),
        injury_kinds: pickMany(i?.injury_kinds, keys(INJURY_KINDS)),
        treatment: pick(i?.treatment, keys(TREATMENTS), 'none'),
        details: text(i?.details, 2000),
      })) : [];
      if (anyoneInjured && !injuries.length) return fail('Add who was injured.');
      if (injuries.some((i: any) => !i.body_parts.length)) return fail('Tap where on the body each person was injured.');

      const people = (Array.isArray(body.people_involved) ? body.people_involved : []).slice(0, 20)
        .map((p: any) => ({ name: text(p?.name, 160), role: pick(p?.role, keys(PERSON_ROLES), 'other'), details: text(p?.details, 500) }))
        .filter((p: any) => p.name);

      const photos = (Array.isArray(body.photos) ? body.photos : [])
        .filter((p: unknown) => typeof p === 'string' && p.startsWith(`storage:documents/${user.id}/`) && p.length < 400)
        .slice(0, 10);

      let noteIds = ids(body.linked_note_ids);
      if (noteIds.length) {
        if (!client) return fail('Choose the participant before linking notes.');
        const allowed = new Set((await notesFor(client.id)).map((n: any) => n.id));
        noteIds = noteIds.filter(id => allowed.has(id));
      }

      // Match the support (shift) the worker was on, if any.
      let shiftId = text(body.shift_id, 100);
      if (client && !shiftId) {
        const day = occurredAt.toISOString().slice(0, 10);
        const shifts = await service.Shift.filter({ client_id: client.id, worker_id: user.id, date: day }, 'start_time', 1);
        shiftId = shifts[0]?.id || '';
      }

      const now = new Date().toISOString();
      const record = {
        reference: `IR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
        client_id: client?.id || '', client_name: client?.full_name || '', shift_id: shiftId,
        reporter_id: user.id, reporter_name: name,
        occurred_at: occurredAt.toISOString(), location: text(body.location, 300),
        incident_types: types, what_happened: whatHappened, immediate_actions: text(body.immediate_actions, 5000),
        emergency_services: pickMany(body.emergency_services, keys(EMERGENCY_SERVICES)),
        anyone_injured: anyoneInjured, injuries, people_involved: people, photos, linked_note_ids: noteIds,
        possibly_reportable: looksReportable({ incident_types: types, injuries }),
        status: 'submitted',
        activity: [{ at: now, by: name, text: 'Incident report sent to manager.' }],
      };
      let saved;
      try { saved = await service.IncidentReport.create(record); }
      catch (error) {
        if (missingTable(error)) return fail('Incident reports are not switched on yet. Please tell your manager, and report this incident by phone for now.', 503);
        throw error;
      }

      // Tell the managers straight away.
      const admins = await service.User.list().catch(() => []);
      const emails = (Array.isArray(admins) ? admins : []).filter((u: any) => u.role === 'admin' && u.email && u.id !== user.id).map((u: any) => u.email);
      if (emails.length) {
        const origin = req.headers.get('Origin') || 'https://caresyncpro1.com';
        const when = occurredAt.toLocaleString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'medium', timeStyle: 'short' });
        const injuredLines = injuries.map((i: any) => `- ${i.name} (${label(PERSON_ROLES, i.role)}): ${i.body_parts.map((b: string) => label(BODY_PARTS, b)).join(', ')}${i.injury_kinds.length ? ` · ${i.injury_kinds.map((k: string) => label(INJURY_KINDS, k)).join(', ')}` : ''} · ${label(TREATMENTS, i.treatment)}`).join('\n');
        const subject = `${record.possibly_reportable ? 'URGENT – possible reportable incident' : 'Incident report'} ${record.reference}${client ? ` – ${client.full_name}` : ''}`;
        const text = `${name} has sent an incident report.

Reference: ${record.reference}
When: ${when}
Participant: ${client?.full_name || 'Not about a participant'}
Where: ${record.location || 'Not given'}
Type: ${types.map(t => label(INCIDENT_TYPES, t)).join(', ')}
Injuries: ${anyoneInjured ? `\n${injuredLines}` : 'No one injured'}
${record.emergency_services.length ? `Emergency services: ${record.emergency_services.map((e: string) => label(EMERGENCY_SERVICES, e)).join(', ')}\n` : ''}
What happened:
${whatHappened}
${record.possibly_reportable ? '\nThis may be an NDIS reportable incident. If it is, notify the NDIS Commission through the Commission Portal within 24 hours of becoming aware of it (5 business days for an unauthorised restrictive practice that caused no harm).\n' : ''}
Open the report: ${origin}/incidents?id=${saved.id}`;
        await Promise.allSettled(emails.map((to: string) => app.asServiceRole.integrations.Core.SendEmail({ to, subject, text })));
      }
      return Response.json({ record: ownReport(saved) });
    }

    if (action === 'review') {
      if (!manager) return fail('Only managers can review incident reports.', 403);
      const existing = await service.IncidentReport.get(text(body.id, 100, true)).catch(() => null);
      if (!existing) return fail('Incident report not found.', 404);
      const status = pick(body.status, keys(INCIDENT_STATUSES), existing.status);
      const reportable = body.reportable === true ? true : body.reportable === false ? false : null;
      const category = reportable ? pick(body.reportable_category, keys(REPORTABLE_CATEGORIES)) : '';
      if (reportable && !category) return fail('Choose the reportable incident type.');
      const outcome = text(body.outcome, 5000);
      if (status === 'closed' && !outcome) return fail('Record the outcome before closing the report.');
      if (status === 'closed' && reportable && !body.commission_notified_at) return fail('Record the date the NDIS Commission was notified before closing a reportable incident.');
      if ((existing.activity || []).length >= 200) return fail('This report has reached its activity limit.');
      const now = new Date().toISOString();
      const changes = {
        status, reportable, reportable_category: category,
        commission_notified_at: dateOnly(body.commission_notified_at),
        safework_notified_at: dateOnly(body.safework_notified_at),
        family_informed: body.family_informed === true ? true : body.family_informed === false ? false : null,
        manager_actions: text(body.manager_actions, 10000), outcome,
        reviewed_by: name, reviewed_at: now,
        activity: [...(existing.activity || []), { at: now, by: name, text: `Review saved: ${label(INCIDENT_STATUSES, status)}.` }],
      };
      const saved = await service.IncidentReport.update(existing.id, changes);
      return Response.json({ record: saved });
    }

    return fail('Choose a valid incident action.');
  } catch (error) {
    if (error instanceof Invalid) return Response.json({ error: error.message }, { status: 400 });
    console.error('incidents', error);
    return Response.json({ error: 'Unable to complete this incident report action. Please try again.' }, { status: 500 });
  }
}

export default handler;
