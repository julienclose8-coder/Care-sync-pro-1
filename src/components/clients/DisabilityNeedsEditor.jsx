import React, { useMemo, useState } from 'react';
import { useOrgSettings } from '@/lib/orgSettings';
import { LIFE_AREAS, lifeArea } from '@/lib/ndis';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Check, HeartHandshake, Plus, Sparkles, X } from 'lucide-react';

const bubble = 'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition';
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

// Read-only bubbles for a client's disabilities and support needs.
export function DisabilityNeedsView({ client }) {
  const { disabilityCategories } = useOrgSettings();
  const disabilities = Array.isArray(client?.disabilities) ? client.disabilities : [];
  const needs = Array.isArray(client?.support_need_items) ? client.support_need_items : [];
  if (!disabilities.length && !needs.length) return null;
  const catLabel = (key) => disabilityCategories.find((c) => c.key === key)?.label || 'Other';
  return (
    <div className="space-y-3">
      {disabilities.length > 0 && <div className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">Disabilities</p>
        <div className="flex flex-wrap gap-1.5">{disabilities.map((d) => <span key={d.key} className={`${bubble} border-primary/30 bg-primary/10`} title={catLabel(d.category)}>{d.label}</span>)}</div>
      </div>}
      {needs.length > 0 && <div className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">Support needs</p>
        <NeedsByArea needs={needs} />
      </div>}
    </div>
  );
}

