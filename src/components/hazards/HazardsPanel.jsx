import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertTriangle, Pencil, Plus, Trash2 } from 'lucide-react';
import { HAZARD_APPLIES_TO, allHazardCategories, hazardCategory, riskLevel } from '@/lib/hazards';
import { useOrgSettings } from '@/lib/orgSettings';
import HazardForm from '@/components/hazards/HazardForm';

// A client's hazards as bubbles, grouped by category. Tap a bubble to see the
// details and the procedure. Admins can add, edit and remove hazards.
export default function HazardsPanel({ clientId, canEdit = false, compact = false }) {
  const [hazards, setHazards] = useState(null);
  const [filter, setFilter] = useState('all');
  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null); // {} for a new hazard
  const [error, setError] = useState('');
  const { hazardCategorySetting } = useOrgSettings();

  const load = () => api.entities.ClientHazard.filter({ client_id: clientId, active: true }, 'category')
    .then(setHazards)
    .catch(() => { setHazards([]); setError('Hazards could not be loaded.'); });
  useEffect(() => { load(); }, [clientId]);

  const remove = async (hazard) => {
    setError('');
    try { await api.entities.ClientHazard.delete(hazard.id); setViewing(null); load(); }
    catch (err) { setError(err.message || 'Unable to remove the hazard.'); }
  };

  const list = hazards || [];
  const inCategory = (key) => list.filter((h) => hazardCategory(h.category, hazardCategorySetting).key === key);
  const known = allHazardCategories(hazardCategorySetting);
  const orphanKeys = [...new Set(list.map((h) => hazardCategory(h.category, hazardCategorySetting).key))].filter((k) => !known.some((c) => c.key === k));
  const used = [...known, ...orphanKeys.map((k) => hazardCategory(k))].filter((c) => inCategory(c.key).length > 0);
  const groups = used.filter((c) => filter === 'all' || c.key === filter);
  const highCount = list.filter((h) => h.risk_level === 'high').length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
          <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-500" /> Hazards
            {list.length > 0 && <span className="text-xs font-normal text-muted-foreground">· {list.length}{highCount ? `, ${highCount} high risk` : ''}</span>}
          </span>
          {canEdit && <Button size="sm" onClick={() => setEditing({})}><Plus className="w-4 h-4" /> Add hazard</Button>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {hazards === null ? <p className="text-sm text-muted-foreground">Loading hazards…</p>
          : list.length === 0 ? <p className="text-sm text-muted-foreground">No hazards recorded{canEdit ? ' yet. Add one, such as a dog that jumps up, with the steps workers should follow.' : '.'}</p>
          : <>
            {!compact && used.length > 1 && (
              <div className="flex flex-wrap gap-2">
                <Bubble active={filter === 'all'} onClick={() => setFilter('all')}>All · {list.length}</Bubble>
                {used.map((c) => <Bubble key={c.key} active={filter === c.key} onClick={() => setFilter(c.key)}><c.icon className="w-3.5 h-3.5" /> {c.label} · {inCategory(c.key).length}</Bubble>)}
              </div>
            )}
            <div className="space-y-3">
              {groups.map((c) => (
                <div key={c.key} className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><c.icon className="w-3.5 h-3.5" /> {c.label}</p>
                  <div className="flex flex-wrap gap-2">
                    {inCategory(c.key).map((h) => {
                      const risk = riskLevel(h.risk_level);
                      return (
                        <button key={h.id} type="button" onClick={() => setViewing(h)}
                          className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium shadow-sm transition hover:shadow ${risk.bubble}`}>
                          <span className={`h-2 w-2 rounded-full ${risk.dot}`} aria-hidden="true" />
                          {h.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Tap a hazard to see what to do. Colour shows the risk: green low, amber medium, red high.</p>
          </>}
      </CardContent>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[90dvh] overflow-y-auto">
          {viewing && <HazardDetail hazard={viewing} extra={hazardCategorySetting} />}
          {viewing && canEdit && (
            <DialogFooter className="gap-2">
              <Button variant="ghost" className="text-destructive" onClick={() => remove(viewing)}><Trash2 className="w-4 h-4" /> Remove</Button>
              <Button variant="outline" onClick={() => { setEditing(viewing); setViewing(null); }}><Pencil className="w-4 h-4" /> Edit</Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {canEdit && <HazardForm open={!!editing} hazard={editing} clientId={clientId} onOpenChange={(o) => !o && setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </Card>
  );
}

function Bubble({ active, onClick, children }) {
  return (
    <button type="button" onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-accent'}`}>
      {children}
    </button>
  );
}

function HazardDetail({ hazard, extra }) {
  const category = hazardCategory(hazard.category, extra);
  const risk = riskLevel(hazard.risk_level);
  const applies = HAZARD_APPLIES_TO.find((a) => a.key === hazard.applies_to);
  const steps = Array.isArray(hazard.procedure) ? hazard.procedure.filter(Boolean) : [];
  const Icon = category.icon;
  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2"><Icon className="w-5 h-5 text-primary" /> {hazard.title}</DialogTitle>
      </DialogHeader>
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full border bg-muted px-2.5 py-1">{category.label}</span>
        {applies && <span className="rounded-full border bg-muted px-2.5 py-1">About: {applies.label}</span>}
        <span className={`rounded-full border px-2.5 py-1 font-medium ${risk.bubble}`}>{risk.label} risk</span>
      </div>
      {hazard.details && <div><p className="text-xs font-semibold text-muted-foreground mb-1">What to know</p><p className="text-sm whitespace-pre-wrap">{hazard.details}</p></div>}
      <div>
        <p className="text-xs font-semibold text-muted-foreground mb-2">Procedure</p>
        {steps.length ? (
          <ol className="space-y-2">
            {steps.map((step, i) => (
              <li key={i} className="flex gap-3 rounded-lg border bg-muted/40 p-2.5 text-sm">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{i + 1}</span>
                <span className="whitespace-pre-wrap pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-muted-foreground">No procedure written yet.</p>}
      </div>
    </div>
  );
}
