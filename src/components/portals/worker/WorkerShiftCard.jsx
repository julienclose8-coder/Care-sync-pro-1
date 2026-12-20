import React from 'react';
import { LogIn, LogOut, FileText, ThermometerSun, Siren, Sparkles, MapPin, UserRound } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate, formatTime } from '@/lib/format';
import { canCallInSick } from '@/lib/sickWindow';
import { startsIn } from '@/lib/shiftTiming';
import ShiftActivityBubbles from '@/components/activities/ShiftActivityBubbles';

const shiftKind = (s) => `${s.service_type || 'Support'}${s.support_ratio && s.support_ratio !== '1:1' ? ` · Group ${s.support_ratio}` : ''}`;

// One rostered shift with everything a worker can do on it. `hero` is the big
// card at the top of the home screen (clock on / next shift); the rest are
// compact list cards.
export default function WorkerShiftCard({ shift: s, client, note, now, hero = false, heading, ready = false, clockBusy, onClock, onSick, onAi, onNote, onClientProfile, activities, checklists, user, onSaved }) {
  const today = now.date;
  const clientName = client?.full_name || 'Client';
  const sickOpen = canCallInSick(s.date);
  const live = s.clock_in && !s.clock_out;

  const clockButton = s.needs_replacement ? (
    <Badge className="bg-destructive text-white border-0"><Siren className="w-3.5 h-3.5 mr-1" /> Replacement being arranged</Badge>
  ) : live ? (
    <Button size={hero ? 'lg' : 'sm'} className={hero ? 'w-full h-14 text-base bg-slate-900 hover:bg-slate-800' : ''} disabled={clockBusy} onClick={() => onClock(s, 'out')}>
      <LogOut className="w-5 h-5 mr-1" /> Clock off
    </Button>
  ) : (
    <Button size={hero ? 'lg' : 'sm'} variant={hero && !ready ? 'outline' : 'default'} className={hero ? `w-full h-14 text-base ${ready ? 'bg-blue-600 hover:bg-blue-700' : ''}` : ''} disabled={clockBusy || s.date !== today} title={s.date !== today ? 'Clock-on opens on the support day' : undefined} onClick={() => onClock(s, 'in')}>
      <LogIn className="w-5 h-5 mr-1" /> Clock on
    </Button>
  );

  const extraButtons = (
    <>
      {!s.needs_replacement && !live && s.status === 'scheduled' && (
        <Button size="sm" variant="outline" disabled={!sickOpen} title={sickOpen ? undefined : 'Opens 6 pm the night before. Apply for leave for anything earlier.'} onClick={() => onSick(s)}>
          <ThermometerSun className="w-4 h-4 mr-1" /> {sickOpen ? 'Call in sick' : 'Sick calls open 6 pm the night before'}
        </Button>
      )}
      {s.date <= today && (
        <Button size="sm" variant="outline" onClick={() => onAi(s)}><Sparkles className="w-4 h-4 mr-1" /> AI note</Button>
      )}
      <Button size="sm" variant="outline" onClick={() => onNote(s)}>
        <FileText className="w-4 h-4 mr-1" /> {note ? 'Edit note' : 'Add note'}
      </Button>
      {client && onClientProfile && (
        <Button size="sm" variant="outline" onClick={() => onClientProfile(client)}><UserRound className="w-4 h-4 mr-1" /> Client profile</Button>
      )}
    </>
  );

  if (hero) {
    return (
      <Card data-hero-shift={s.id} className={`overflow-hidden border-2 shadow-md ${live ? 'border-slate-900' : ready ? 'border-blue-500' : 'border-slate-300'}`}>
        <div className={`px-4 py-2 text-xs font-bold uppercase tracking-wide text-white ${live ? 'bg-slate-900' : ready ? 'bg-blue-600' : 'bg-slate-500'}`}>{heading}</div>
        <CardContent className="p-4 space-y-4">
          <div>
            <p className="font-heading text-2xl font-extrabold leading-tight">{clientName}</p>
            <p className="text-sm text-muted-foreground">{shiftKind(s)}</p>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">{s.date === today ? 'Today' : formatDate(s.date)}</p>
              <p className="font-heading text-xl font-bold">{formatTime(s.start_time)} – {formatTime(s.end_time)}</p>
            </div>
            {live ? (
              <Badge className="bg-blue-100 text-blue-800 border-0">On shift since {formatTime(s.clock_in)}</Badge>
            ) : s.date >= today && (
              <Badge variant="outline">Starts {startsIn(s, now)}</Badge>
            )}
          </div>
          {client?.address && <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="w-4 h-4 shrink-0" /><a href={`https://maps.google.com/?q=${encodeURIComponent(client.address)}`} target="_blank" rel="noreferrer" className="text-primary underline-offset-2 hover:underline">{client.address}</a></p>}
          {clockButton}
          <ShiftActivityBubbles shift={s} activities={activities} records={checklists} canTick={s.date <= today} user={user} onSaved={onSaved} />
          <div className="flex flex-wrap gap-2">{extraButtons}</div>
          {note && <p className="text-xs text-muted-foreground bg-muted rounded-lg px-3 py-2 whitespace-pre-wrap">{note.content}</p>}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`border shadow-sm ${s.needs_replacement ? 'border-destructive/60 bg-destructive/5' : ''}`}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold truncate">{clientName}</p>
            <p className="text-xs text-muted-foreground">{shiftKind(s)}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-sm font-semibold">{s.date === today ? 'Today' : formatDate(s.date)}</p>
            <p className="text-xs text-muted-foreground">{formatTime(s.start_time)} – {formatTime(s.end_time)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(s.date === today || live || s.needs_replacement) && clockButton}
          {extraButtons}
        </div>
        <ShiftActivityBubbles shift={s} activities={activities} records={checklists} canTick={s.date <= today} user={user} onSaved={onSaved} />
        {note && <p className="text-xs text-muted-foreground bg-muted rounded-lg px-3 py-2 whitespace-pre-wrap">{note.content}</p>}
      </CardContent>
    </Card>
  );
}
