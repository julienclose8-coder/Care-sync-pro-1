import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Link } from 'react-router-dom';
import { Link2, Siren } from 'lucide-react';
import { categoryLabel } from '@/components/notes/noteCategories';

const short = n => `${categoryLabel(n.note_category)} · ${n.author_name} · ${new Date(n.created_date).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}`;
const jump = id => document.querySelector(`[data-care-note-id="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

export default function CareNoteList({ notes, onEdit, onDelete, allNotes = notes }) {
  const byId = Object.fromEntries(allNotes.map(n => [n.id, n]));
  // Links work both ways: a note shows the notes it links to and the notes linking to it.
  const linksFor = note => [...new Set([...(note.linked_note_ids || []), ...allNotes.filter(n => (n.linked_note_ids || []).includes(note.id)).map(n => n.id)])].map(id => byId[id]).filter(Boolean);
  if (!notes.length) return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No notes in this category yet.</p>;
  return <div className="space-y-3">{notes.map(note => <article key={note.id} data-care-note-id={note.id} className="min-w-0 rounded-lg border bg-card p-4 space-y-3">
    <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><Badge variant="secondary">{categoryLabel(note.note_category)}{note.behavioural_subtype ? ` · ${note.behavioural_subtype === 'positive' ? 'Positive' : 'Negative'}` : ''}</Badge>{note.status === 'draft' && <Badge variant="outline" className="ml-1 border-amber-400 text-amber-700">Draft</Badge>}{note.note_category === 'locked_concern' && <Badge variant="outline" className="ml-1 border-red-300 text-red-700">Private</Badge>}{note.ai_assisted && <Badge variant="outline" className="ml-1">AI-assisted</Badge>}<p className="mt-2 break-words text-xs text-muted-foreground">{note.author_name} · {new Date(note.created_date).toLocaleString('en-AU')}{note.shift_id ? ' · Linked to support' : ''}</p></div>
      {note.can_manage && <div className="flex gap-1"><Button size="sm" variant="ghost" aria-label="Edit note" onClick={() => onEdit(note)}>Edit</Button><Button size="sm" variant="ghost" aria-label="Delete note" onClick={() => onDelete(note)}>Delete</Button></div>}
    </div>{note.evidence_note || note.worker_note ? <div className="space-y-2">
      <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Client note</p><p className="whitespace-pre-wrap break-words text-sm">{note.content}</p></div>
      {note.evidence_note && <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Evidence of support</p><p className="whitespace-pre-wrap break-words text-sm">{note.evidence_note}</p></div>}
      {note.worker_note && <div className="rounded-md border border-dashed bg-muted/40 p-2"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Support worker note · managers only</p><p className="whitespace-pre-wrap break-words text-sm">{note.worker_note}</p></div>}
    </div> : <p className="whitespace-pre-wrap break-words text-sm">{note.content}</p>}
    {(linksFor(note).length > 0 || note.incidents?.length > 0) && <div className="flex flex-wrap gap-1.5 border-t pt-2">
      {linksFor(note).map(n => <button key={n.id} type="button" onClick={() => jump(n.id)} className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs hover:bg-muted"><Link2 aria-hidden="true" className="h-3 w-3" />{short(n)}</button>)}
      {(note.incidents || []).map(r => <Link key={r.id} to={`/incidents?id=${r.id}`} className="inline-flex items-center gap-1 rounded-full border border-red-300 px-2 py-1 text-xs text-red-700 hover:bg-red-50"><Siren aria-hidden="true" className="h-3 w-3" />Incident {r.reference}</Link>)}
    </div>}
  </article>)}</div>;
}