import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

// The organisation's own onboarding questions, set on the Setup page.
export default function OnboardingQuestions({ questions, answers, onChange }) {
  const set = (id, value) => onChange({ ...answers, [id]: value });
  const chip = (active) => `rounded-full border px-3 py-1.5 text-sm ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-accent'}`;
  return (
    <div className="space-y-4">
      {questions.map((q) => (
        <div key={q.id} className="space-y-1.5">
          <Label htmlFor={`q-${q.id}`}>{q.label}{q.required ? ' *' : ''}</Label>
          {q.type === 'long' ? <Textarea id={`q-${q.id}`} rows={3} value={answers[q.id] || ''} onChange={(e) => set(q.id, e.target.value)} />
            : q.type === 'yesno' ? <div className="flex gap-2">{['Yes', 'No'].map((v) => <button key={v} type="button" className={chip(answers[q.id] === v)} onClick={() => set(q.id, v)}>{v}</button>)}</div>
            : q.type === 'choice' ? <div className="flex flex-wrap gap-2">{(q.options || []).map((v) => <button key={v} type="button" className={chip(answers[q.id] === v)} onClick={() => set(q.id, v)}>{v}</button>)}</div>
            : <Input id={`q-${q.id}`} value={answers[q.id] || ''} onChange={(e) => set(q.id, e.target.value)} />}
        </div>
      ))}
    </div>
  );
}
