import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ListChecks, Plus } from 'lucide-react';
import { ACTIVITY_TEMPLATES, activityIcon, cleanChecklist } from '@/lib/supportActivities';
import SupportActivityForm from '@/components/activities/SupportActivityForm';
import ShiftChecklistHistory from '@/components/activities/ShiftChecklistHistory';

// Admin setup of a client's support activities. Each shows as a bubble; tap to
// edit its name, NDIS support type and checklist, or remove it.
export default function SupportActivitiesPanel({ clientId }) {
  const [activities, setActivities] = useState(null);
  const [editing, setEditing] = useState(null); // {} or a template for a new one
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');

  const load = () => api.entities.ClientSupportActivity.filter({ client_id: clientId }, 'sort_order')
    .then((list) => { setActivities(list); setError(''); })
    .catch(() => { setActivities([]); setError('Support activities could not be loaded. The database update for this feature may not have been run yet.'); });
  useEffect(() => { load(); }, [clientId]);

  const list = (activities || []).filter((a) => a.active !== false);
  const nextOrder = list.reduce((max, a) => Math.max(max, a.sort_order ?? 0), 0) + 1;
  const start = (template) => { setPicking(false); setEditing({ ...template, checklist: [...(template.checklist || [])], sort_order: nextOrder }); };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
            <span className="flex items-center gap-2"><ListChecks className="w-4 h-4 text-primary" /> Support activities
              {list.length > 0 && <span className="text-xs font-normal text-muted-foreground">· {list.length}</span>}
            </span>
            <Button size="sm" onClick={() => setPicking(true)}><Plus className="w-4 h-4" /> Add activity</Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {activities === null ? <p className="text-sm text-muted-foreground">Loading…</p>
            : list.length === 0 ? <p className="text-sm text-muted-foreground">No activities yet. Add the supports this client gets on a shift, such as going to work, cleaning or personal care, each with its own checklist.</p>
            : (
              <div className="flex flex-wrap gap-2">
                {list.map((a) => {
                  const Icon = activityIcon(a.icon);
                  return (
                    <button key={a.id} type="button" onClick={() => setEditing(a)}
                      className="flex items-center gap-2 rounded-full border bg-primary/5 border-primary/30 px-3.5 py-1.5 text-sm font-medium shadow-sm transition hover:shadow">
                      <Icon className="w-4 h-4 text-primary" /> {a.name}
                      <span className="text-xs font-normal text-muted-foreground">{cleanChecklist(a.checklist).length}</span>
                    </button>
                  );
                })}
              </div>
            )}
          <p className="text-xs text-muted-foreground">These show as bubbles on each of this client&apos;s shifts. Workers tap a bubble and tick off its checklist, and the ticked list is kept with the shift as evidence. Tap a bubble here to rename it, change its checklist or remove it.</p>
        </CardContent>
      </Card>

      <ShiftChecklistHistory clientId={clientId} />

      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add a support activity</DialogTitle>
            <DialogDescription>Start from a common one and change it to suit this client, or start blank.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 sm:grid-cols-2">
            {ACTIVITY_TEMPLATES.map((t) => {
              const Icon = activityIcon(t.icon);
              return (
                <button key={t.name} type="button" onClick={() => start(t)} className="flex items-start gap-3 rounded-lg border p-3 text-left hover:bg-accent">
                  <Icon className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                  <span><span className="block text-sm font-medium">{t.name}</span><span className="block text-xs text-muted-foreground">{t.checklist.length} checklist items</span></span>
                </button>
              );
            })}
            <button type="button" onClick={() => start({ name: '', icon: 'other', support_type: '', checklist: [''] })} className="flex items-center gap-3 rounded-lg border border-dashed p-3 text-left hover:bg-accent">
              <Plus className="w-5 h-5 text-primary" /><span className="text-sm font-medium">Blank activity</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <SupportActivityForm open={!!editing} activity={editing} clientId={clientId}
        onOpenChange={(o) => !o && setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
    </div>
  );
}
