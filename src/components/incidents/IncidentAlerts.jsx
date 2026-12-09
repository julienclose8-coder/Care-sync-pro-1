import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Siren } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';

// Managers: a banner while incident reports are waiting for review, and a pop-up
// as soon as a worker sends a new one.
export default function IncidentAlerts() {
  const query = useQuery({ queryKey: ['incident-access'], queryFn: async () => (await api.functions.invoke('incidents', { action: 'access' })).data, retry: false });
  const live = query.data?.can_manage && !query.data?.setup_needed;
  useEffect(() => {
    if (!live) return undefined;
    return api.entities.IncidentReport.subscribe(({ type, data }) => {
      query.refetch();
      if (type === 'create' && data) toast({ variant: 'destructive', title: `New incident report ${data.reference || ''}`, description: `${data.reporter_name || 'A worker'}${data.client_name ? ` · ${data.client_name}` : ''}. Open Incidents to review it.` });
    });
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!live || !query.data.waiting) return null;
  return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
    <p className="flex items-center gap-2 font-medium"><Siren className="h-5 w-5" />{query.data.waiting} incident report{query.data.waiting === 1 ? '' : 's'} waiting for your review</p>
    <Button asChild variant="destructive"><Link to="/incidents?status=submitted">Review now</Link></Button>
  </div>;
}
