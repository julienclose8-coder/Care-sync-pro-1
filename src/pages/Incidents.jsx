import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronRight, Loader2, Siren } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Chips from '@/components/incidents/Chips';
import IncidentReportForm from '@/components/incidents/IncidentReportForm';
import IncidentDetail from '@/components/incidents/IncidentDetail';
import PullToRefresh from '@/components/mobile/PullToRefresh';
import { INCIDENT_TYPES, INCIDENT_STATUSES, label } from '../../supabase/functions/_shared/incidents.js';

const STATUS_STYLE = { submitted: 'bg-red-600 text-white', under_review: 'bg-amber-100 text-amber-800', actioned: 'bg-teal-100 text-teal-800', closed: 'bg-slate-100 text-slate-600' };

// Incident register. Workers see the reports they sent; managers see every report.
export default function Incidents() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState(params.get('status') || '');
  const [creating, setCreating] = useState(params.get('new') === '1');
  const openId = params.get('id');
  const query = useQuery({ queryKey: ['incidents', status], queryFn: async () => (await api.functions.invoke('incidents', { action: 'list', status })).data });
  const manager = !!query.data?.can_manage;
  useEffect(() => api.entities.IncidentReport.subscribe(() => query.refetch()), []); // eslint-disable-line react-hooks/exhaustive-deps
  const open = id => setParams(p => { const n = new URLSearchParams(p); n.delete('new'); if (id) n.set('id', id); else n.delete('id'); return n; });
  return <PullToRefresh as="main" onRefresh={query.refetch} className="mx-auto max-w-4xl space-y-6 p-4 md:p-10">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="font-heading text-2xl font-bold md:text-3xl">{manager ? 'Incident register' : 'My incident reports'}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{manager ? 'Every incident reported by your team. Review each one and record any NDIS Commission or SafeWork notification.' : 'Report an incident and see what happens with reports you sent.'}</p></div>
      <Button variant="destructive" className="min-h-[48px]" disabled={query.data?.setup_needed} onClick={() => setCreating(true)}><Siren className="h-4 w-4" />Report an incident</Button>
    </div>
    {query.data?.setup_needed && <div role="alert" className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />Incident reports are not switched on yet. {manager ? 'Run the incident_reports SQL script in the Supabase SQL editor.' : 'Tell your manager about any incident by phone for now.'}</div>}
    {manager && <Chips label="Filter by status" options={[['', 'All'], ...INCIDENT_STATUSES]} value={status} onChange={v => setStatus(v || '')} />}
    {query.isLoading ? <div className="flex justify-center p-10"><Loader2 aria-label="Loading incidents" className="animate-spin text-primary" /></div>
      : query.isError ? <div role="alert" className="space-y-3"><p className="text-destructive">Unable to load incident reports.</p><Button variant="outline" onClick={() => query.refetch()}>Try again</Button></div>
      : !query.data.records.length ? <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">No incident reports{status ? ' with this status' : ''}.</p>
      : <ul className="space-y-2">{query.data.records.map(r => <li key={r.id}>
        <button type="button" onClick={() => open(r.id)} className="flex w-full items-center gap-3 rounded-xl border bg-card p-4 text-left hover:bg-muted/50">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{r.reference}</span><Badge className={`${STATUS_STYLE[r.status] || ''} border-0`}>{label(INCIDENT_STATUSES, r.status)}</Badge>{r.possibly_reportable && r.reportable !== false && <Badge variant="destructive">Possibly reportable</Badge>}{r.anyone_injured && <Badge variant="outline" className="border-red-300 text-red-700">Injury</Badge>}</div>
            <p className="mt-1 truncate text-sm">{r.client_name || 'No participant'} · {r.incident_types.map(t => label(INCIDENT_TYPES, t)).join(', ')}</p>
            <p className="text-xs text-muted-foreground">{new Date(r.occurred_at).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })}{manager ? ` · ${r.reporter_name}` : ''}</p>
          </div><ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
        </button></li>)}</ul>}
    <Button asChild variant="outline"><Link to="/">Back to home</Link></Button>
    <IncidentReportForm open={creating} onOpenChange={o => { setCreating(o); if (!o && params.get('new')) open(null); }} clientId={params.get('client') || ''} onSent={() => query.refetch()} />
    {openId && <IncidentDetail id={openId} onClose={() => open(null)} onSaved={() => query.refetch()} />}
  </PullToRefresh>;
}