function NeedsByArea({ needs, onRemove }) {
  const groups = [...LIFE_AREAS, { key: '', label: 'Other' }].map((a) => ({ ...a, items: needs.filter((n) => (n.area || '') === a.key || (a.key === '' && !lifeArea(n.area))) })).filter((g) => g.items.length);
  return (
    <div className="space-y-2">
      {groups.map((g) => (
        <div key={g.key || 'other'}>
          <p className="text-xs text-muted-foreground">{g.label}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {g.items.map((n) => (
              <span key={n.id} className={`${bubble} bg-muted`}>
                {n.label}
                {onRemove && <button type="button" aria-label={`Remove ${n.label}`} onClick={() => onRemove(n)} className="rounded-full p-0.5 hover:bg-background"><X className="h-3 w-3" /></button>}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// Pick a client's disabilities (bubbles by category) and their support needs.
// Picking a disability shows its suggested support needs to tap on; none are
// added automatically. value = { disabilities, support_need_items }.
export default function DisabilityNeedsEditor({ value, onChange, disabled = false }) {
  const { disabilityCategories, disabilities: library } = useOrgSettings();
  const chosen = value.disabilities || [];
  const needs = value.support_need_items || [];
  const [adding, setAdding] = useState(false);
  const [category, setCategory] = useState('');
  const [focus, setFocus] = useState(null); // disability key whose suggestions are shown
  const [otherName, setOtherName] = useState('');
  const [needText, setNeedText] = useState('');
  const [needArea, setNeedArea] = useState('');

  const emit = (patch) => onChange({ disabilities: chosen, support_need_items: needs, ...patch });
  const hasNeed = (label) => needs.some((n) => n.label.toLowerCase() === label.toLowerCase());
  const catKey = category || disabilityCategories[0]?.key || 'other';
  const focusItem = useMemo(() => chosen.find((d) => d.key === focus) && (library.find((d) => d.key === focus) || null), [focus, chosen, library]);

  const addDisability = (d) => {
    if (!chosen.some((x) => x.key === d.key)) emit({ disabilities: [...chosen, { key: d.key, label: d.label, category: d.category }] });
    setFocus(d.key);
  };
  const addOther = () => {
    const label = otherName.trim();
    if (!label) return;
    addDisability({ key: `other_${label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`, label, category: catKey });
    setOtherName('');
  };
  const removeDisability = (d) => { emit({ disabilities: chosen.filter((x) => x.key !== d.key) }); if (focus === d.key) setFocus(null); };
  const toggleNeed = (n, disabilityKey) => {
    if (hasNeed(n.label)) emit({ support_need_items: needs.filter((x) => x.label.toLowerCase() !== n.label.toLowerCase()) });
    else emit({ support_need_items: [...needs, { id: newId(), label: n.label, area: n.area || '', disability_key: disabilityKey || '' }] });
  };
  const addOwnNeed = () => {
    const label = needText.trim();
    if (!label || hasNeed(label)) return;
    emit({ support_need_items: [...needs, { id: newId(), label, area: needArea, disability_key: '' }] });
    setNeedText('');
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-sm font-semibold"><HeartHandshake className="h-4 w-4 text-primary" />Disabilities</p>
        <div className="flex flex-wrap gap-1.5">
          {chosen.length === 0 && <p className="text-sm text-muted-foreground">None added yet.</p>}
          {chosen.map((d) => (
            <span key={d.key} className={`${bubble} ${focus === d.key ? 'border-primary bg-primary text-primary-foreground' : 'border-primary/30 bg-primary/10'}`}>
              <button type="button" onClick={() => setFocus(focus === d.key ? null : d.key)}>{d.label}</button>
              {!disabled && <button type="button" aria-label={`Remove ${d.label}`} onClick={() => removeDisability(d)} className="rounded-full p-0.5 hover:bg-background/30"><X className="h-3 w-3" /></button>}
            </span>
          ))}
          {!disabled && <Button type="button" size="sm" variant="outline" className="h-8 rounded-full" onClick={() => setAdding((a) => !a)}><Plus className="h-4 w-4" />Add disability</Button>}
        </div>

        {adding && !disabled && (
          <div className="rounded-lg border p-3 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {disabilityCategories.map((c) => (
                <button key={c.key} type="button" onClick={() => setCategory(c.key)} className={`${bubble} text-xs ${catKey === c.key ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'}`}>{c.label}</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {library.filter((d) => d.category === catKey).map((d) => {
                const on = chosen.some((x) => x.key === d.key);
                return <button key={d.key} type="button" onClick={() => (on ? setFocus(d.key) : addDisability(d))} className={`${bubble} ${on ? 'border-primary bg-primary/10' : 'hover:bg-muted'}`}>{on ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}{d.label}</button>;
              })}
            </div>
            <div className="flex gap-2">
              <Input value={otherName} onChange={(e) => setOtherName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOther(); } }} placeholder="Not listed? Type it here" />
              <Button type="button" variant="secondary" onClick={addOther} disabled={!otherName.trim()}>Add</Button>
            </div>
          </div>
        )}

        {focusItem && focusItem.needs?.length > 0 && !disabled && (
          <div className="rounded-lg border border-dashed border-primary/40 bg-primary/5 p-3 space-y-2">
            <p className="flex items-center gap-1.5 text-sm font-medium"><Sparkles className="h-4 w-4 text-primary" />Common support needs with {focusItem.label}</p>
            <p className="text-xs text-muted-foreground">Tap the ones that apply to this client. Everyone is different, so only add what fits.</p>
            <div className="flex flex-wrap gap-1.5">
              {focusItem.needs.map((n) => {
                const on = hasNeed(n.label);
                return <button key={n.label} type="button" onClick={() => toggleNeed(n, focusItem.key)} className={`${bubble} text-left ${on ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'}`}>{on ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Plus className="h-3.5 w-3.5 shrink-0" />}{n.label}</button>;
              })}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold">Support needs</p>
        <p className="text-xs text-muted-foreground">What the client needs help with because of their disability.</p>
        {needs.length === 0 ? <p className="text-sm text-muted-foreground">None added yet. Tap a disability above to see suggestions, or add your own.</p>
          : <NeedsByArea needs={needs} onRemove={disabled ? null : (n) => emit({ support_need_items: needs.filter((x) => x.id !== n.id) })} />}
        {!disabled && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input value={needText} onChange={(e) => setNeedText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOwnNeed(); } }} placeholder="Add a support need, e.g. Support to plan the weekly shop" />
            <Select value={needArea || 'none'} onValueChange={(v) => setNeedArea(v === 'none' ? '' : v)}>
              <SelectTrigger className="sm:w-56"><SelectValue placeholder="NDIS life area" /></SelectTrigger>
              <SelectContent><SelectItem value="none">No life area</SelectItem>{LIFE_AREAS.map((a) => <SelectItem key={a.key} value={a.key}>{a.label}</SelectItem>)}</SelectContent>
            </Select>
            <Button type="button" variant="secondary" onClick={addOwnNeed} disabled={!needText.trim()}>Add</Button>
          </div>
        )}
      </div>
    </div>
  );
}
