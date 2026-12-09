import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link2 } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { categoryLabel } from '@/components/notes/noteCategories';

// Pick other notes about the same participant to link to this one, for example
// another worker's note about the same personal care.
export default function NoteLinkPicker({ clientId, noteId, value, onChange, disabled }) {
  const [open, setOpen] = useState(value.length > 0);
  const query = useQuery({ queryKey: ['care-notes', clientId], enabled: !!clientId && open, queryFn: async () => (await api.functions.invoke('careNotes', { action: 'list', client_id: clientId })).data });
  const notes = (query.data?.notes || []).filter(n => n.id !== noteId && n.note_category !== 'locked_concern').slice(0, 40);
  if (!clientId) return null;
  if (!open) return <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => setOpen(true)}><Link2 className="h-4 w-4" />Link to another note</Button>;
  return <div className="space-y-2">
    <p className="flex items-center gap-1.5 text-sm font-medium"><Link2 className="h-4 w-4" />Linked notes {value.length > 0 && <span className="text-muted-foreground">({value.length})</span>}</p>
    {query.isLoading ? <p className="text-xs text-muted-foreground">Loading notes…</p> : !notes.length ? <p className="text-xs text-muted-foreground">No other notes for this participant yet.</p>
      : <div className="max-h-48 space-y-1.5 overflow-y-auto">{notes.map(n => {
        const on = value.includes(n.id);
        return <button key={n.id} type="button" disabled={disabled} aria-pressed={on} onClick={() => onChange(on ? value.filter(id => id !== n.id) : [...value, n.id])} className={`w-full rounded-lg border-2 p-2 text-left text-xs ${on ? 'border-primary bg-primary/5' : 'border-border'}`}>
          <p className="text-muted-foreground">{on ? '✓ ' : ''}{categoryLabel(n.note_category)} · {n.author_name} · {new Date(n.created_date).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })}</p>
          <p className="line-clamp-2 text-sm">{n.content}</p>
        </button>;
      })}</div>}
  </div>;
}
