// Timed shift alerts, run every minute by the `cron` function (pg_cron).
//
//   15 min before start, not clocked on   -> worker: "Your shift starts in 15 minutes"
//   at finish time, still clocked on       -> worker: "It's finishing time"
//   5 min after finish, still clocked on   -> worker: "Please clock off"
//   15 min after finish, still clocked on  -> worker: check-in request (are you OK?)
//   30 min after finish, still clocked on  -> managers: alert in the app + phone notification
//   35 min after finish, managers have not responded to that alert -> managers emailed
//
// Each alert is sent once per shift: a row in shift_alerts (unique shift + kind)
// is claimed before sending.
import { serviceDb, sendEmail } from './server.ts';
import { pushToUsers } from './push.ts';
import { clockText, shiftTimes, sydneyDate } from './sydneyTime.ts';

const MIN = 60 * 1000;
const STALE = 6 * 60 * MIN; // ignore shifts that ended more than 6 hours ago

export const CHECK_IN_ANSWERS: Record<string, string> = {
  finishing: "I'm OK, clocking off now",
  running_late: "I'm OK, still working (running late)",
  forgot: 'I already left and forgot to clock off',
  need_help: 'I need help',
};

type Kind = 'start_15' | 'finish' | 'finish_5' | 'checkin_15' | 'manager_30' | 'manager_email_35';

export function dueKinds(shift: any, now: number): Kind[] {
  const { start, end } = shiftTimes(shift);
  if (now - end > STALE) return [];
  const live = !!shift.clock_in && !shift.clock_out;
  const kinds: Kind[] = [];
  if (!shift.clock_in && now >= start - 15 * MIN && now < start) kinds.push('start_15');
  if (live && now >= end && now < end + 5 * MIN) kinds.push('finish');
  if (live && now >= end + 5 * MIN && now < end + 15 * MIN) kinds.push('finish_5');
  if (live && now >= end + 15 * MIN && now < end + 30 * MIN) kinds.push('checkin_15');
  if (live && now >= end + 30 * MIN) kinds.push('manager_30');
  if (live && now >= end + 35 * MIN) kinds.push('manager_email_35');
  return kinds;
}

const missing = (error: any) => /(does not exist|Could not find|schema cache)/i.test(error?.message || '');

