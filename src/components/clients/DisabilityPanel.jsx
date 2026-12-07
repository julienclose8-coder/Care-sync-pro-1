import React, { useState } from 'react';
import { api } from '@/api/client';
import { Card, CardContent } from '@/components/ui/card';
import DisabilityNeedsEditor from '@/components/clients/DisabilityNeedsEditor';

// Client page: disabilities and support needs, saved as soon as they change.
export default function DisabilityPanel({ client, onChanged }) {
  const [value, setValue] = useState({ disabilities: client.disabilities || [], support_need_items: client.support_need_items || [] });
  const [error, setError] = useState('');
  const change = async (next) => {
    const before = value;
    setValue(next); setError('');
    try { await api.entities.Client.update(client.id, { disabilities: next.disabilities, support_need_items: next.support_need_items }); onChanged?.(); }
    catch (err) { setValue(before); setError(err.message || 'Unable to save.'); }
  };
  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <DisabilityNeedsEditor value={value} onChange={change} />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {(client.disability_info || client.support_needs) && (
          <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
            {client.disability_info && <p className="whitespace-pre-wrap"><span className="font-medium">Disability details: </span>{client.disability_info}</p>}
            {client.support_needs && <p className="whitespace-pre-wrap"><span className="font-medium">Other support needs: </span>{client.support_needs}</p>}
            <p className="text-xs text-muted-foreground">Change these notes with Edit profile.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
