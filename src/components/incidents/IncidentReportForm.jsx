import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Camera, CheckCircle2, Loader2, Phone, Plus, Trash2, X } from 'lucide-react';
import { api } from '@/api/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import MobileSelect from '@/components/mobile/MobileSelect';
import Chips from '@/components/incidents/Chips';
import { categoryLabel } from '@/components/notes/noteCategories';
import {
  INCIDENT_TYPES, BODY_PARTS, INJURY_KINDS, TREATMENTS, PERSON_ROLES, EMERGENCY_SERVICES, looksReportable,
} from '../../../supabase/functions/_shared/incidents.js';

const STEPS = ['What happened', 'Injuries', 'People involved', 'Photos and notes'];
const localNow = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const blankInjury = (name = '', role = '') => ({ key: crypto.randomUUID(), name, role, body_parts: [], injury_kinds: [], treatment: '', details: '' });
const blankPerson = (name = '', role = '') => ({ key: crypto.randomUUID(), name, role, details: '' });
const MAX_PHOTOS = 10;

// The worker's incident report: four short steps, mostly taps. On send it goes
// straight to the managers.
export default function IncidentReportForm({ open, onOpenChange, clientId: startClient = '', onSent }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setStep(0); setError(''); setSending(false); setSent(null); setPhotos([]);
    setForm({ client_id: startClient, occurred_at: localNow(), location: '', incident_types: [], what_happened: '', emergency_services: [], anyone_injured: null, injuries: [], people: [], immediate_actions: '', linked_note_ids: [] });
  }, [open, startClient]);

  const context = useQuery({
    queryKey: ['incident-context', form?.client_id || ''],
    enabled: open && !!form,
    queryFn: async () => (await api.functions.invoke('incidents', { action: 'context', client_id: form?.client_id || '' })).data,
  });
  const clients = context.data?.clients || [];
  const me = context.data?.me;
  const participant = clients.find(c => c.id === form?.client_id);
  const set = changes => setForm(f => ({ ...f, ...changes }));
  const setRow = (list, key, changes) => set({ [list]: form[list].map(r => (r.key === key ? { ...r, ...changes } : r)) });
  const removeRow = (list, key) => set({ [list]: form[list].filter(r => r.key !== key) });
  const uploading = photos.some(p => p.status === 'uploading');
  const reportable = useMemo(() => form && looksReportable({ incident_types: form.incident_types, injuries: form.injuries }), [form]);

  if (!form) return null;

  const quickPeople = [
    participant && { name: participant.full_name, role: 'participant' },
    me && { name: me.name, role: 'support_worker' },
  ].filter(Boolean);

  const check = () => {
    if (step === 0) {
      if (!form.incident_types.length) return 'Tap what kind of incident it was.';
      if (!form.what_happened.trim()) return 'Tell us what happened.';
      if (form.occurred_at && new Date(form.occurred_at) > new Date(Date.now() + 10 * 60000)) return 'The time cannot be in the future.';
    }
    if (step === 1) {
      if (form.anyone_injured === null) return 'Was anyone injured? Tap Yes or No.';
      if (form.anyone_injured) {
        if (!form.injuries.length) return 'Add who was injured.';
        if (form.injuries.some(i => !i.name.trim())) return 'Add the name of each injured person.';
        if (form.injuries.some(i => !i.body_parts.length)) return 'Tap where on the body each person was injured.';
      }
    }
    return '';
  };
  const next = () => { const problem = check(); setError(problem); if (!problem) setStep(s => s + 1); };

  const addPhotos = async files => {
    const list = [...files].filter(f => f.type.startsWith('image/')).slice(0, MAX_PHOTOS - photos.length);
    if (!list.length) return;
    const added = list.map(file => ({ key: crypto.randomUUID(), preview: URL.createObjectURL(file), status: 'uploading', file_url: '' }));
    setPhotos(p => [...p, ...added]);
    await Promise.all(list.map(async (file, i) => {
      const key = added[i].key;
      try {
        if (file.size > 20 * 1024 * 1024) throw new Error('too big');
        const { file_url } = await api.files.upload(file);
        setPhotos(p => p.map(x => (x.key === key ? { ...x, status: 'done', file_url } : x)));
      } catch {
        setPhotos(p => p.map(x => (x.key === key ? { ...x, status: 'failed' } : x)));
      }
    }));
  };

  const send = async () => {
    setSending(true); setError('');
    try {
      const { data } = await api.functions.invoke('incidents', {
        action: 'create',
        client_id: form.client_id,
        occurred_at: form.occurred_at ? new Date(form.occurred_at).toISOString() : '',
        location: form.location, incident_types: form.incident_types, what_happened: form.what_happened,
        emergency_services: form.emergency_services, immediate_actions: form.immediate_actions,
        anyone_injured: !!form.anyone_injured,
        injuries: form.anyone_injured ? form.injuries.map(({ key, ...i }) => i) : [],
        people_involved: form.people.filter(p => p.name.trim()).map(({ key, ...p }) => p),
        photos: photos.filter(p => p.status === 'done').map(p => p.file_url),
        linked_note_ids: form.linked_note_ids,
      });
      setSent(data.record);
      await onSent?.(data.record);
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to send the report. Check your connection and try again.');
    } finally { setSending(false); }
  };

  const close = () => { if (!sending) onOpenChange(false); };
  const notes = context.data?.notes || [];

  return <Dialog open={open} onOpenChange={o => (o ? onOpenChange(true) : close())}>
    <DialogContent className="w-[calc(100%-1rem)] sm:w-full sm:max-w-xl grid-cols-1 max-h-[94dvh] overflow-y-auto">
      {sent ? <div className="space-y-4 py-2 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-teal-600" />
        <DialogHeader><DialogTitle className="text-center">Sent to your manager</DialogTitle><DialogDescription className="text-center">Reference {sent.reference}. It is saved as a record and your manager has been notified.</DialogDescription></DialogHeader>
        {sent.possibly_reportable && <div className="rounded-lg border-2 border-red-400 bg-red-50 p-3 text-left text-sm text-red-800"><p className="flex items-center gap-2 font-semibold"><Phone className="h-4 w-4" />Phone your manager now as well</p><p className="mt-1">This may be an NDIS reportable incident. Policy 9 says to tell the owner within 1 hour.</p></div>}
        <Button className="w-full min-h-[48px]" onClick={() => onOpenChange(false)}>Done</Button>
      </div> : <>
        <DialogHeader>
          <DialogTitle>Report an incident</DialogTitle>
          <DialogDescription>Step {step + 1} of {STEPS.length}: {STEPS[step]}</DialogDescription>
        </DialogHeader>
        <div className="flex gap-1" aria-hidden="true">{STEPS.map((s, i) => <div key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-primary' : 'bg-muted'}`} />)}</div>

        {step === 0 && <div className="space-y-5">
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><p>Make sure everyone is safe first. If someone is hurt or in danger, call <a className="font-semibold underline" href="tel:000">000</a>.</p></div>
          <div className="space-y-2"><Label>Participant</Label>
            {context.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : <MobileSelect value={form.client_id} onValueChange={v => set({ client_id: v, linked_note_ids: [] })} options={[{ value: '', label: 'No participant involved' }, ...clients.map(c => ({ value: c.id, label: c.full_name }))]} />}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="incident-when">When</Label><Input id="incident-when" type="datetime-local" value={form.occurred_at} max={localNow()} onChange={e => set({ occurred_at: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="incident-where">Where</Label><Input id="incident-where" value={form.location} maxLength={300} placeholder="e.g. Participant's bathroom" onChange={e => set({ location: e.target.value })} /></div>
          </div>
          <div className="space-y-2"><Label>What kind of incident? <span className="font-normal text-muted-foreground">Tap all that fit</span></Label><Chips multiple label="Incident type" options={INCIDENT_TYPES} value={form.incident_types} onChange={v => set({ incident_types: v })} /></div>
          <div className="space-y-2"><Label htmlFor="incident-what">What happened?</Label><Textarea id="incident-what" rows={5} maxLength={10000} value={form.what_happened} onChange={e => set({ what_happened: e.target.value })} placeholder="What you saw and heard, in order. Stick to the facts." /></div>
          <div className="space-y-2"><Label>Emergency services called? <span className="font-normal text-muted-foreground">Leave blank if none</span></Label><Chips multiple label="Emergency services" tone="danger" options={EMERGENCY_SERVICES} value={form.emergency_services} onChange={v => set({ emergency_services: v })} /></div>
        </div>}

        {step === 1 && <div className="space-y-5">
          <div className="space-y-2"><Label>Was anyone injured?</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant={form.anyone_injured === true ? 'destructive' : 'outline'} className="min-h-[52px] text-base" onClick={() => set({ anyone_injured: true, injuries: form.injuries.length ? form.injuries : [] })}>Yes</Button>
              <Button type="button" variant={form.anyone_injured === false ? 'default' : 'outline'} className="min-h-[52px] text-base" onClick={() => set({ anyone_injured: false })}>No</Button>
            </div>
          </div>
          {form.anyone_injured && <>
            <div className="space-y-2"><Label>Who was injured?</Label>
              <div className="flex flex-wrap gap-2">
                {quickPeople.filter(q => !form.injuries.some(i => i.name === q.name)).map(q => <Button key={q.name} type="button" variant="outline" className="min-h-[44px]" onClick={() => set({ injuries: [...form.injuries, blankInjury(q.name, q.role)] })}><Plus className="h-4 w-4" />{q.role === 'support_worker' && q.name === me?.name ? 'Me' : q.name}</Button>)}
                <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => set({ injuries: [...form.injuries, blankInjury()] })}><Plus className="h-4 w-4" />Someone else</Button>
              </div>
            </div>
            {form.injuries.map((injury, n) => <fieldset key={injury.key} className="space-y-4 rounded-xl border-2 border-red-200 p-3">
              <div className="flex items-center gap-2"><legend className="sr-only">Injured person {n + 1}</legend>
                <Input aria-label="Injured person's name" value={injury.name} maxLength={160} placeholder="Name" onChange={e => setRow('injuries', injury.key, { name: e.target.value })} />
                <Button type="button" size="icon" variant="ghost" aria-label="Remove this person" onClick={() => removeRow('injuries', injury.key)}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <Chips label="Role" options={PERSON_ROLES.filter(([k]) => k !== 'witness')} value={injury.role} onChange={v => setRow('injuries', injury.key, { role: v })} />
              <div className="space-y-2"><Label>Where on the body?</Label><Chips multiple tone="danger" label="Where on the body" options={BODY_PARTS} value={injury.body_parts} onChange={v => setRow('injuries', injury.key, { body_parts: v })} /></div>
              <div className="space-y-2"><Label>What kind of injury?</Label><Chips multiple label="Kind of injury" options={INJURY_KINDS} value={injury.injury_kinds} onChange={v => setRow('injuries', injury.key, { injury_kinds: v })} /></div>
              <div className="space-y-2"><Label>Treatment</Label><Chips label="Treatment" options={TREATMENTS} value={injury.treatment} onChange={v => setRow('injuries', injury.key, { treatment: v })} /></div>
              <Textarea aria-label="Injury details" rows={2} maxLength={2000} value={injury.details} placeholder="Anything else about the injury (optional)" onChange={e => setRow('injuries', injury.key, { details: e.target.value })} />
            </fieldset>)}
          </>}
        </div>}

        {step === 2 && <div className="space-y-5">
          <div className="space-y-2"><Label>Everyone else involved or who saw it</Label>
            <div className="flex flex-wrap gap-2">
              {quickPeople.filter(q => !form.people.some(p => p.name === q.name) && !form.injuries.some(i => i.name === q.name)).map(q => <Button key={q.name} type="button" variant="outline" className="min-h-[44px]" onClick={() => set({ people: [...form.people, blankPerson(q.name, q.role)] })}><Plus className="h-4 w-4" />{q.role === 'support_worker' && q.name === me?.name ? 'Me' : q.name}</Button>)}
              <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => set({ people: [...form.people, blankPerson()] })}><Plus className="h-4 w-4" />Add a person</Button>
            </div>
            {!form.people.length && <p className="text-sm text-muted-foreground">Add other workers, family, the public and witnesses. Skip if no one else was involved.</p>}
          </div>
          {form.people.map(person => <div key={person.key} className="space-y-3 rounded-xl border p-3">
            <div className="flex items-center gap-2">
              <Input aria-label="Person's name" value={person.name} maxLength={160} placeholder="Name" onChange={e => setRow('people', person.key, { name: e.target.value })} />
              <Button type="button" size="icon" variant="ghost" aria-label="Remove this person" onClick={() => removeRow('people', person.key)}><Trash2 className="h-4 w-4" /></Button>
            </div>
            <Chips label="Role" options={PERSON_ROLES} value={person.role} onChange={v => setRow('people', person.key, { role: v })} />
            <Input aria-label="How they were involved" value={person.details} maxLength={500} placeholder="How they were involved (optional)" onChange={e => setRow('people', person.key, { details: e.target.value })} />
          </div>)}
          <div className="space-y-2"><Label htmlFor="incident-actions">What did you do straight away?</Label><Textarea id="incident-actions" rows={3} maxLength={5000} value={form.immediate_actions} onChange={e => set({ immediate_actions: e.target.value })} placeholder="e.g. First aid, called family, moved to a safe place" /></div>
        </div>}

        {step === 3 && <div className="space-y-5">
          <div className="space-y-2"><Label>Photos <span className="font-normal text-muted-foreground">Optional, up to {MAX_PHOTOS}</span></Label>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={e => { addPhotos(e.target.files); e.target.value = ''; }} />
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {photos.map(p => <div key={p.key} className="relative aspect-square overflow-hidden rounded-lg border bg-muted">
                <img src={p.preview} alt="Incident photo" className={`h-full w-full object-cover ${p.status === 'failed' ? 'opacity-40' : ''}`} />
                {p.status === 'uploading' && <Loader2 className="absolute inset-0 m-auto h-6 w-6 animate-spin text-white drop-shadow" />}
                {p.status === 'failed' && <p className="absolute inset-x-0 bottom-0 bg-red-600 px-1 text-center text-[10px] text-white">Upload failed</p>}
                <button type="button" aria-label="Remove photo" className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white" onClick={() => setPhotos(list => list.filter(x => x.key !== p.key))}><X className="h-3 w-3" /></button>
              </div>)}
              {photos.length < MAX_PHOTOS && <button type="button" onClick={() => fileRef.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-sm text-muted-foreground hover:bg-muted"><Camera className="h-6 w-6" />Add photo</button>}
            </div>
          </div>
          <div className="space-y-2"><Label>Link care notes <span className="font-normal text-muted-foreground">Optional</span></Label>
            {!form.client_id ? <p className="text-sm text-muted-foreground">Choose a participant in step 1 to link their notes.</p>
              : !notes.length ? <p className="text-sm text-muted-foreground">No notes for {participant?.full_name || 'this participant'} yet.</p>
              : <div className="max-h-56 space-y-2 overflow-y-auto">{notes.map(n => {
                const on = form.linked_note_ids.includes(n.id);
                return <button key={n.id} type="button" aria-pressed={on} onClick={() => set({ linked_note_ids: on ? form.linked_note_ids.filter(id => id !== n.id) : [...form.linked_note_ids, n.id] })} className={`w-full rounded-lg border-2 p-2 text-left text-sm ${on ? 'border-primary bg-primary/5' : 'border-border'}`}>
                  <p className="text-xs text-muted-foreground">{on ? '✓ Linked · ' : ''}{categoryLabel(n.note_category)} · {n.author_name} · {new Date(n.created_date).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                  <p className="line-clamp-2">{n.content}</p>
                </button>;
              })}</div>}
          </div>
          {reportable && <div className="rounded-lg border-2 border-red-400 bg-red-50 p-3 text-sm text-red-800"><p className="font-semibold">This may be an NDIS reportable incident</p><p className="mt-1">Send this report, then phone your manager straight away. They must notify the NDIS Commission within 24 hours.</p></div>}
        </div>}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex items-center justify-between gap-2 pt-1">
          {step === 0 ? <Button variant="ghost" onClick={close}>Cancel</Button> : <Button variant="outline" className="min-h-[48px]" disabled={sending} onClick={() => { setError(''); setStep(s => s - 1); }}>Back</Button>}
          {step < STEPS.length - 1
            ? <Button className="min-h-[48px] px-8" onClick={next}>Next</Button>
            : <Button className="min-h-[48px] px-6" variant="destructive" disabled={sending || uploading} onClick={send}>{sending ? <><Loader2 className="h-4 w-4 animate-spin" />Sending…</> : uploading ? 'Uploading photos…' : 'Send to manager'}</Button>}
        </div>
      </>}
    </DialogContent>
  </Dialog>;
}
