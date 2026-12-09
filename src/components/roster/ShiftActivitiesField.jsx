import React from "react";
import { Label } from "@/components/ui/label";
import { activityIcon } from "@/lib/supportActivities";

// Pick which of the client's support activities this shift covers. None picked
// means every activity shows on the shift.
export default function ShiftActivitiesField({ activities, selected = [], onChange }) {
  if (!activities.length) return null;
  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <div className="space-y-2">
      <Label>Support activities this shift</Label>
      <div className="flex flex-wrap gap-2">
        {activities.map((a) => {
          const Icon = activityIcon(a.icon);
          const on = selected.includes(a.id);
          return (
            <button key={a.id} type="button" onClick={() => toggle(a.id)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition ${on ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-accent"}`}>
              <Icon className="w-3.5 h-3.5" /> {a.name}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">{selected.length ? "Only the chosen activities show on this shift." : "None chosen, so all of this client's activities show on the shift."}</p>
    </div>
  );
}
