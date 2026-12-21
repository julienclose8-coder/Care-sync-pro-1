import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { ClipboardList, FileText, HeartPulse, LogOut, MapPin, Phone, Pill, Siren, Sparkles, Target, UserRound } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatTime } from '@/lib/format';
import ShiftActivityBubbles from '@/components/activities/ShiftActivityBubbles';

const Block = ({ icon: Icon, title, children, tone = '' }) => (
  <div className={`rounded-xl border bg-card p-4 space-y-1.5 ${tone}`}>
    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground"><Icon className="w-4 h-4" /> {title}</p>
    <div className="text-sm whitespace-pre-wrap">{children}</div>
  </div>
);

const minutesSince = (hhmm, nowMinutes) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  const diff = nowMinutes - ((h || 0) * 60 + (m || 0));
  return diff < 0 ? diff + 1440 : diff;
};

// The working page: opens on the home tab while a worker is clocked on. Help
// first, then what this shift is about and the client's help notes.
export default function WorkerOnShift({ shift: s, client, note, now, clockBusy, onClock, onAi, onNote, onHelp, onCheckIn, onClientProfile, activities, checklists, user, onSaved }) {
  const [goals, setGoals] = useState([]);
  useEffect(() => {
    if (!s.goal_ids?.length) return setGoals([]);
    api.entities.Goal.filter({ client_id: s.client_id }).then(setGoals).catch(() => setGoals([]));
  }, [s.id]);
  const clientName = client?.full_name || 'Client';
  const onFor = minutesSince(s.clock_in, now.minutes);
  // Past the rostered finish (same day, or an overnight shift's next morning)?
  const [eh, em] = String(s.end_time || '').split(':').map(Number);
  const endMinutes = (eh || 0) * 60 + (em || 0);
  const overnight = String(s.end_time) <= String(s.start_time);
  const overdue = overnight ? now.date > s.date && now.minutes >= endMinutes : now.date > s.date || now.minutes >= endMinutes;
  const place = s.support_setting === 'centre_based' ? [s.centre_name, s.centre_address].filter(Boolean).join(', ') : client?.address;
  const needs = [...(Array.isArray(client?.support_need_items) ? client.support_need_items.map((n) => `• ${n.label}`) : []), client?.support_needs].filter(Boolean).join('\n');
  const shiftGoals = goals.filter((g) => (s.goal_ids || []).includes(g.id));

  return (
    <div className="space-y-4" data-on-shift={s.id}>
      {overdue && (
        <div role="alert" className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4 space-y-3">
          <p className="font-semibold text-amber-900">It's finishing time. Your shift ended at {formatTime(s.end_time)}.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button className="h-12 bg-slate-900 hover:bg-slate-800" disabled={clockBusy} onClick={() => onClock(s, 'out')}><LogOut className="w-4 h-4" /> Clock off</Button>
            <Button variant="outline" className="h-12" onClick={onCheckIn}>Still working</Button>
          </div>
        </div>
      )}

      <Card className="overflow-hidden border-2 border-slate-900 shadow-md">
        <div className="bg-slate-900 px-4 py-3 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-blue-300">You're on shift</p>
            <p className="font-heading text-2xl font-extrabold truncate">{clientName}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs text-slate-300">Since {formatTime(s.clock_in)}</p>
            <p className="font-heading font-bold">{Math.floor(onFor / 60)} h {onFor % 60} min</p>
          </div>
        </div>
        <CardContent className="p-4 space-y-3">
          <p className="text-sm text-muted-foreground">{s.service_type || 'Support'} · rostered {formatTime(s.start_time)} – {formatTime(s.end_time)}</p>
          {place && <p className="flex items-center gap-1.5 text-sm"><MapPin className="w-4 h-4 shrink-0 text-muted-foreground" /><a href={`https://maps.google.com/?q=${encodeURIComponent(place)}`} target="_blank" rel="noreferrer" className="text-primary underline-offset-2 hover:underline">{place}</a></p>}
          <Button variant="destructive" className="w-full h-16 text-xl font-bold" onClick={onHelp}><Siren className="w-6 h-6" /> HELP</Button>
        </CardContent>
      </Card>

      <Block icon={ClipboardList} title="This shift" tone="border-blue-300 bg-blue-50/60">
        {s.notes?.trim() || 'No special requirements for this shift.'}
      </Block>

      <ShiftActivityBubbles shift={s} activities={activities} records={checklists} canTick user={user} onSaved={onSaved} />

      {shiftGoals.length > 0 && <Block icon={Target} title="Goals to work on">{shiftGoals.map((g) => `• ${g.title}`).join('\n')}</Block>}
      {client?.plan_instructions && <Block icon={FileText} title="Help notes">{client.plan_instructions}</Block>}
      {needs && <Block icon={HeartPulse} title="Support needs">{needs}</Block>}
      {client?.medication_info && <Block icon={Pill} title="Medication">{client.medication_info}</Block>}
      {client?.preferences && <Block icon={UserRound} title="Likes and preferences">{client.preferences}</Block>}
      {client?.emergency_contact && <Block icon={Phone} title="Emergency contact">{client.emergency_contact}</Block>}

      <div className="grid grid-cols-2 gap-2">
        {client && onClientProfile && <Button variant="outline" className="h-12 col-span-2" onClick={() => onClientProfile(client)}><UserRound className="w-4 h-4" /> Client profile</Button>}
        <Button variant="outline" className="h-12" onClick={() => onAi(s)}><Sparkles className="w-4 h-4" /> AI note</Button>
        <Button variant="outline" className="h-12" onClick={() => onNote(s)}><FileText className="w-4 h-4" /> {note ? 'Edit note' : 'Add note'}</Button>
      </div>
      {note && <p className="text-xs text-muted-foreground bg-muted rounded-lg px-3 py-2 whitespace-pre-wrap">{note.content}</p>}

      <Button className="w-full h-14 text-base bg-slate-900 hover:bg-slate-800" disabled={clockBusy} onClick={() => onClock(s, 'out')}><LogOut className="w-5 h-5" /> Clock off</Button>
    </div>
  );
}
