import React, { useEffect, useState } from 'react';
import { AlarmClock, BellRing, CheckCircle2, Clock, Loader2, Mail, MessageCircle, Phone, UserCheck, UserX } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatTime } from '@/lib/format';
import { formatMinutes, minutesPastEnd, minutesUntilStart, sydneyNow } from '@/lib/shiftTiming';
import HelpRequestAlerts from '@/components/help/HelpRequestAlerts';

const ALERTS = {
  start_15: { label: 'Start reminder sent', icon: AlarmClock },
  finish: { label: 'Finishing-time reminder', icon: Clock },
  finish_5: { label: 'Clock-off reminder', icon: BellRing },
  checkin_15: { label: 'Check-in request sent', icon: MessageCircle },
  checkin_reply: { label: 'Worker replied', icon: CheckCircle2 },
  manager_30: { label: 'Managers alerted', icon: BellRing },
  manager_email_35: { label: 'Managers emailed', icon: Mail },
};
const ORDER = Object.keys(ALERTS);
const at = (iso) => new Date(iso).toLocaleTimeString('en-AU', { timeZone: 'Australia/Sydney', hour: 'numeric', minute: '2-digit' });
const tel = (phone) => `tel:${String(phone).replace(/[^\d+]/g, '')}`;

function Timeline({ alerts }) {
  if (!alerts.length) return null;
  return (
    <ol className="flex flex-wrap gap-1.5">
      {[...alerts].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).map((a) => {
        const { label, icon: Icon } = ALERTS[a.kind] || { label: a.kind, icon: Clock };
        const reply = a.kind === 'checkin_reply';
        const alarm = a.kind === 'manager_30' || a.kind === 'manager_email_35';
        return (
          <li key={a.kind} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${reply ? 'border-teal-300 bg-teal-50 text-teal-900' : alarm ? 'border-red-300 bg-red-50 text-red-800' : 'bg-muted text-muted-foreground'}`}>
            <Icon className="h-3 w-3" /> {reply ? `"${a.answer || 'Checked in'}"` : label} · {at(a.created_date)}
          </li>
        );
      })}
    </ol>
  );
}

function StaffCard({ shift, worker, client, alerts, tone, status, children }) {
  const name = worker?.full_name || shift.worker_name || 'Support worker';
  return (
    <div className={`rounded-xl border bg-card p-4 space-y-2 ${tone}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold truncate">{name}</p>
          <p className="text-sm text-muted-foreground truncate">with {client?.full_name || 'client'} · {shift.service_type || 'Support'}</p>
        </div>
        <div className="text-right">
          {status}
          <p className="text-xs text-muted-foreground">Rostered {formatTime(shift.start_time)} – {formatTime(shift.end_time)}</p>
        </div>
      </div>
      {children}
      <Timeline alerts={alerts} />
      {worker?.phone && <Button asChild size="sm" variant="outline"><a href={tel(worker.phone)}><Phone className="h-4 w-4" /> Call {name.split(' ')[0]}</a></Button>}
    </div>
  );
}

// My staff: live view of support workers today. Who is on shift now, who is
// running over or late, help requests, and every reminder and check-in sent.
export default function MyStaffSection() {
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(sydneyNow);

  const load = async () => {
    try { const { data } = await api.functions.invoke('shiftAlerts', { action: 'staff_board' }); setBoard(data); setError(''); }
    catch (err) { setError(err.response?.data?.error || 'Could not load your staff.'); }
    setNow(sydneyNow());
  };
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    const unsubscribe = api.entities.Shift.subscribe(() => load());
    return () => { clearInterval(timer); unsubscribe?.(); };
  }, []);

  if (error && !board) return <div role="alert" className="space-y-2 text-destructive"><p>{error}</p><Button variant="outline" onClick={load}>Try again</Button></div>;
  if (!board) return <p role="status" className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Loading your staff…</p>;

  const worker = (id) => board.workers.find((w) => w.id === id);
  const client = (id) => board.clients.find((c) => c.id === id);
  const alertsFor = (id) => board.alerts.filter((a) => a.shift_id === id);
  const byStart = (a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time);

  const live = board.shifts.filter((s) => s.clock_in && !s.clock_out).sort(byStart);
  const overdue = live.filter((s) => minutesPastEnd(s, now) > 0);
  const onShift = live.filter((s) => minutesPastEnd(s, now) <= 0);
  const late = board.shifts.filter((s) => s.status === 'scheduled' && !s.clock_in && !s.needs_replacement && s.date === board.today && minutesUntilStart(s, now) < 0 && minutesPastEnd(s, now) < 0).sort(byStart);
  const soon = board.shifts.filter((s) => s.status === 'scheduled' && !s.clock_in && minutesUntilStart(s, now) >= 0 && minutesUntilStart(s, now) <= 180).sort(byStart);
  const finished = board.shifts.filter((s) => s.clock_out && s.date === board.today).sort(byStart);
  const props = (s) => ({ shift: s, worker: worker(s.worker_id), client: client(s.client_id), alerts: alertsFor(s.id) });

  const section = (title, list, render, empty) => (
    <section className="space-y-2">
      <h2 className="font-heading font-bold text-lg">{title} <span className="text-muted-foreground font-normal">({list.length})</span></h2>
      {list.length ? <div className="grid gap-3 lg:grid-cols-2">{list.map(render)}</div> : empty && <p className="rounded-xl border border-dashed py-6 text-center text-sm text-muted-foreground">{empty}</p>}
    </section>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-2xl md:text-3xl font-extrabold tracking-tight">My staff</h1>
        <p className="text-muted-foreground mt-1">Support workers on shift today, help requests, and every reminder and check-in. Updates live.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[['On shift', live.length, UserCheck], ['Running over', overdue.length, BellRing], ['Not clocked on', late.length, UserX], ['Starting soon', soon.length, AlarmClock]].map(([label, value, Icon]) => (
          <div key={label} className="rounded-xl border bg-card p-4"><p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="h-4 w-4" /> {label}</p><p className="font-heading text-2xl font-extrabold">{value}</p></div>
        ))}
      </div>

      <HelpRequestAlerts />

      {board.setup_needed && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Reminders and check-ins are not switched on yet. Run the help_and_shift_alerts.sql script in Supabase to turn them on.</p>}

      {(overdue.length > 0 || late.length > 0) && section('Needs attention', [...overdue, ...late], (s) => (
        s.clock_in ? (
          <StaffCard key={s.id} {...props(s)} tone="border-red-300 bg-red-50/50" status={<Badge className="bg-red-600 text-white border-0">Over by {formatMinutes(minutesPastEnd(s, now))}</Badge>}>
            <p className="text-sm">Clocked on at {formatTime(s.clock_in)} and still on shift.</p>
          </StaffCard>
        ) : (
          <StaffCard key={s.id} {...props(s)} tone="border-amber-300 bg-amber-50/50" status={<Badge className="bg-amber-500 text-white border-0">Not clocked on · {formatMinutes(-minutesUntilStart(s, now))} late</Badge>} />
        )
      ))}

      {section('On shift now', onShift, (s) => (
        <StaffCard key={s.id} {...props(s)} tone="border-teal-300" status={<Badge className="bg-teal-600 text-white border-0">{formatMinutes(-minutesPastEnd(s, now))} left</Badge>}>
          <p className="text-sm">Clocked on at {formatTime(s.clock_in)}.</p>
        </StaffCard>
      ), 'Nobody is on shift right now.')}

      {section('Starting soon (next 3 hours)', soon, (s) => (
        <StaffCard key={s.id} {...props(s)} status={<Badge variant="outline">Starts in {formatMinutes(minutesUntilStart(s, now))}</Badge>} />
      ), 'No shifts starting in the next 3 hours.')}

      {finished.length > 0 && section('Finished today', finished, (s) => (
        <StaffCard key={s.id} {...props(s)} status={<Badge variant="secondary">Clocked off {formatTime(s.clock_out)}</Badge>} />
      ))}
    </div>
  );
}
