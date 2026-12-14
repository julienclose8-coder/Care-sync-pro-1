// Phone notifications and shift check-ins for the app.
//
// Actions:
//   push_key      the public key the browser needs to turn notifications on
//   subscribe     save this phone/browser's push subscription for the caller
//   unsubscribe   remove it
//   test          send a test notification to the caller
//   check_in      a worker answers the "are you OK?" request after a shift ran over
//   staff_board   managers: today's shifts, who is on shift, and the alerts and
//                 check-ins sent for each (the My staff page)
import { createAppClient, serviceDb } from '../../_shared/server.ts';
import { pushToUsers, vapidKeys } from '../../_shared/push.ts';
import { CHECK_IN_ANSWERS } from '../../_shared/shiftAlerts.ts';
import { sydneyDate } from '../../_shared/sydneyTime.ts';

const missing = (error: any) => /(does not exist|Could not find|schema cache)/i.test(error?.message || '');
const text = (value: unknown, max: number) => (typeof value === 'string' && value.length <= max ? value.trim() : '');

async function handler(req: Request) {
  const app = createAppClient(req);
  if (!(await app.auth.isAuthenticated())) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  const user = await app.auth.me();
  const body = await req.json().catch(() => ({}));
  const fail = (error: string, status = 400) => Response.json({ error }, { status });
  const db = serviceDb();
  const notReady = () => fail('Phone notifications are not switched on yet. Ask your manager to finish the setup.', 503);

  if (body.action === 'push_key') {
    const keys = await vapidKeys();
    return keys ? Response.json({ public_key: keys.publicKey }) : Response.json({ public_key: null, setup_needed: true });
  }

  if (body.action === 'subscribe') {
    const sub = body.subscription || {};
    const endpoint = text(sub.endpoint, 1000);
    const p256dh = text(sub.keys?.p256dh, 200);
    const auth = text(sub.keys?.auth, 200);
    if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) return fail('That notification setup was not valid. Please try again.');
    const { error } = await db.from('push_subscriptions').upsert({ user_id: user.id, organisation_id: user.organisation_id || null, endpoint, p256dh, auth, user_agent: text(req.headers.get('User-Agent'), 300), updated_date: new Date().toISOString() }, { onConflict: 'endpoint' });
    if (error) { if (missing(error)) return notReady(); throw error; }
    return Response.json({ ok: true });
  }

  if (body.action === 'unsubscribe') {
    const endpoint = text(body.endpoint, 1000);
    if (endpoint) await db.from('push_subscriptions').delete().eq('endpoint', endpoint).eq('user_id', user.id);
    return Response.json({ ok: true });
  }

  if (body.action === 'test') {
    const sent = await pushToUsers([user.id], { title: 'Notifications are on', body: "You'll get shift reminders and alerts on this device.", url: '/' });
    return Response.json({ sent });
  }

  if (body.action === 'check_in') {
    const answer = CHECK_IN_ANSWERS[body.answer] ? body.answer : null;
    if (!answer) return fail('Choose an answer.');
    const shift = await app.asServiceRole.entities.Shift.get(text(body.shift_id, 100)).catch(() => null);
    if (!shift || shift.worker_id !== user.id) return fail('Shift not found.', 404);
    const { error } = await db.from('shift_alerts').upsert({ shift_id: shift.id, kind: 'checkin_reply', organisation_id: shift.organisation_id, detail: { answer, at: new Date().toISOString() } }, { onConflict: 'shift_id,kind' });
    if (error && !missing(error)) throw error;
    return Response.json({ ok: true, answer: CHECK_IN_ANSWERS[answer] });
  }

  if (body.action === 'staff_board') {
    if (user.role !== 'admin') return fail('Only managers can see this page.', 403);
    const service = app.asServiceRole.entities;
    const day = 24 * 3600 * 1000;
    const today = sydneyDate();
    const dates = [sydneyDate(Date.now() - day), today, sydneyDate(Date.now() + day)];
    const shifts = (await service.Shift.filter({ date: { $in: dates } }, 'date', 1000))
      .filter((s: any) => s.worker_id && s.status !== 'cancelled' && (s.date === today || (s.clock_in && !s.clock_out) || (s.date > today && s.status === 'scheduled')));
    const clientIds = [...new Set(shifts.map((s: any) => s.client_id).filter(Boolean))];
    const [clients, users] = await Promise.all([
      clientIds.length ? service.Client.filter({ id: { $in: clientIds } }, 'full_name', 500) : [],
      service.User.list('full_name', 1000).catch(() => []),
    ]);
    const people = Array.isArray(users) ? users : (users.items || []);
    let alerts: any[] = [];
    let setupNeeded = false;
    if (shifts.length) {
      const { data, error } = await db.from('shift_alerts').select('shift_id, kind, detail, created_date').eq('organisation_id', user.organisation_id).in('shift_id', shifts.map((s: any) => s.id));
      if (error) { if (missing(error)) setupNeeded = true; else throw error; }
      alerts = (data || []).map((a: any) => (a.kind === 'checkin_reply' ? { ...a, answer: CHECK_IN_ANSWERS[a.detail?.answer] || '' } : a));
    }
    return Response.json({
      today,
      setup_needed: setupNeeded,
      shifts: shifts.map((s: any) => ({ id: s.id, date: s.date, start_time: s.start_time, end_time: s.end_time, clock_in: s.clock_in, clock_out: s.clock_out, status: s.status, client_id: s.client_id, worker_id: s.worker_id, worker_name: s.worker_name, service_type: s.service_type, needs_replacement: s.needs_replacement, support_setting: s.support_setting, centre_name: s.centre_name })),
      clients: clients.map((c: any) => ({ id: c.id, full_name: c.full_name, address: c.address })),
      workers: people.filter((p: any) => shifts.some((s: any) => s.worker_id === p.id)).map((p: any) => ({ id: p.id, full_name: p.full_name || p.email, phone: p.phone || '' })),
      alerts,
    });
  }

  return fail('Unknown action.');
}

export default handler;
