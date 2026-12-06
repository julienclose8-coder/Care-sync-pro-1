import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { ORG_SETTINGS_KEY, slugKey, useOrgSettings } from '@/lib/orgSettings';
import { HOUSE_CHECK_SECTIONS, HAZARD_CATEGORIES } from '@/lib/hazards';
import { DEFAULT_SUPPORTS } from '@/lib/supportSettings';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowDown, ArrowUp, Loader2, Plus, Settings2, Trash2 } from 'lucide-react';

const QUESTION_TYPES = [
  { key: 'text', label: 'Short answer' },
  { key: 'long', label: 'Long answer' },
  { key: 'yesno', label: 'Yes / No' },
  { key: 'choice', label: 'Pick from a list' },
];
const lines = (text) => text.split('\n').map((s) => s.trim()).filter(Boolean);

// Organisation setup: the questions and choice lists the app asks with.
export default function Settings() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const settings = useOrgSettings();
  const canEdit = user?.role === 'admin' && user?.is_owner;
  const [questions, setQuestions] = useState([]);
  const [sections, setSections] = useState([]);
  const [supportTypes, setSupportTypes] = useState('');
  const [hazardCats, setHazardCats] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!settings.data) return;
    setQuestions(settings.onboardingQuestions.map((q) => ({ id: q.id, label: q.label, type: q.type || 'text', options: (q.options || []).join('\n'), required: !!q.required })));
    setSections(settings.houseCheckSections.map((s) => ({ title: s.title, items: s.items.map(([, label]) => label).join('\n') })));
    setSupportTypes(settings.supportTypes.join('\n'));
    setHazardCats(settings.extraHazardCategories.join('\n'));
  }, [settings.data]);

  const save = async () => {
    setSaving(true); setMessage('');
    try {
      const ids = new Set();
      const onboarding_questions = questions.filter((q) => q.label.trim()).map((q) => ({
        id: q.id || slugKey(q.label, ids), label: q.label.trim(), type: q.type, required: q.required,
        options: q.type === 'choice' ? lines(q.options) : [],
      }));
      // Keep the standard house check keys where the wording is unchanged, so history lines up.
      const standard = new Map(HOUSE_CHECK_SECTIONS.flatMap((s) => s.items).map(([key, label]) => [label, key]));
      const keys = new Set();
      const house_check_sections = sections.filter((s) => s.title.trim() && lines(s.items).length).map((s) => ({
        title: s.title.trim(),
        items: lines(s.items).map((label) => [standard.has(label) && !keys.has(standard.get(label)) ? (keys.add(standard.get(label)), standard.get(label)) : slugKey(label, keys), label]),
      }));
      const types = lines(supportTypes);
      const next = {
        ...settings.raw,
        onboarding_questions,
        house_check_sections,
        support_types: types.join('|') === DEFAULT_SUPPORTS.join('|') ? [] : types,
        hazard_categories: lines(hazardCats),
      };
      await api.entities.Organisation.update(settings.orgId, { settings: next });
      await queryClient.invalidateQueries({ queryKey: ORG_SETTINGS_KEY });
      setMessage('Saved. New questions and lists apply from now on; past records keep their answers.');
    } catch (err) {
      setMessage(err?.response?.data?.error || err.message || 'Unable to save settings.');
    } finally { setSaving(false); }
  };

  const setQ = (i, patch) => setQuestions((all) => all.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const moveQ = (i, d) => setQuestions((all) => { const next = [...all]; const [q] = next.splice(i, 1); next.splice(i + d, 0, q); return next; });
  const setS = (i, patch) => setSections((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  if (settings.isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-6 p-4 pb-24 md:p-8">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 font-heading text-2xl font-bold"><Settings2 className="h-6 w-6 text-primary" />Setup</h1>
        <p className="text-sm text-muted-foreground">Change the questions and lists the app uses for your organisation.</p>
        {!canEdit && <p className="text-sm text-amber-700">Only the organisation owner can change these.</p>}
      </header>

      <fieldset disabled={!canEdit || saving} className="space-y-6">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Onboarding questions</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Extra questions asked during client onboarding, after the standard ones. Answers are saved with the client and printed on the onboarding PDF.</p>
            {questions.map((q, i) => (
              <div key={i} className="rounded-lg border p-3 space-y-2">
                <div className="flex items-start gap-2">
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">WHS house check questions</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Each line is a Yes / No / N/A question. Past checks keep the questions they were done with.</p>
            {sections.map((s, i) => (
              <div key={i} className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <Input value={s.title} onChange={(e) => setS(i, { title: e.target.value })} placeholder="Section title" className="font-medium" />
                  <Button type="button" size="icon" variant="ghost" aria-label="Remove section" onClick={() => setSections((all) => all.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                </div>
                <Textarea rows={Math.max(3, lines(s.items).length + 1)} value={s.items} onChange={(e) => setS(i, { items: e.target.value })} placeholder="One question per line" />
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setSections((all) => [...all, { title: '', items: '' }])}><Plus className="h-4 w-4" /> Add section</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setSections(HOUSE_CHECK_SECTIONS.map((s) => ({ title: s.title, items: s.items.map(([, l]) => l).join('\n') })))}>Reset to standard</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Support types</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">Choices for shifts and support requests. A client can still have their own list.</p>
            <Textarea rows={7} value={supportTypes} onChange={(e) => setSupportTypes(e.target.value)} placeholder="One per line" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Extra hazard categories</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">Standard: {HAZARD_CATEGORIES.map((c) => c.label).join(', ')}. Add your own, one per line.</p>
            <Textarea rows={3} value={hazardCats} onChange={(e) => setHazardCats(e.target.value)} placeholder="e.g. Fire risk" />
          </CardContent>
        </Card>
      </fieldset>

      {canEdit && (
        <div className="sticky bottom-4 flex items-center justify-end gap-3 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur">
          {message && <p className="text-sm text-muted-foreground flex-1">{message}</p>}
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save setup'}</Button>
        </div>
      )}
    </main>
  );
}
