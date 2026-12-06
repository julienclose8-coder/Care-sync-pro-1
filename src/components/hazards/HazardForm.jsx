import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Plus, X } from 'lucide-react';
import { HAZARD_APPLIES_TO, RISK_LEVELS, allHazardCategories, hazardCategory } from '@/lib/hazards';
import { useOrgSettings } from '@/lib/orgSettings';

const blank = { category: '', title: '', details: '', applies_to: 'client', risk_level: 'medium', procedure: [''] };

export default function HazardForm({ open, hazard, clientId, onOpenChange, onSaved }) {
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { extraHazardCategories } = useOrgSettings();

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(hazard?.id ? {
      category: hazardCategory(hazard.category, extraHazardCategories).key, title: hazard.title || '', details: hazard.details || '',
      applies_to: hazard.applies_to || 'client', risk_level: hazard.risk_level || 'medium',
      procedure: Array.isArray(hazard.procedure) && hazard.procedure.length ? hazard.procedure : [''],
    } : blank);
  }, [open, hazard]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setStep = (i, value) => set({ procedure: form.procedure.map((s, j) => (j === i ? value : s)) });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.category) return setError('Choose a category.');
    if (!form.title.trim()) return setError('Give the hazard a name, e.g. "Dogs".');
    setSaving(true); setError('');
    try {
      const payload = { ...form, title: form.title.trim(), details: form.details.trim(), procedure: form.procedure.map((s) => s.trim()).filter(Boolean), client_id: clientId, active: true };
      if (hazard?.id) await api.entities.ClientHazard.update(hazard.id, payload);
      else await api.entities.ClientHazard.create(payload);
      onSaved();
    } catch (err) { setError(err.message || 'Unable to save the hazard.'); }
    finally { setSaving(false); }
  };

  const chip = (active) => `flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-accent'}`;

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{hazard?.id ? 'Edit hazard' : 'Add hazard'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label>Category *</Label>
            <div className="flex flex-wrap gap-2">
              {allHazardCategories(extraHazardCategories).map((c) => (
                <button key={c.key} type="button" className={chip(form.category === c.key)} onClick={() => set({ category: c.key })}>
                  <c.icon className="w-4 h-4" /> {c.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hazard-title">Hazard name *</Label>
            <Input id="hazard-title" value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Dogs" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>This is about</Label>
              <div className="flex flex-wrap gap-2">{HAZARD_APPLIES_TO.map((a) => <button key={a.key} type="button" className={chip(form.applies_to === a.key)} onClick={() => set({ applies_to: a.key })}>{a.label}</button>)}</div>
            </div>
            <div className="space-y-2">
              <Label>Risk</Label>
              <div className="flex flex-wrap gap-2">{RISK_LEVELS.map((r) => <button key={r.key} type="button" className={chip(form.risk_level === r.key)} onClick={() => set({ risk_level: r.key })}><span className={`h-2 w-2 rounded-full ${r.dot}`} /> {r.label}</button>)}</div>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hazard-details">What workers need to know</Label>
            <Textarea id="hazard-details" rows={3} value={form.details} onChange={(e) => set({ details: e.target.value })} placeholder="e.g. There are two dogs. The big one is friendly but will jump up." />
          </div>
          <div className="space-y-2">
            <Label>Procedure (steps to follow)</Label>
            {form.procedure.map((step, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span>
                <Textarea rows={1} className="min-h-[38px]" value={step} onChange={(e) => setStep(i, e.target.value)} placeholder={i === 0 ? 'e.g. Support workers are introduced to the dogs on their first visit' : 'Next step'} />
                <Button type="button" size="icon" variant="ghost" aria-label="Remove step" disabled={form.procedure.length === 1} onClick={() => set({ procedure: form.procedure.filter((_, j) => j !== i) })}><X className="w-4 h-4" /></Button>
              </div>
            ))}
            <Button type="button" size="sm" variant="outline" onClick={() => set({ procedure: [...form.procedure, ''] })}><Plus className="w-4 h-4" /> Add step</Button>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save hazard'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
