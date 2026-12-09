import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { activityIcon, checklistItems, shiftActivities } from '@/lib/supportActivities';
import ShiftChecklistDialog from '@/components/activities/ShiftChecklistDialog';

// The support activities on one shift, as bubbles. Each shows how many of its
// checklist items are ticked; tap to open the checklist.
export default function ShiftActivityBubbles({ shift, activities = [], records = [], canTick = false, user, onSaved }) {
  const [open, setOpen] = useState(null);
  const list = shiftActivities(shift, activities);
  if (!list.length) return null;
  const recordFor = (a) => records.find((r) => r.shift_id === shift.id && r.activity_id === a.id) || null;

  return (
    <div className="w-full space-y-1.5" data-shift-activities={shift.id}>
      <p className="text-xs font-medium text-muted-foreground">Supports this shift{canTick ? ' · tap to tick off' : ''}</p>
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
      <ShiftChecklistDialog open={!!open} onOpenChange={(o) => !o && setOpen(null)} shift={shift} activity={open}
        record={open ? recordFor(open) : null} canTick={canTick} user={user} onSaved={() => { setOpen(null); onSaved?.(); }} />
    </div>
  );
}
