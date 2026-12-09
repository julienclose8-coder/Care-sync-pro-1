import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Accessibility, Plus, Trash2 } from 'lucide-react';
import { EQUIPMENT_KINDS, EQUIPMENT_OWNERS, equipmentKind, equipmentOwner } from '@/lib/supportActivities';

const blank = { name: '', kind: 'mobility', owner: 'participant', instructions: '' };

// A client's equipment and PPE. Admins add, rename, change and remove items;
// workers see them read-only. The AI note helper asks about them.
export default function EquipmentPanel({ clientId, canEdit = false }) {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = () => api.entities.ClientEquipment.filter({ client_id: clientId, active: true }, 'name')
    .then((list) => { setItems(list); setError(''); })
    .catch(() => { setItems([]); setError(canEdit ? 'Equipment could not be loaded. The database update for this feature may not have been run yet.' : ''); });
  useEffect(() => { load(); }, [clientId]);

  const open = (item) => { setEditing(item); setForm(item?.id ? { name: item.name, kind: item.kind, owner: item.owner, instructions: item.instructions || '' } : blank); setError(''); };
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Give the equipment a name, e.g. "Manual wheelchair".');
    setSaving(true); setError('');
    try {
      const payload = { client_id: clientId, name: form.name.trim(), kind: form.kind, owner: form.owner, instructions: form.instructions.trim(), active: true };
      if (editing?.id) await api.entities.ClientEquipment.update(editing.id, payload);
      else await api.entities.ClientEquipment.create(payload);
      setEditing(null); load();
    } catch (err) { setError(err.message || 'Unable to save.'); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    setSaving(true);
    try { await api.entities.ClientEquipment.delete(editing.id); setEditing(null); load(); }
    catch (err) { setError(err.message || 'Unable to remove.'); }
    finally { setSaving(false); }
  };

  const list = items || [];
  const chip = (active) => `rounded-full border px-3 py-1.5 text-sm transition ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-accent'}`;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
          <span className="flex items-center gap-2"><Accessibility className="w-4 h-4 text-primary" /> Equipment &amp; PPE</span>
          {canEdit && <Button size="sm" onClick={() => open({})}><Plus className="w-4 h-4" /> Add equipment</Button>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {error && !editing && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {items === null ? <p className="text-sm text-muted-foreground">Loading…</p>
          : list.length === 0 ? <p className="text-sm text-muted-foreground">No equipment recorded{canEdit ? ' yet. Add things like a wheelchair, communication device or the PPE workers should use.' : '.'}</p>
          : list.map((item) => (
            <button key={item.id} type="button" disabled={!canEdit} onClick={() => open(item)} className="block w-full rounded-lg border p-3 text-left enabled:hover:bg-accent">
              <span className="flex flex-wrap items-center gap-2 text-sm font-medium">{item.name}
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal">{equipmentKind(item.kind).label.split(' (')[0]}</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal">{equipmentOwner(item.owner).label}</span>
              </span>
              {item.instructions && <span className="mt-1 block text-xs text-muted-foreground whitespace-pre-wrap">{item.instructions}</span>}
            </button>
          ))}
      </CardContent>

      {canEdit && (
        <Dialog open={!!editing} onOpenChange={(o) => !o && !saving && setEditing(null)}>
          <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[90dvh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing?.id ? 'Edit equipment' : 'Add equipment'}</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="equipment-name">Name *</Label>
                <Input id="equipment-name" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Manual wheelchair" />
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <div className="flex flex-wrap gap-2">{EQUIPMENT_KINDS.map((k) => <button key={k.key} type="button" className={chip(form.kind === k.key)} onClick={() => set({ kind: k.key })}>{k.label}</button>)}</div>
              </div>
              <div className="space-y-2">
                <Label>Whose is it</Label>
                <div className="flex flex-wrap gap-2">{EQUIPMENT_OWNERS.map((o) => <button key={o.key} type="button" className={chip(form.owner === o.key)} onClick={() => set({ owner: o.key })}>{o.label}</button>)}</div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="equipment-instructions">How to use it / notes</Label>
                <Textarea id="equipment-instructions" rows={3} value={form.instructions} onChange={(e) => set({ instructions: e.target.value })} placeholder="e.g. Jake can't walk long distances. Push him in his chair for outings; brakes on for transfers." />
              </div>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <DialogFooter className="gap-2">
                {editing?.id && <Button type="button" variant="ghost" className="text-destructive sm:mr-auto" disabled={saving} onClick={remove}><Trash2 className="w-4 h-4" /> Remove</Button>}
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}
