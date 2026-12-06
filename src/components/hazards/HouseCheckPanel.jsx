import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ClipboardCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { HOUSE_CHECK_ITEMS, HOUSE_CHECK_SECTIONS } from '@/lib/hazards';
import { formatDate, todayStr } from '@/lib/format';

const ANSWERS = [
  { key: 'yes', label: 'Yes', on: 'bg-emerald-600 text-white border-emerald-600' },
  { key: 'no', label: 'No', on: 'bg-red-600 text-white border-red-600' },
  { key: 'na', label: 'N/A', on: 'bg-slate-600 text-white border-slate-600' },
];

const labelFor = (key) => HOUSE_CHECK_ITEMS.find(([k]) => k === key)?.[1] || key;

// WHS house check: a dated checklist kept as history. Admins and support
// workers assigned to the client can complete one; only admins can delete.
export default function HouseCheckPanel({ clientId }) {
  const [checks, setChecks] = useState(null);
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState(null);

  const load = () => api.entities.HomeSafetyCheck.filter({ client_id: clientId }, '-check_date').then(setChecks).catch(() => setChecks([]));
  useEffect(() => { load(); }, [clientId]);

  const latest = checks?.[0];
  const latestIssues = latest ? Object.entries(latest.items || {}).filter(([, v]) => v?.answer === 'no') : [];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
          <span className="flex items-center gap-2"><ClipboardCheck className="w-4 h-4 text-primary" /> WHS house check</span>
          <Button size="sm" onClick={() => setOpen(true)}>Start house check</Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {checks === null ? <p className="text-sm text-muted-foreground">Loading checks…</p>
          : !latest ? <p className="text-sm text-muted-foreground">No house check done yet. Do one before the first in-home support and when anything changes.</p>
          : <>
            <div className={`rounded-lg border p-3 ${latestIssues.length ? 'border-red-200 bg-red-50' : 'border-emerald-200 bg-emerald-50'}`}>
              <p className="flex items-center gap-2 text-sm font-semibold">
                {latestIssues.length ? <AlertTriangle className="w-4 h-4 text-red-600" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                Last checked {formatDate(latest.check_date)}{latest.completed_by_name ? ` by ${latest.completed_by_name}` : ''}
                {' · '}{latestIssues.length ? `${latestIssues.length} issue${latestIssues.length === 1 ? '' : 's'}` : 'no issues'}
              </p>
              {latestIssues.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm">
                  {latestIssues.map(([key, v]) => <li key={key}>• {labelFor(key)}{v.note ? `: ${v.note}` : ''}</li>)}
                </ul>
              )}
              {latest.actions_required && <p className="mt-2 text-sm"><span className="font-medium">Actions: </span>{latest.actions_required}</p>}
            </div>
            {checks.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">History</p>
                {checks.map((c) => (
                  <button key={c.id} type="button" onClick={() => setViewing(c)} className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm hover:bg-accent">
                    <span>{formatDate(c.check_date)}{c.completed_by_name ? ` · ${c.completed_by_name}` : ''}</span>
                    <span className={c.issues_count ? 'text-red-600 font-medium' : 'text-emerald-700'}>{c.issues_count ? `${c.issues_count} issue${c.issues_count === 1 ? '' : 's'}` : 'All clear'}</span>
                  </button>
                ))}
              </div>
            )}
          </>}
      </CardContent>
      <HouseCheckForm open={open} clientId={clientId} onOpenChange={setOpen} onSaved={() => { setOpen(false); load(); }} />
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-xl max-h-[90dvh] overflow-y-auto">
          {viewing && <>
            <DialogHeader><DialogTitle>House check · {formatDate(viewing.check_date)}</DialogTitle></DialogHeader>
            {viewing.completed_by_name && <p className="text-sm text-muted-foreground">Completed by {viewing.completed_by_name}</p>}
            {HOUSE_CHECK_SECTIONS.map((s) => (
              <div key={s.title} className="space-y-1">
                <p className="text-sm font-semibold">{s.title}</p>
                {s.items.map(([key, label]) => {
                  const v = viewing.items?.[key];
                  return <p key={key} className="flex justify-between gap-3 text-sm"><span>{label}{v?.note ? ` (${v.note})` : ''}</span><span className={v?.answer === 'no' ? 'text-red-600 font-medium' : 'text-muted-foreground'}>{ANSWERS.find((a) => a.key === v?.answer)?.label || '—'}</span></p>;
                })}
              </div>
            ))}
            {viewing.actions_required && <p className="text-sm"><span className="font-medium">Actions required: </span>{viewing.actions_required}</p>}
            {viewing.notes && <p className="text-sm"><span className="font-medium">Notes: </span>{viewing.notes}</p>}
          </>}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function HouseCheckForm({ open, clientId, onOpenChange, onSaved }) {
  const [items, setItems] = useState({});
  const [meta, setMeta] = useState({ check_date: todayStr(), completed_by_name: '', actions_required: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setItems({}); setError('');
    setMeta({ check_date: todayStr(), completed_by_name: '', actions_required: '', notes: '' });
    api.auth.me().then((me) => setMeta((m) => ({ ...m, completed_by_name: m.completed_by_name || me.full_name || me.email || '' }))).catch(() => {});
  }, [open]);

  const answer = (key, value) => setItems((all) => ({ ...all, [key]: { ...all[key], answer: value } }));
  const note = (key, value) => setItems((all) => ({ ...all, [key]: { ...all[key], note: value } }));
  const answered = HOUSE_CHECK_ITEMS.filter(([k]) => items[k]?.answer).length;
  const issues = HOUSE_CHECK_ITEMS.filter(([k]) => items[k]?.answer === 'no');

  const submit = async (e) => {
    e.preventDefault();
    if (answered < HOUSE_CHECK_ITEMS.length) return setError(`Answer every question (${HOUSE_CHECK_ITEMS.length - answered} left).`);
    if (issues.some(([k]) => !items[k]?.note?.trim())) return setError('Add a note for each "No" answer.');
    if (issues.length && !meta.actions_required.trim()) return setError('Write the actions required to fix the issues.');
    setSaving(true); setError('');
    try {
      await api.entities.HomeSafetyCheck.create({ client_id: clientId, ...meta, items, issues_count: issues.length });
      onSaved();
    } catch (err) { setError(err.message || 'Unable to save the house check.'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>WHS house check</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="hc-date">Date of check</Label><Input id="hc-date" type="date" value={meta.check_date} onChange={(e) => setMeta({ ...meta, check_date: e.target.value })} required /></div>
            <div className="space-y-1.5"><Label htmlFor="hc-by">Completed by</Label><Input id="hc-by" value={meta.completed_by_name} onChange={(e) => setMeta({ ...meta, completed_by_name: e.target.value })} required /></div>
          </div>
          {HOUSE_CHECK_SECTIONS.map((section) => (
            <fieldset key={section.title} className="space-y-2">
              <legend className="text-sm font-semibold mb-1">{section.title}</legend>
              {section.items.map(([key, label]) => (
                <div key={key} className={`rounded-lg border p-3 space-y-2 ${items[key]?.answer === 'no' ? 'border-red-300 bg-red-50/50' : ''}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm flex-1 min-w-[12rem]">{label}</span>
                    <div className="flex gap-1.5">
                      {ANSWERS.map((a) => (
                        <button key={a.key} type="button" onClick={() => answer(key, a.key)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium ${items[key]?.answer === a.key ? a.on : 'bg-background hover:bg-accent'}`}>{a.label}</button>
                      ))}
                    </div>
                  </div>
                  {items[key]?.answer === 'no' && <Input value={items[key]?.note || ''} onChange={(e) => note(key, e.target.value)} placeholder="What is the issue?" />}
                </div>
              ))}
            </fieldset>
          ))}
          <div className="space-y-1.5"><Label htmlFor="hc-actions">Actions required{issues.length ? ' *' : ''}</Label><Textarea id="hc-actions" rows={2} value={meta.actions_required} onChange={(e) => setMeta({ ...meta, actions_required: e.target.value })} placeholder="What needs fixing, by whom and by when" /></div>
          <div className="space-y-1.5"><Label htmlFor="hc-notes">Other notes</Label><Textarea id="hc-notes" rows={2} value={meta.notes} onChange={(e) => setMeta({ ...meta, notes: e.target.value })} /></div>
          <p className="text-xs text-muted-foreground">{answered} of {HOUSE_CHECK_ITEMS.length} answered{issues.length ? ` · ${issues.length} issue${issues.length === 1 ? '' : 's'}` : ''}. Add ongoing risks (like pets) as hazards so workers see the procedure.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save house check'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
