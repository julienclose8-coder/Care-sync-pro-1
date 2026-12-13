import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Phone, Siren } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { helpRequestSummary } from '@/lib/helpReasons';

const when = (iso) => new Date(iso).toLocaleString('en-AU', { timeZone: 'Australia/Sydney', weekday: 'short', hour: 'numeric', minute: '2-digit' });

// Managers: open help requests from workers, with a pop-up the moment one comes in.
export default function HelpRequestAlerts() {
  const query = useQuery({ queryKey: ['help-requests', 'open'], queryFn: async () => (await api.functions.invoke('helpRequests', { action: 'open' })).data, retry: false });
  const live = query.data && !query.data.setup_needed;
  useEffect(() => {
    if (!live) return undefined;
    return api.entities.HelpRequest.subscribe(({ type, data }) => {
      query.refetch();
      if (type === 'create' && data) toast({ variant: 'destructive', title: `HELP: ${data.worker_name || 'A worker'} needs help`, description: `${helpRequestSummary(data)}${data.client_name ? ` · with ${data.client_name}` : ''}` });
    });
  }, [live]);

  const update = async (id, status) => {
    try { await api.functions.invoke('helpRequests', { action: 'update', id, status }); }
    catch (err) { toast({ variant: 'destructive', title: 'Could not update', description: err.response?.data?.error || 'Please try again.' }); }
    query.refetch();
  };

  const items = query.data?.items || [];
  if (!items.length) return null;
  return (
    <section role="alert" className="space-y-2 rounded-xl border-2 border-red-400 bg-red-50 p-4 text-red-950">
      <h2 className="flex items-center gap-2 font-heading font-bold"><Siren className="h-5 w-5" /> {items.length} help request{items.length === 1 ? '' : 's'}</h2>
      {items.map((h) => (
        <div key={h.id} className="rounded-lg bg-white p-3 space-y-2 border border-red-200">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold">{h.worker_name || 'Worker'}{h.client_name ? ` · with ${h.client_name}` : ''}</p>
            <p className="text-xs text-muted-foreground">{when(h.created_date)}{h.status === 'acknowledged' ? ` · ${h.acknowledged_by} is on it` : ''}</p>
          </div>
          <p className="text-sm"><span className={`font-medium ${h.called_000 ? 'text-red-700' : ''}`}>{helpRequestSummary(h)}</span>{h.message ? `: ${h.message}` : ''}</p>
          <div className="flex flex-wrap gap-2">
            {h.worker_phone && <Button asChild size="sm"><a href={`tel:${h.worker_phone.replace(/[^\d+]/g, '')}`}><Phone className="h-4 w-4" /> Call {h.worker_name?.split(' ')[0] || 'worker'}</a></Button>}
            {h.latitude != null && <Button asChild size="sm" variant="outline"><a href={`https://maps.google.com/?q=${h.latitude},${h.longitude}`} target="_blank" rel="noreferrer"><MapPin className="h-4 w-4" /> Location</a></Button>}
            {h.status === 'open' && <Button size="sm" variant="outline" onClick={() => update(h.id, 'acknowledged')}>I'm on it</Button>}
            <Button size="sm" variant="outline" onClick={() => update(h.id, 'resolved')}>Resolved</Button>
          </div>
        </div>
      ))}
    </section>
  );
}
