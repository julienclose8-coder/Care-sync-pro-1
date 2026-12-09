import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { ACTIVITY_ICONS, cleanChecklist } from '@/lib/supportActivities';
import { NDIS_SUPPORT_TYPES } from '@/lib/ndis';

const blank = { name: '', icon: 'other', support_type: '', description: '', what_to_wear: '', checklist: [''] };

export default function SupportActivityForm({ open, activity, clientId, onOpenChange, onSaved }) {
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(''); setConfirmRemove(false);
    const list = Array.isArray(activity?.checklist) && activity.checklist.length ? activity.checklist : [''];
    setForm({ ...blank, ...activity, description: activity?.description || '', what_to_wear: activity?.what_to_wear || '', support_type: activity?.support_type || '', checklist: list });
  }, [open, activity]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setItem = (i, value) => set({ checklist: form.checklist.map((s, j) => (j === i ? value : s)) });
  const move = (i, by) => {
    const list = [...form.checklist];
    const [item] = list.splice(i, 1);
    list.splice(i + by, 0, item);
    set({ checklist: list });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Give the activity a name, e.g. "Going to work".');
    setSaving(true); setError('');
    try {
      const payload = {
        client_id: clientId, name: form.name.trim(), icon: form.icon || 'other', support_type: form.support_type || '',
        description: form.description.trim(), what_to_wear: form.what_to_wear.trim(), checklist: cleanChecklist(form.checklist), sort_order: form.sort_order ?? 0, active: true,
      };
      if (activity?.id) await api.entities.ClientSupportActivity.update(activity.id, payload);
      else await api.entities.ClientSupportActivity.create(payload);
      onSaved();
    } catch (err) { setError(err.message || 'Unable to save the activity.'); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    if (!confirmRemove) return setConfirmRemove(true);
    setSaving(true); setError('');
    try { await api.entities.ClientSupportActivity.delete(activity.id); onSaved(); }
    catch (err) { setError(err.message || 'Unable to remove the activity.'); }
    finally { setSaving(false); }
  };

  const chip = (active) => `flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-accent'}`;

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{activity?.id ? 'Edit support activity' : 'Add support activity'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="activity-name">Name *</Label>
            <Input id="activity-name" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Going to work" />
          </div>
          <div className="space-y-2">
            <Label>Bubble icon</Label>
            <div className="flex flex-wrap gap-2">
              {ACTIVITY_ICONS.map((i) => (
                <button key={i.key} type="button" className={chip(form.icon === i.key)} onClick={() => set({ icon: i.key })}>
                  <i.icon className="w-4 h-4" /> {i.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>NDIS support type</Label>
            <Select value={form.support_type || 'none'} onValueChange={(v) => set({ support_type: v === 'none' ? '' : v })}>
              <SelectTrigger><SelectValue placeholder="Choose the support type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not set</SelectItem>
                {NDIS_SUPPORT_TYPES.map((t) => <SelectItem key={t.label} value={t.label}>{t.label} ({t.budget})</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-description">How this client likes it done</Label>
            <Textarea id="activity-description" rows={2} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="e.g. Jake works Tuesdays at the café. Drop off at the back door at 8:45." />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-wear">Recommended uniform / what to wear or bring</Label>
            <Textarea id="activity-wear" rows={2} value={form.what_to_wear} onChange={(e) => set({ what_to_wear: e.target.value })} placeholder="e.g. Swimmers, towel, thongs, sunscreen and a hat" />
            <p className="text-xs text-muted-foreground">Workers see this on a &quot;What to wear&quot; button on the shift.</p>
          </div>
          <div className="space-y-2">
            <Label>Checklist</Label>
            {form.checklist.map((item, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span>
                <Input value={item} onChange={(e) => setItem(i, e.target.value)} placeholder={i === 0 ? 'e.g. Transport to work arranged' : 'Next item'} />
                <Button type="button" size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="w-4 h-4" /></Button>
                <Button type="button" size="icon" variant="ghost" aria-label="Move down" disabled={i === form.checklist.length - 1} onClick={() => move(i, 1)}><ArrowDown className="w-4 h-4" /></Button>
                <Button type="button" size="icon" variant="ghost" aria-label="Remove item" disabled={form.checklist.length === 1} onClick={() => set({ checklist: form.checklist.filter((_, j) => j !== i) })}><X className="w-4 h-4" /></Button>
              </div>
            ))}
            <Button type="button" size="sm" variant="outline" onClick={() => set({ checklist: [...form.checklist, ''] })}><Plus className="w-4 h-4" /> Add item</Button>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2">
            {activity?.id && (
              <Button type="button" variant="ghost" className="text-destructive sm:mr-auto" disabled={saving} onClick={remove}>
                <Trash2 className="w-4 h-4" /> {confirmRemove ? 'Tap again to remove' : 'Remove'}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save activity'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
