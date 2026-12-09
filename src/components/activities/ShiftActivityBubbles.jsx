import React, { useState } from 'react';
import { CheckCircle2, Shirt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDate } from '@/lib/format';
import { activityIcon, checklistItems, shiftActivities } from '@/lib/supportActivities';
import ShiftChecklistDialog from '@/components/activities/ShiftChecklistDialog';

// The support activities on one shift, as bubbles. Each shows how many of its
// checklist items are ticked; tap to open the checklist.
export default function ShiftActivityBubbles({ shift, activities = [], records = [], canTick = false, user, onSaved }) {
  const [open, setOpen] = useState(null);
  const [wearOpen, setWearOpen] = useState(false);
  const list = shiftActivities(shift, activities);
  if (!list.length) return null;
  const wear = list.filter((a) => (a.what_to_wear || '').trim());
  const recordFor = (a) => records.find((r) => r.shift_id === shift.id && r.activity_id === a.id) || null;

  return (
    <div className="w-full space-y-1.5" data-shift-activities={shift.id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">Supports this shift{canTick ? ' · tap to tick off' : ''}</p>
        {wear.length > 0 && <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setWearOpen(true)}><Shirt className="w-3.5 h-3.5 mr-1" /> What to wear</Button>}
      </div>
      <div className="flex flex-wrap gap-2">
        {list.map((a) => {
          const Icon = activityIcon(a.icon);
          const items = checklistItems(a, recordFor(a)).filter((i) => !i.removed);
          const done = items.filter((i) => i.done).length;
          const complete = items.length > 0 && done === items.length;
          return (
            <button key={a.id} type="button" onClick={() => setOpen(a)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium shadow-sm transition hover:shadow ${complete ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : done ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-primary/30 bg-primary/5'}`}>
              {complete ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4 text-primary" />}
              {a.name}
              {items.length > 0 && <span className="text-xs font-normal opacity-80">{done}/{items.length}</span>}
            </button>
          );
        })}
      </div>
      <Dialog open={wearOpen} onOpenChange={setWearOpen}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Shirt className="w-5 h-5 text-primary" /> What to wear or bring</DialogTitle>
            <DialogDescription>{formatDate(shift.date)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {wear.map((a) => {
              const Icon = activityIcon(a.icon);
              return (
                <div key={a.id} className="rounded-lg border p-3">
                  <p className="flex items-center gap-2 text-sm font-medium"><Icon className="w-4 h-4 text-primary" /> {a.name}</p>
                  <p className="mt-1 text-sm whitespace-pre-wrap">{a.what_to_wear}</p>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
      <ShiftChecklistDialog open={!!open} onOpenChange={(o) => !o && setOpen(null)} shift={shift} activity={open}
        record={open ? recordFor(open) : null} canTick={canTick} user={user} onSaved={() => { setOpen(null); onSaved?.(); }} />
    </div>
  );
}
