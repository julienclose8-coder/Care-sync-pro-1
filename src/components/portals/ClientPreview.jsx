import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import ClientPortal from '@/components/portals/ClientPortal';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Eye, Loader2 } from 'lucide-react';

const KEY = 'caresync.previewClient';

// Lets an admin see the Client portal as a chosen client. Read-only: every
// button and form inside is switched off, so nothing is sent or cancelled.
export default function ClientPreview() {
  const [clients, setClients] = useState(null);
  const [clientId, setClientId] = useState(() => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } });

  useEffect(() => {
    api.entities.Client.filter({ status: 'active' }, 'full_name').then((list) => {
      setClients(list);
      setClientId((id) => (list.some((c) => c.id === id) ? id : list[0]?.id || ''));
    }).catch(() => setClients([]));
  }, []);
  const choose = (id) => { setClientId(id); try { sessionStorage.setItem(KEY, id); } catch { /* ignore */ } };
  const client = clients?.find((c) => c.id === clientId);

  return (
    <div className="min-h-screen">
      <div className="safe-area-top sticky top-0 z-40 border-b border-amber-300 bg-amber-50 px-4 py-2 text-amber-900">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2">
          <Eye className="h-4 w-4 shrink-0" />
          <p className="text-sm font-medium">Client view preview. Buttons are switched off.</p>
          {clients?.length > 0 && (
            <Select value={clientId} onValueChange={choose}>
              <SelectTrigger className="h-9 w-full bg-white sm:ml-auto sm:w-64"><SelectValue placeholder="Choose a client" /></SelectTrigger>
              <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.full_name}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </div>
      </div>
      {clients === null ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : !client ? (
        <p className="p-8 text-center text-sm text-muted-foreground">No active clients yet. Add a client first, then you can see their view.</p>
      ) : (
        <ClientPortal key={client.id} preview user={{ id: '', email: client.email || '', full_name: client.full_name }} client={client} />
      )}
    </div>
  );
}
