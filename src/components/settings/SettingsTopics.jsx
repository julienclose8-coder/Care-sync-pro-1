import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { slugKey } from '@/lib/orgSettings';
import { HOUSE_CHECK_SECTIONS, HAZARD_CATEGORIES, allHazardCategories } from '@/lib/hazards';
import { DEFAULT_SUPPORTS } from '@/lib/supportSettings';
import { DISABILITIES, DISABILITY_CATEGORIES } from '@/lib/disabilities';
import { LIFE_AREAS, NDIS_SUPPORT_TYPES } from '@/lib/ndis';
import ListEditor from '@/components/settings/ListEditor';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertTriangle, ArrowDown, ArrowUp, BookOpen, ChevronDown, ChevronRight, ClipboardList, HeartHandshake, Home, ListChecks, Plus, Trash2 } from 'lucide-react';

const QUESTION_TYPES = [
  { key: 'text', label: 'Short answer' },
  { key: 'long', label: 'Long answer' },
  { key: 'yesno', label: 'Yes / No' },
  { key: 'choice', label: 'Pick from a list' },
];
const lines = (text) => text.split('\n').map((s) => s.trim()).filter(Boolean);
const uniqueKey = (label, taken, prefix = '') => {
  const set = new Set(taken);
  return prefix + slugKey(label, new Set([...set].map((k) => k.replace(prefix, ''))));
};