export async function runShiftAlerts(now = Date.now(), origin = 'https://caresyncpro1.com') {
  const db = serviceDb();
  const dates = [sydneyDate(now - 24 * 60 * MIN), sydneyDate(now), sydneyDate(now + 24 * 60 * MIN)];
  const { data: shifts, error } = await db.from('shifts').select('*').in('date', dates).eq('status', 'scheduled').not('worker_id', 'is', null);
  if (error) throw error;

  const due = (shifts || []).filter((s: any) => !s.needs_replacement).map((s: any) => ({ shift: s, kinds: dueKinds(s, now) })).filter((d) => d.kinds.length);
  if (!due.length) return { checked: shifts?.length || 0, sent: 0 };

  const clientIds = [...new Set(due.map((d) => d.shift.client_id))];
  const { data: clients } = await db.from('clients').select('id, full_name, address').in('id', clientIds);
  const clientName = (id: string) => clients?.find((c: any) => c.id === id)?.full_name || 'your client';

  const adminCache = new Map<string, any[]>();
  const adminsOf = async (orgId: string) => {
    if (!adminCache.has(orgId)) {
      const { data } = await db.from('profiles').select('id, email, full_name, phone').eq('organisation_id', orgId).eq('role', 'admin');
      adminCache.set(orgId, data || []);
    }
    return adminCache.get(orgId)!;
  };

  // Claims an alert. True only for the one run that gets to send it.
  const claim = async (shift: any, kind: Kind, detail: Record<string, unknown> = {}) => {
    const { data, error: claimError } = await db.from('shift_alerts')
      .upsert({ shift_id: shift.id, kind, organisation_id: shift.organisation_id, detail }, { onConflict: 'shift_id,kind', ignoreDuplicates: true })
      .select('id');
    if (claimError) throw claimError;
    return !!data?.length;
  };
  const alertRow = async (shiftId: string, kind: string) => (await db.from('shift_alerts').select('*').eq('shift_id', shiftId).eq('kind', kind).maybeSingle()).data;

  let sent = 0;
  for (const { shift, kinds } of due) {
    const name = clientName(shift.client_id);
    const { start, end } = shiftTimes(shift);
    // Only the latest stage matters if the job missed some minutes.
    for (const kind of kinds) {
      try {
        if (kind === 'start_15') {
          if (!(await claim(shift, kind))) continue;
          sent += await pushToUsers([shift.worker_id], { title: 'Shift starts in 15 minutes', body: `${name} at ${clockText(start)}. Open the app to clock on when you arrive.`, url: '/', tag: `start-${shift.id}` });
        } else if (kind === 'finish') {
          if (!(await claim(shift, kind))) continue;
          sent += await pushToUsers([shift.worker_id], { title: "It's finishing time", body: `Your shift with ${name} finishes at ${clockText(end)}. Write your note and clock off.`, url: '/', tag: `finish-${shift.id}` });
        } else if (kind === 'finish_5') {
          if (!(await claim(shift, kind))) continue;
          sent += await pushToUsers([shift.worker_id], { title: 'Please clock off', body: `Your shift with ${name} finished at ${clockText(end)}. Clock off now, or check in if you're still working.`, url: '/', tag: `finish-${shift.id}`, requireInteraction: true });
        } else if (kind === 'checkin_15') {
          if (!(await claim(shift, kind))) continue;
          sent += await pushToUsers([shift.worker_id], { title: 'Check in: are you OK?', body: `You're still clocked on with ${name} (finished ${clockText(end)}). Tap to check in.`, url: `/?checkin=${shift.id}`, tag: `checkin-${shift.id}`, requireInteraction: true });
        } else if (kind === 'manager_30') {
          const reply = await alertRow(shift.id, 'checkin_reply');
          if (!(await claim(shift, kind))) continue;
          const { data: worker } = await db.from('profiles').select('full_name, email, phone').eq('id', shift.worker_id).maybeSingle();
          const workerName = worker?.full_name || worker?.email || shift.worker_name || 'A worker';
          const answer = reply?.detail?.answer ? CHECK_IN_ANSWERS[reply.detail.answer] : '';
          const message = `Still clocked on 30 minutes after the shift finished (${clockText(end)}). ${answer ? `Worker checked in: "${answer}".` : 'No reply to the check-in request.'}`;
          let helpId = '';
          const { data: help, error: helpError } = await db.from('help_requests').insert({
            worker_id: shift.worker_id, worker_name: workerName, worker_phone: worker?.phone || '', shift_id: shift.id,
            client_id: shift.client_id, client_name: name === 'your client' ? '' : name, reason: 'not_clocked_off', message,
            status: 'open', organisation_id: shift.organisation_id,
          }).select('id').single();
          if (helpError && !missing(helpError)) throw helpError;
          helpId = help?.id || '';
          await db.from('shift_alerts').update({ detail: { help_request_id: helpId } }).eq('shift_id', shift.id).eq('kind', kind);
          const admins = await adminsOf(shift.organisation_id);
          sent += await pushToUsers(admins.map((a: any) => a.id), { title: `${workerName} hasn't clocked off`, body: `${name}: shift finished ${clockText(end)}. ${answer ? `They said: ${answer}.` : 'No reply to check-in.'} Tap "I'm on it" in the app.`, url: '/', tag: `overdue-${shift.id}`, requireInteraction: true });
        } else if (kind === 'manager_email_35') {
          const raised = await alertRow(shift.id, 'manager_30');
          const helpId = raised?.detail?.help_request_id;
          if (helpId) {
            const { data: help } = await db.from('help_requests').select('status').eq('id', helpId).maybeSingle();
            if (help && help.status !== 'open') continue; // a manager has responded
          }
          if (!(await claim(shift, kind))) continue;
          const admins = await adminsOf(shift.organisation_id);
          const { data: worker } = await db.from('profiles').select('full_name, email, phone').eq('id', shift.worker_id).maybeSingle();
          const workerName = worker?.full_name || worker?.email || shift.worker_name || 'A worker';
          const reply = await alertRow(shift.id, 'checkin_reply');
          const answer = reply?.detail?.answer ? CHECK_IN_ANSWERS[reply.detail.answer] : '';
          const subject = `NOT CLOCKED OFF – ${workerName} with ${name}`;
          const text = `${workerName} is still clocked on 35 minutes after their shift with ${name} finished (${shift.date}, ${shift.start_time}–${shift.end_time}).

${answer ? `They checked in: "${answer}".` : 'They have not replied to the check-in request.'}
No manager has responded to the alert in the app yet.
${worker?.phone ? `\nCall ${workerName}: ${worker.phone}\n` : ''}
Please contact them to make sure they are safe. If you cannot reach them and think they are in danger, call 000.

Open the app: ${origin}/`;
          await Promise.allSettled(admins.filter((a: any) => a.email).map((a: any) => sendEmail({ to: a.email, subject, text })));
          sent += 1;
        }
      } catch (err) {
        console.error('shift alert failed', shift.id, kind, (err as Error).message);
      }
    }
  }
  return { checked: shifts?.length || 0, due: due.length, sent };
}
