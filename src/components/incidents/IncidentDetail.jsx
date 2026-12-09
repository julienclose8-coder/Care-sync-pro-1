import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { api } from '@/api/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import MobileSelect from '@/components/mobile/MobileSelect';
import Chips from '@/components/incidents/Chips';
import { categoryLabel } from '@/components/notes/noteCategories';
import {
  INCIDENT_TYPES, BODY_PARTS, INJURY_KINDS, TREATMENTS, PERSON_ROLES, EMERGENCY_SERVICES, INCIDENT_STATUSES, REPORTABLE_CATEGORIES, label,
} from '../../../supabase/functions/_shared/incidents.js';

const when = v => (v ? new Date(v).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' }) : '');

function Photo({ fileUrl }) {
  const [src, setSrc] = useState('');
  useEffect(() => { let live = true; api.files.openUrl(fileUrl).then(url => live && setSrc(url)).catch(() => {}); return () => { live = false; }; }, [fileUrl]);
  if (!src) return <div className="flex aspect-square items-center justify-center rounded-lg border bg-muted"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  return <a href={src} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-lg border"><img src={src} alt="Incident photo" className="h-full w-full object-cover" /></a>;
}

function Review({ record, onSaved }) {
  const [f, setF] = useState(() => ({
    status: record.status === 'submitted' ? 'under_review' : record.status,
    reportable: record.reportable === true ? 'yes' : record.reportable === false ? 'no' : '',
    reportable_category: record.reportable_category || '',
    commission_notified_at: record.commission_notified_at || '', safework_notified_at: record.safework_notified_at || '',
    family_informed: record.family_informed === true ? 'yes' : record.family_informed === false ? 'no' : '',
    manager_actions: record.manager_actions || '', outcome: record.outcome || '',
  }));
  const [saving, setSaving] = useState(false), [error, setError] = useState('');
  const set = c => setF(x => ({ ...x, ...c }));
  const yesNo = v => (v === 'yes' ? true : v === 'no' ? false : null);
  const save = async () => {
    setSaving(true); setError('');
    try {
      const { data } = await api.functions.invoke('incidents', { action: 'review', id: record.id, ...f, reportable: yesNo(f.reportable), family_informed: yesNo(f.family_informed) });
      onSaved(data.record);
    } catch (err) { setError(err.response?.data?.error || 'Unable to save the review.'); }
    finally { setSaving(false); }
  };
  const YES_NO = [['yes', 'Yes'], ['no', 'No']];
  return <section className="space-y-4 border-t pt-4">
    <h3 className="font-heading font-semibold">Manager review</h3>
    <div className="space-y-2"><Label>Is this an NDIS reportable incident?</Label><Chips label="Reportable" tone="danger" options={YES_NO} value={f.reportable} onChange={v => set({ reportable: v })} /></div>
    {f.reportable === 'yes' && <>
      <div className="space-y-2"><Label>Reportable incident type</Label><MobileSelect value={f.reportable_category} onValueChange={v => set({ reportable_category: v })} options={REPORTABLE_CATEGORIES.map(([value, l]) => ({ value, label: l }))} /></div>
      <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">Notify the NDIS Commission through the Commission Portal within 24 hours of becoming aware (5 business days for an unauthorised restrictive practice with no harm), then lodge the 5-day form.</p>
      <div className="space-y-2"><Label htmlFor="ir-commission">Date the NDIS Commission was notified</Label><Input id="ir-commission" type="date" value={f.commission_notified_at} onChange={e => set({ commission_notified_at: e.target.value })} /></div>
    </>}
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="ir-safework">SafeWork NSW notified (if notifiable)</Label><Input id="ir-safework" type="date" value={f.safework_notified_at} onChange={e => set({ safework_notified_at: e.target.value })} /></div>
      <div className="space-y-2"><Label>Family or guardian informed (with consent)</Label><Chips label="Family informed" options={YES_NO} value={f.family_informed} onChange={v => set({ family_informed: v })} /></div>
    </div>
    <div className="space-y-2"><Label htmlFor="ir-actions">Actions taken and support given</Label><Textarea id="ir-actions" rows={3} maxLength={10000} value={f.manager_actions} onChange={e => set({ manager_actions: e.target.value })} placeholder="Investigation, support offered to the participant, advocacy, changes to the support plan or risk register" /></div>
    <div className="space-y-2"><Label htmlFor="ir-outcome">Outcome</Label><Textarea id="ir-outcome" rows={2} maxLength={5000} value={f.outcome} onChange={e => set({ outcome: e.target.value })} /></div>
    <div className="space-y-2"><Label>Status</Label><Chips label="Status" options={INCIDENT_STATUSES.filter(([k]) => k !== 'submitted')} value={f.status} onChange={v => v && set({ status: v })} /></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button className="min-h-[44px]" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save review'}</Button>
  </section>;
}

export default function IncidentDetail({ id, onClose, onSaved }) {
  const query = useQuery({ queryKey: ['incident', id], queryFn: async () => (await api.functions.invoke('incidents', { action: 'get', id })).data });
  const record = query.data?.record;
  const manager = !!query.data?.can_manage;
  const item = (title, value) => <div><dt className="text-xs text-muted-foreground">{title}</dt><dd className="whitespace-pre-wrap break-words text-sm">{value || 'Not provided'}</dd></div>;
  return <Dialog open onOpenChange={o => !o && onClose()}>
    <DialogContent className="w-[calc(100%-1rem)] sm:w-full sm:max-w-2xl grid-cols-1 max-h-[92dvh] overflow-y-auto">
      {query.isLoading ? <div className="flex justify-center p-10"><Loader2 aria-label="Loading report" className="animate-spin text-primary" /></div>
        : query.isError ? <p role="alert" className="text-destructive">{query.error.response?.data?.error || 'Unable to open this report.'}</p>
        : <>
          <DialogHeader>
            <DialogTitle>Incident {record.reference}{record.client_name ? ` · ${record.client_name}` : ''}</DialogTitle>
            <DialogDescription>Reported by {record.reporter_name} on {when(record.created_date)}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            <Badge>{label(INCIDENT_STATUSES, record.status)}</Badge>
            {record.possibly_reportable && record.reportable !== false && <Badge variant="destructive"><AlertTriangle className="mr-1 h-3 w-3" />{record.reportable ? 'Reportable incident' : 'Possibly reportable'}</Badge>}
            {record.incident_types.map(t => <Badge key={t} variant="outline">{label(INCIDENT_TYPES, t)}</Badge>)}
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            {item('When it happened', when(record.occurred_at))}{item('Where', record.location)}
            {item('Emergency services', record.emergency_services.map(e => label(EMERGENCY_SERVICES, e)).join(', ') || 'None')}
            {item('Anyone injured', record.anyone_injured ? 'Yes' : 'No')}
            <div className="sm:col-span-2">{item('What happened', record.what_happened)}</div>
            <div className="sm:col-span-2">{item('What was done straight away', record.immediate_actions)}</div>
          </dl>
          {record.injuries?.length > 0 && <section className="space-y-2"><h3 className="font-heading font-semibold">Injuries</h3>
            {record.injuries.map((i, n) => <div key={n} className="rounded-lg border-2 border-red-200 p-3 text-sm">
              <p className="font-medium">{i.name} <span className="font-normal text-muted-foreground">· {label(PERSON_ROLES, i.role)}</span></p>
              <p><span className="text-muted-foreground">Where: </span>{i.body_parts.map(b => label(BODY_PARTS, b)).join(', ')}</p>
              {i.injury_kinds?.length > 0 && <p><span className="text-muted-foreground">Injury: </span>{i.injury_kinds.map(k => label(INJURY_KINDS, k)).join(', ')}</p>}
              <p><span className="text-muted-foreground">Treatment: </span>{label(TREATMENTS, i.treatment)}</p>
              {i.details && <p className="mt-1 whitespace-pre-wrap">{i.details}</p>}
            </div>)}
          </section>}
          {record.people_involved?.length > 0 && <section className="space-y-2"><h3 className="font-heading font-semibold">People involved</h3>
            <ul className="space-y-1 text-sm">{record.people_involved.map((p, n) => <li key={n}><span className="font-medium">{p.name}</span> · {label(PERSON_ROLES, p.role)}{p.details ? ` · ${p.details}` : ''}</li>)}</ul>
          </section>}
          {record.photos?.length > 0 && <section className="space-y-2"><h3 className="font-heading font-semibold">Photos</h3><div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{record.photos.map(p => <Photo key={p} fileUrl={p} />)}</div></section>}
          {query.data.notes?.length > 0 && <section className="space-y-2"><h3 className="font-heading font-semibold">Linked care notes</h3>
            {query.data.notes.map(n => <div key={n.id} className="rounded-lg border p-3 text-sm"><p className="text-xs text-muted-foreground">{categoryLabel(n.note_category)} · {n.author_name} · {when(n.created_date)}</p><p className="mt-1 whitespace-pre-wrap break-words">{n.content}</p></div>)}
          </section>}
          {!manager && record.outcome && <dl>{item('Outcome', record.outcome)}</dl>}
          {manager && <Review key={record.updated_date} record={record} onSaved={saved => { query.refetch(); onSaved?.(saved); }} />}
          {manager && record.activity?.length > 0 && <section className="space-y-1 border-t pt-4"><h3 className="font-heading font-semibold">History</h3>{record.activity.map((a, n) => <p key={n} className="text-xs text-muted-foreground">{when(a.at)} · {a.by}: {a.text}</p>)}</section>}
        </>}
    </DialogContent>
  </Dialog>;
}
