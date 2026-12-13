import React from 'react';
import { CalendarCheck, Plane, Siren } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate, formatTime } from '@/lib/format';
import { shiftToActOn } from '@/lib/shiftTiming';
import RosterAcknowledgements from '@/components/roster/RosterAcknowledgements';
import WorkerShiftCard from '@/components/portals/worker/WorkerShiftCard';
import WorkerOnShift from '@/components/portals/worker/WorkerOnShift';
import MyClientsSection from '@/components/portals/MyClientsSection';
import PushNotificationsCard from '@/components/help/PushNotificationsCard';

// Home: the shift to act on right now (clock on / clock off) or the next
// shift, then the rest of the roster.
export default function WorkerHomeTab({ user, upcoming, cancelled, now, cardProps, onReload, onLeave, onHelp, onCheckIn }) {
  const actOn = shiftToActOn(upcoming, now);
  const next = actOn || upcoming.find((s) => !s.needs_replacement) || upcoming[0];
  const rest = upcoming.filter((s) => s !== next);
  const heading = actOn ? (actOn.clock_in ? "You're on shift" : 'Time to clock on') : 'Your next shift';

  return (
    <div className="space-y-6">
      <PushNotificationsCard compact />

      {actOn?.clock_in ? (
        <WorkerOnShift shift={actOn} onHelp={() => onHelp(actOn)} onCheckIn={() => onCheckIn(actOn)} {...cardProps(actOn)} />
      ) : next ? (
        <WorkerShiftCard hero ready={!!actOn} heading={heading} shift={next} {...cardProps(next)} />
      ) : (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center space-y-2">
            <CalendarCheck className="w-8 h-8 mx-auto text-muted-foreground" />
            <p className="font-semibold">No shifts on your roster</p>
            <p className="text-sm text-muted-foreground">New shifts show here as soon as they're rostered.</p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button asChild variant="destructive" className="h-auto min-h-12 whitespace-normal"><Link to="/incidents?new=1"><Siren className="w-4 h-4" /> Report incident</Link></Button>
        <Button variant="outline" className="h-auto min-h-12 whitespace-normal" onClick={onLeave}><Plane className="w-4 h-4" /> Apply for leave</Button>
      </div>

      {rest.length > 0 && (
        <section>
          <h2 className="font-heading font-bold text-lg mb-3">{actOn?.clock_in ? 'After this shift' : 'Coming up'}</h2>
          <div className="space-y-2">
            {rest.map((s) => <WorkerShiftCard key={s.id} shift={s} {...cardProps(s)} />)}
          </div>
        </section>
      )}

      <MyClientsSection user={user} />

      <RosterAcknowledgements workerId={user.id} onChanged={onReload} />

      {cancelled.length > 0 && (
        <section>
          <h2 className="font-heading font-bold text-lg mb-3">Cancelled visits</h2>
          <div className="space-y-2">
            {cancelled.map((s) => (
              <Card key={s.id} data-cancelled-shift={s.id} className="border-red-200 bg-red-50 shadow-sm">
                <CardContent className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{cardProps(s).client?.full_name || 'Client'}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(s.date)} · {formatTime(s.start_time)} – {formatTime(s.end_time)}</p>
                  </div>
                  <Badge className="bg-red-600 text-white border-0 shrink-0">Cancelled by client</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
