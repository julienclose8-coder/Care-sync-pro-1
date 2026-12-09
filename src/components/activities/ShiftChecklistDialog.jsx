import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { activityIcon, checklistItems } from '@/lib/supportActivities';
import { formatDate } from '@/lib/format';

// One activity's checklist for one shift. The worker ticks what was done and
// says why for anything that wasn't. Saved with the shift as evidence.
export default function ShiftChecklistDialog({ open, onOpenChange, shift, activity, record, canTick, user, onSaved }) {
  const [items, setItems] = useState([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !activity) return;
    setItems(checklistItems(activity, record)); setNotes(record?.notes || ''); setError('');
  }, [open, activity, record]);

  if (!activity) return null;
  const Icon = activityIcon(activity.icon);
  const update = (i, patch) => setItems((list) => list.map((item, j) => (j === i ? { ...item, ...patch } : item)));
  const toggle = (i, done) => update(i, { done, done_at: done ? new Date().toISOString() : '', ...(done ? { reason: '' } : {}) });
  const live = items.filter((i) => !i.removed);

  const save = async () => {
    setSaving(true); setError('');
    try {
      const payload = {
        shift_id: shift.id, client_id: shift.client_id, activity_id: activity.id, activity_name: activity.name, support_type: activity.support_type || '',
        items: items.map(({ label, done, done_at, reason, removed }) => ({ label, done: !!done, done_at: done_at || '', reason: (reason || '').trim(), ...(removed ? { removed: true } : {}) })),
        done_count: live.filter((i) => i.done).length, total_count: live.length, notes: notes.trim(),
        completed_by_name: user?.full_name || user?.email || '',
      };
      if (record?.id) await api.entities.ShiftActivityChecklist.update(record.id, payload);
      else await api.entities.ShiftActivityChecklist.create(payload);
      onSaved();
    } catch (err) { setError(err.response?.data?.error || err.message || 'Unable to save the checklist.'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Icon className="w-5 h-5 text-primary" /> {activity.name}</DialogTitle>
          <DialogDescription>{formatDate(shift.date)}{activity.support_type ? ` · ${activity.support_type}` : ''}</DialogDescription>
        </DialogHeader>
        {activity.description && <p className="rounded-lg bg-muted px-3 py-2 text-sm whitespace-pre-wrap">{activity.description}</p>}
        {activity.what_to_wear && <p className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm whitespace-pre-wrap"><span className="font-medium">What to wear or bring: </span>{activity.what_to_wear}</p>}
        {items.length === 0 ? <p className="text-sm text-muted-foreground">No checklist items set up for this activity yet.</p> : (
          <ul className="space-y-2">
            {items.map((item, i) => (
              <li key={`${item.label}-${i}`} className={`rounded-lg border p-2.5 ${item.done ? 'bg-emerald-50 border-emerald-200' : ''}`}>
                <label className="flex items-start gap-3 text-sm">
                  <Checkbox className="mt-0.5" checked={!!item.done} disabled={!canTick} onCheckedChange={(v) => toggle(i, v === true)} />
                  <span className={item.removed ? 'text-muted-foreground' : ''}>{item.label}{item.removed ? ' (no longer on the checklist)' : ''}</span>
                </label>
                {!item.done && (canTick || item.reason) && (
                  canTick
                    ? <Input className="mt-2 h-8 text-sm" value={item.reason || ''} onChange={(e) => update(i, { reason: e.target.value })} placeholder="Not done? Say why (optional)" />
                    : <p className="mt-1 pl-7 text-xs text-muted-foreground">Not done: {item.reason}</p>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="checklist-notes">Notes</Label>
          {canTick
            ? <Textarea id="checklist-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything else about this support today" />
            : <p id="checklist-notes" className="text-sm text-muted-foreground whitespace-pre-wrap">{notes || 'No notes.'}</p>}
        </div>
        {record?.completed_by_name && <p className="text-xs text-muted-foreground">Last saved by {record.completed_by_name}{record.updated_date ? ` on ${new Date(record.updated_date).toLocaleString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'medium', timeStyle: 'short' })}` : ''}.</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>{canTick ? 'Cancel' : 'Close'}</Button>
          {canTick && <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save checklist'}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