function SaveBar({ canEdit, saving, message, onSave }) {
  if (!canEdit) return null;
  return (
    <div className="sticky bottom-4 flex items-center justify-end gap-3 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur">
      {message && <p className="text-sm text-muted-foreground flex-1">{message}</p>}
      <Button onClick={onSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
    </div>
  );
}

function Topic({ intro, canEdit, saving, message, onSave, children }) {
  return (
    <div className="space-y-4">
      {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
      <fieldset disabled={!canEdit || saving} className="space-y-4">{children}</fieldset>
      <SaveBar canEdit={canEdit} saving={saving} message={message} onSave={onSave} />
    </div>
  );
}

// ---------- Onboarding questions ----------
function OnboardingTopic({ ctx }) {
  const { settings, save } = ctx;
  const [questions, setQuestions] = useState([]);
  useEffect(() => {
    setQuestions(settings.onboardingQuestions.map((q) => ({ id: q.id, label: q.label, type: q.type || 'text', options: (q.options || []).join('\n'), required: !!q.required })));
  }, [settings.data]);
  const setQ = (i, patch) => setQuestions((all) => all.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const moveQ = (i, d) => setQuestions((all) => { const next = [...all]; const [q] = next.splice(i, 1); next.splice(i + d, 0, q); return next; });
  const onSave = () => {
    const ids = new Set(questions.map((q) => q.id).filter(Boolean));
    save({ onboarding_questions: questions.filter((q) => q.label.trim()).map((q) => ({
      id: q.id || slugKey(q.label, ids), label: q.label.trim(), type: q.type, required: q.required,
      options: q.type === 'choice' ? lines(q.options) : [],
    })) });
  };
  return (
    <Topic {...ctx} onSave={onSave} intro="Extra questions asked during client onboarding, after the standard ones. Answers are saved with the client and printed on the onboarding PDF.">
      {questions.map((q, i) => (
        <div key={q.id || `new-${i}`} className="rounded-lg border p-3 space-y-2">
          <div className="flex items-start gap-1">
            <Input value={q.label} onChange={(e) => setQ(i, { label: e.target.value })} placeholder="Question, e.g. Does the client have a behaviour support plan?" />
            <Button type="button" size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => moveQ(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
            <Button type="button" size="icon" variant="ghost" aria-label="Move down" disabled={i === questions.length - 1} onClick={() => moveQ(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
            <Button type="button" size="icon" variant="ghost" aria-label="Remove question" onClick={() => setQuestions((all) => all.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Select value={q.type} onValueChange={(v) => setQ(i, { type: v })}>
              <SelectTrigger className="h-8 w-48"><SelectValue /></SelectTrigger>
              <SelectContent>{QUESTION_TYPES.map((t) => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}</SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={q.required} onCheckedChange={(v) => setQ(i, { required: v === true })} /> Required</label>
          </div>
          {q.type === 'choice' && <Textarea rows={3} value={q.options} onChange={(e) => setQ(i, { options: e.target.value })} placeholder="One choice per line" />}
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => setQuestions((all) => [...all, { id: '', label: '', type: 'text', options: '', required: false }])}><Plus className="h-4 w-4" /> Add question</Button>
    </Topic>
  );
}

// ---------- WHS house check ----------
function HouseCheckTopic({ ctx }) {
  const { settings, save } = ctx;
  const [sections, setSections] = useState([]);
  const toEditable = (list) => list.map((s, i) => ({ key: `s${i}`, label: s.title, items: s.items.map(([key, label]) => ({ key, label })) }));
  useEffect(() => { setSections(toEditable(settings.houseCheckSections)); }, [settings.data]);
  const onSave = () => {
    const keys = new Set();
    sections.forEach((s) => s.items.forEach((it) => it.key && keys.add(it.key)));
    save({ house_check_sections: sections.filter((s) => s.label.trim()).map((s) => ({
      title: s.label.trim(),
      items: s.items.filter((it) => it.label.trim()).map((it) => [it.key || slugKey(it.label, keys), it.label.trim()]),
    })).filter((s) => s.items.length) });
  };
  return (
    <Topic {...ctx} onSave={onSave} intro="Each question is answered Yes / No / N/A. Rename, reorder, add or remove sections and questions. Past checks keep the questions they were done with.">
      <ListEditor items={sections} onChange={setSections} addLabel="Add section" placeholder="Section title"
        newItem={() => ({ key: `s${Date.now()}`, label: '', items: [] })}
        renderExtra={(s, patch) => (
          <div className="pl-3 border-l-2">
            <ListEditor items={s.items} onChange={(items) => patch({ items })} addLabel="Add question" placeholder="Question" />
          </div>
        )} />
      <Button type="button" variant="ghost" size="sm" onClick={() => setSections(toEditable(HOUSE_CHECK_SECTIONS))}>Reset to standard</Button>
    </Topic>
  );
}

// ---------- Support types ----------
function SupportTypesTopic({ ctx }) {
  const { settings, save } = ctx;
  const [types, setTypes] = useState([]);
  useEffect(() => { setTypes(settings.supportTypes.map((label, i) => ({ key: `t${i}`, label }))); }, [settings.data]);
  const onSave = () => {
    const list = types.map((t) => t.label.trim()).filter(Boolean);
    save({ support_types: list.join('|') === DEFAULT_SUPPORTS.join('|') ? [] : list });
  };
  return (
    <Topic {...ctx} onSave={onSave} intro="The support types you can pick for shifts and support requests. A client can still have their own list.">
      <ListEditor items={types} onChange={setTypes} addLabel="Add support type" placeholder="Support type" newItem={() => ({ key: `t${Date.now()}`, label: '' })} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={() => setTypes(NDIS_SUPPORT_TYPES.map((t, i) => ({ key: `n${i}`, label: t.label })))}>Use NDIS support types</Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setTypes(DEFAULT_SUPPORTS.map((label, i) => ({ key: `d${i}`, label })))}>Reset to standard</Button>
      </div>
      <Card>
        <CardContent className="pt-4 space-y-2">
          <p className="text-sm font-semibold">NDIS support types and where they are claimed</p>
          <ul className="space-y-2">
            {NDIS_SUPPORT_TYPES.map((t) => (
              <li key={t.label} className="text-sm"><span className="font-medium">{t.label}</span> <span className="text-muted-foreground">· {t.budget}: {t.category}</span><br /><span className="text-xs text-muted-foreground">{t.examples}</span></li>
            ))}
          </ul>
          <Link to="/ndis-guide" className="text-sm text-primary underline">What support workers can and can’t do</Link>
        </CardContent>
      </Card>
    </Topic>
  );
}

// ---------- Hazard categories ----------
function HazardCategoriesTopic({ ctx }) {
  const { settings, save } = ctx;
  const [cats, setCats] = useState([]);
  useEffect(() => { setCats(allHazardCategories(settings.hazardCategorySetting).filter((c) => c.key !== 'other').map(({ key, label }) => ({ key, label }))); }, [settings.data]);
  const onSave = () => {
    const taken = cats.map((c) => c.key).filter(Boolean);
    save({ hazard_category_list: cats.filter((c) => c.label.trim()).map((c) => {
      const key = c.key || uniqueKey(c.label, taken, 'custom_');
      taken.push(key);
      return { key, label: c.label.trim() };
    }) });
  };
  return (
    <Topic {...ctx} onSave={onSave} intro="The categories hazards are grouped under. Renaming a category keeps its hazards with it. Hazards in a removed category show under Other.">
      <ListEditor items={cats} onChange={setCats} addLabel="Add category" placeholder="Category name" />
      <Button type="button" variant="ghost" size="sm" onClick={() => setCats(HAZARD_CATEGORIES.filter((c) => c.key !== 'other').map(({ key, label }) => ({ key, label })))}>Reset to standard</Button>
    </Topic>
  );
}

// ---------- Disabilities & support needs ----------
function DisabilitiesTopic({ ctx }) {
  const { settings, save } = ctx;
  const [cats, setCats] = useState([]);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    setCats(settings.disabilityCategories.map(({ key, label }) => ({ key, label })));
    setItems(settings.disabilities.map((d) => ({ ...d, needs: (d.needs || []).map((n, i) => ({ key: `n${i}`, ...n })) })));
  }, [settings.data]);
  const setItem = (key, patch) => setItems((all) => all.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const onSave = () => {
    const catKeys = cats.map((c) => c.key).filter(Boolean);
    const savedCats = cats.filter((c) => c.label.trim()).map((c) => { const key = c.key || uniqueKey(c.label, catKeys); catKeys.push(key); return { key, label: c.label.trim() }; });
    save({
      disability_categories: savedCats,
      disability_library: items.filter((d) => d.label.trim()).map((d) => ({
        key: d.key, label: d.label.trim(), category: savedCats.some((c) => c.key === d.category) ? d.category : (savedCats[savedCats.length - 1]?.key || 'other'),
        needs: d.needs.filter((n) => n.label.trim()).map((n) => ({ label: n.label.trim(), area: n.area || '' })),
      })),
    });
  };
  const addDisability = (category) => {
    const key = uniqueKey(`new ${Date.now()}`, items.map((d) => d.key), 'custom_');
    setItems((all) => [...all, { key, label: '', category, needs: [] }]);
    setOpen(key);
  };
  return (
    <Topic {...ctx} onSave={onSave} intro="The disabilities you can add to a client, grouped by category, and the support needs suggested for each. Suggestions are only offered, never added automatically, because everyone is different.">
      <div className="space-y-2">
        <p className="text-sm font-semibold">Categories</p>
        <ListEditor items={cats} onChange={setCats} addLabel="Add category" placeholder="Category name" />
      </div>
      {cats.filter((c) => c.key).map((c) => (
        <div key={c.key} className="space-y-2">
          <p className="text-sm font-semibold">{c.label || 'Untitled category'}</p>
          {items.filter((d) => d.category === c.key).map((d) => (
            <div key={d.key} className="rounded-lg border">
              <div className="flex items-center gap-1 p-2">
                <Button type="button" size="icon" variant="ghost" aria-label="Show support needs" onClick={() => setOpen(open === d.key ? null : d.key)}>{open === d.key ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</Button>
                <Input value={d.label} onChange={(e) => setItem(d.key, { label: e.target.value })} placeholder="Disability name" />
                <Select value={d.category} onValueChange={(v) => setItem(d.key, { category: v })}>
                  <SelectTrigger className="w-40 shrink-0"><SelectValue /></SelectTrigger>
                  <SelectContent>{cats.filter((x) => x.key).map((x) => <SelectItem key={x.key} value={x.key}>{x.label || x.key}</SelectItem>)}</SelectContent>
                </Select>
                <Button type="button" size="icon" variant="ghost" aria-label="Remove disability" onClick={() => setItems((all) => all.filter((x) => x.key !== d.key))}><Trash2 className="h-4 w-4" /></Button>
              </div>
              {open === d.key && (
                <div className="border-t p-3 space-y-2">
                  <p className="text-xs text-muted-foreground">Suggested support needs ({d.needs.length})</p>
                  <ListEditor items={d.needs} onChange={(needs) => setItem(d.key, { needs })} addLabel="Add support need" placeholder="e.g. Support with money handling and budgeting"
                    newItem={() => ({ key: `n${Date.now()}`, label: '', area: '' })}
                    renderExtra={(n, patch) => (
                      <Select value={n.area || 'none'} onValueChange={(v) => patch({ area: v === 'none' ? '' : v })}>
                        <SelectTrigger className="h-8"><SelectValue placeholder="NDIS life area" /></SelectTrigger>
                        <SelectContent><SelectItem value="none">No life area</SelectItem>{LIFE_AREAS.map((a) => <SelectItem key={a.key} value={a.key}>{a.label}</SelectItem>)}</SelectContent>
                      </Select>
                    )} />
                </div>
              )}
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => addDisability(c.key)}><Plus className="h-4 w-4" /> Add disability</Button>
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" onClick={() => { setCats(DISABILITY_CATEGORIES.map(({ key, label }) => ({ key, label }))); setItems(DISABILITIES.map((d) => ({ ...d, needs: d.needs.map((n, i) => ({ key: `n${i}`, ...n })) }))); }}>Reset to standard list</Button>
    </Topic>
  );
}

export const SETTINGS_TOPICS = [
  { key: 'onboarding', label: 'Onboarding questions', icon: ClipboardList, description: 'Extra questions asked when onboarding a new client.', component: OnboardingTopic, count: (s) => s.onboardingQuestions.length },
  { key: 'house-check', label: 'WHS house check', icon: Home, description: 'Sections and questions on the house check form.', component: HouseCheckTopic, count: (s) => s.houseCheckSections.reduce((n, x) => n + x.items.length, 0) },
  { key: 'support-types', label: 'Support types', icon: ListChecks, description: 'Support types for shifts, including NDIS support types.', component: SupportTypesTopic, count: (s) => s.supportTypes.length },
  { key: 'hazard-categories', label: 'Hazard categories', icon: AlertTriangle, description: 'Categories that client hazards are grouped under.', component: HazardCategoriesTopic, count: (s) => allHazardCategories(s.hazardCategorySetting).length },
  { key: 'disabilities', label: 'Disabilities & support needs', icon: HeartHandshake, description: 'Disability list by category, with suggested support needs.', component: DisabilitiesTopic, count: (s) => s.disabilities.length },
  { key: 'ndis-guide', label: 'NDIS guide', icon: BookOpen, description: 'What support workers can and can’t do, support types and goals.', href: '/ndis-guide' },
];
