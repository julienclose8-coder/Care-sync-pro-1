import React, { useState } from 'react';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pencil, Pill, Plus, Trash2 } from 'lucide-react';

const FIELDS = [
  ['name', 'Medication name', 'e.g. Epilim'],
  ['dose', 'Dose', 'e.g. 500 mg, 1 tablet'],
  ['route', 'How it is given', 'e.g. Oral, Webster pack, cream'],
  ['when', 'When', 'e.g. 8 am and 8 pm with food'],
  ['purpose', 'What it is for', 'e.g. Seizures'],
  ['prescriber', 'Prescribed by', 'e.g. Dr Smith'],
];

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));

// A client's medication list. Admins can add, edit and remove medications;
// support workers see the same list read-only.
export default function MedicationsPanel({ client, canEdit = false, onChanged }) {
  const meds = Array.isArray(client?.medications) ? client.medications : [];
  const [editing, setEditing] = useState(null); // {} for a new medication
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (next) => {
    setSaving(true); setError('');
    try { await api.entities.Client.update(client.id, { medications: next }); setEditing(null); await onChanged?.(); }
    catch (err) { setError(err.message || 'Unable to save medication.'); }
    finally { setSaving(false); }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!editing.name?.trim()) { setError('Add the medication name.'); return; }
    const med = { ...editing, name: editing.name.trim(), id: editing.id || newId() };
    save(editing.id ? meds.map((m) => (m.id === med.id ? med : m)) : [...meds, med]);
  };

  const set = (key) => (e) => setEditing((m) => ({ ...m, [key]: e.target.value }));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle className="flex items-center gap-2 text-base"><Pill className="w-4 h-4 text-primary" />Medication</CardTitle>
        {canEdit && <Button size="sm" onClick={() => { setError(''); setEditing({}); }}><Plus className="w-4 h-4 mr-1" />Add medication</Button>}
      </CardHeader>
      <CardContent className="space-y-3">
        {client?.medication_info && <p className="text-sm whitespace-pre-wrap rounded-lg border bg-muted/30 p-3"><span className="font-medium">Guidelines: </span>{client.medication_info}</p>}
        {meds.length === 0 && <p className="text-sm text-muted-foreground">No medications recorded.</p>}
        {meds.map((m) => (
          <div key={m.id} className="rounded-lg border p-3 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{m.name}{m.dose ? <span className="font-normal text-muted-foreground"> · {m.dose}</span> : null}</p>
              <div className="flex items-center gap-1 shrink-0">
                {m.prn && <Badge variant="outline">PRN (as needed)</Badge>}
                {canEdit && <>
                  <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => { setError(''); setEditing(m); }}><Pencil className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="Remove" disabled={saving} onClick={() => save(meds.filter((x) => x.id !== m.id))}><Trash2 className="w-4 h-4" /></Button>
                </>}
              </div>
            </div>
            <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
              {FIELDS.slice(2).filter(([k]) => m[k]).map(([k, label]) => <div key={k}><dt className="inline text-muted-foreground">{label}: </dt><dd className="inline">{m[k]}</dd></div>)}
            </dl>
            {m.notes && <p className="text-sm whitespace-pre-wrap text-muted-foreground">{m.notes}</p>}
          </div>
        ))}
        {error && !editing && <p className="text-sm text-destructive">{error}</p>}
      </CardContent>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.id ? 'Edit medication' : 'Add medication'}</DialogTitle></DialogHeader>
          {editing && <form id="med-form" onSubmit={submit} className="space-y-3">
            {FIELDS.map(([k, label, ph]) => <div key={k} className="space-y-1"><Label>{label}</Label><Input value={editing[k] || ''} onChange={set(k)} placeholder={ph} /></div>)}
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={!!editing.prn} onCheckedChange={(v) => setEditing((m) => ({ ...m, prn: !!v }))} />PRN (only given when needed)</label>
            <div className="space-y-1"><Label>Notes and instructions</Label><Textarea value={editing.notes || ''} onChange={set('notes')} placeholder="Side effects to watch for, what to do if a dose is missed, storage..." /></div>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </form>}
          <DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" form="med-form" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
