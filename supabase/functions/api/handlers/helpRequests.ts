// Help requests. A support worker taps Help in the app: their managers (admins)
// are emailed straight away and, once the help_requests table exists, see a live
// alert in the app until someone acknowledges and resolves it. The worker also
// gets the managers' phone numbers so they can ring someone.
//
// Actions: contacts, create, mine, open (managers), update (managers).
import { createAppClient } from '../../_shared/server.ts';
import { pushToUsers } from '../../_shared/push.ts';

// The checklist a worker ticks (keep in step with src/lib/helpReasons.js).
export const HELP_REASONS: Record<string, string> = {
  need_help: 'Help needed',
  worker_unsafe: 'I feel or am unsafe',
  client_unwell: 'Client unwell',
  behaviour: 'Behaviours of concern',
  code_yellow: 'Code Yellow',
  code_orange: 'Code Orange',
};
// Raised by the server or by older versions of the app.
const OTHER_REASONS: Record<string, string> = {
  not_clocked_off: 'Not clocked off after the shift',
  need_backup: 'Need another worker / backup',
  worker_injured: 'Worker injured or unwell',
  other: 'Other',
};
export const reasonLabel = (id: string) => HELP_REASONS[id] || OTHER_REASONS[id] || 'Other';

// The table is added by a SQL script run by hand; cope until it exists.
const missingTable = (error: any) => /help_requests/.test(error?.message || '') && /(does not exist|Could not find|schema cache)/i.test(error?.message || '');
const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const coord = (value: unknown, limit: number) => (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit ? value : null);

async function handler(req: Request) {
  try {
    const app = createAppClient(req);
    if (!(await app.auth.isAuthenticated())) return Response.json({ error: 'Please sign in.' }, { status: 401 });
    const user = await app.auth.me();
    const manager = user.role === 'admin';
    const service = app.asServiceRole.entities;
    const body = await req.json().catch(() => ({}));
    const action = body.action || 'contacts';
    const fail = (error: string, status = 400) => Response.json({ error }, { status });

    const listAdmins = async () => {
      const users = await service.User.list().catch(() => []);
      return (Array.isArray(users) ? users : (users.items || [])).filter((u: any) => u.role === 'admin' && u.id !== user.id);
    };
    const contactsOf = (admins: any[]) => admins.filter((u: any) => u.phone).map((u: any) => ({ name: u.full_name || u.email || 'Manager', phone: String(u.phone) }));

    if (action === 'contacts') return Response.json({ contacts: contactsOf(await listAdmins()) });

    if (action === 'create') {
      const picked = Array.isArray(body.reasons) ? body.reasons : [body.reason];
      const reasons = Object.keys(HELP_REASONS).filter((id) => picked.includes(id));
      if (!reasons.length) reasons.push('need_help');
      const reason = reasons[0];
      const called000 = body.called_000 === true;
      const reasonText = `${called000 ? '000 HAS BEEN CALLED · ' : ''}${reasons.map(reasonLabel).join(', ')}`;
      const message = clean(body.message, 1000);
      const latitude = coord(body.latitude, 90);
      const longitude = latitude == null ? null : coord(body.longitude, 180);
      const shiftId = clean(body.shift_id, 100);
      let shift: any = null;
      if (shiftId) {
        shift = await service.Shift.get(shiftId).catch(() => null);
        if (shift && shift.worker_id !== user.id && !manager) shift = null;
      }
      const client = shift?.client_id ? await service.Client.get(shift.client_id).catch(() => null) : null;
      const name = user.full_name || user.email || 'A support worker';
      const record = {
        worker_id: user.id, worker_name: name, worker_phone: String(user.phone || ''),
        shift_id: shift?.id || '', client_id: client?.id || '', client_name: client?.full_name || '',
        reason, reasons, called_000: called000, message, latitude, longitude, status: 'open',
      };

      let saved: any = null;
      try { saved = await service.HelpRequest.create(record); }
      catch (error) {
        if (/reasons|called_000/.test((error as Error).message || '')) {
          // Database not updated with the checklist columns yet: keep the summary in the message.
          const { reasons: _r, called_000: _c, ...older } = record;
          saved = await service.HelpRequest.create({ ...older, message: [reasonText, message].filter(Boolean).join(' · ') }).catch(() => null);
        } else if (!missingTable(error)) throw error;
      }

      const admins = await listAdmins();
      await pushToUsers(admins.map((u: any) => u.id), { title: `${called000 ? '000 CALLED – ' : ''}HELP: ${name}`, body: `${reasonText}${client ? ` · with ${client.full_name}` : ''}${message ? ` · ${message}` : ''}`, url: '/', tag: `help-${saved?.id || Date.now()}`, requireInteraction: true });
      const emails = admins.filter((u: any) => u.email).map((u: any) => u.email);
      if (emails.length) {
        const origin = req.headers.get('Origin') || 'https://caresyncpro1.com';
        const when = new Date().toLocaleString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'medium', timeStyle: 'short' });
        const subject = `${called000 ? '000 CALLED – ' : ''}HELP REQUEST – ${name}${client ? ` with ${client.full_name}` : ''}`;
        const text = `${name} has pressed Help in the app and needs assistance now.

${called000 ? '000 HAS BEEN CALLED.\n' : ''}Ticked: ${reasons.map(reasonLabel).join(', ')}
${message ? `Message: ${message}\n` : ''}When: ${when}
${client ? `Participant: ${client.full_name}\n` : ''}${shift ? `Shift: ${shift.date} ${shift.start_time}–${shift.end_time}${shift.support_setting === 'centre_based' && shift.centre_address ? ` at ${shift.centre_address}` : client?.address ? ` at ${client.address}` : ''}\n` : ''}${latitude != null ? `Worker's location: https://maps.google.com/?q=${latitude},${longitude}\n` : ''}${record.worker_phone ? `Call ${name}: ${record.worker_phone}\n` : ''}
Please contact them straight away. If anyone is in danger, call 000.
${saved ? `\nOpen the app: ${origin}/` : ''}`;
        await Promise.allSettled(emails.map((to: string) => app.asServiceRole.integrations.Core.SendEmail({ to, subject, text })));
      }
      return Response.json({ ok: true, id: saved?.id || '', emailed: emails.length, contacts: contactsOf(admins) });
    }

    if (action === 'mine') {
      try { return Response.json({ items: await service.HelpRequest.filter({ worker_id: user.id }, '-created_date', 20) }); }
      catch (error) { if (missingTable(error)) return Response.json({ items: [], setup_needed: true }); throw error; }
    }

    if (action === 'open') {
      if (!manager) return fail('Only managers can see help requests.', 403);
      try { return Response.json({ items: await service.HelpRequest.filter({ status: { $in: ['open', 'acknowledged'] } }, '-created_date', 50) }); }
      catch (error) { if (missingTable(error)) return Response.json({ items: [], setup_needed: true }); throw error; }
    }

    if (action === 'update') {
      if (!manager) return fail('Only managers can update help requests.', 403);
      const status = ['acknowledged', 'resolved'].includes(body.status) ? body.status : null;
      if (!status) return fail('Choose acknowledged or resolved.');
      const existing = await service.HelpRequest.get(clean(body.id, 100)).catch(() => null);
      if (!existing) return fail('Help request not found.', 404);
      const by = user.full_name || user.email || 'Manager';
      const now = new Date().toISOString();
      const patch = status === 'acknowledged'
        ? { status, acknowledged_by: by, acknowledged_at: now }
        : { status, resolved_by: by, resolved_at: now, ...(existing.acknowledged_at ? {} : { acknowledged_by: by, acknowledged_at: now }) };
      return Response.json({ record: await service.HelpRequest.update(existing.id, patch) });
    }

    return fail('Unknown action.');
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Unable to send your help request.' }, { status: 500 });
  }
}

export default handler;
