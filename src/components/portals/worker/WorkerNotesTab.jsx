import React from 'react';
import { FileText, Sparkles, CheckCircle2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate, formatTime } from '@/lib/format';
import MyClientsSection from '@/components/portals/MyClientsSection';

const CATEGORY = { general: 'General', support: 'Support', supports: 'Supports', progress: 'Progress', medication: 'Medication', observation: 'Observation', behavioural: 'Behaviour', behaviours: 'Behaviours', moods: 'Moods', locked_concern: 'Private concern' };

// Client notes: shifts still waiting on a note, the worker's recent notes, and
// their clients' details.
export default function WorkerNotesTab({ user, needsNote, notes, shiftMap, clientMap, onNote, onAi, onEditNote }) {
  return (
    <div className="space-y-8">
      <section>
        <h1 className="font-heading text-2xl font-bold mb-1">Client notes</h1>
        <p className="text-sm text-muted-foreground mb-4">Write a note for every shift before you finish for the day.</p>
        <h2 className="font-heading font-bold text-lg mb-3">Shifts needing a note</h2>
        {needsNote.length === 0 ? (
          <p className="flex items-center justify-center gap-2 border border-dashed rounded-xl py-8 text-sm text-muted-foreground"><CheckCircle2 className="w-4 h-4 text-teal-600" /> All caught up.</p>
        ) : (
          <div className="space-y-2">
            {needsNote.map((s) => (
              <Card key={s.id} className="border-amber-300 bg-amber-50/60 shadow-sm">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold min-w-0 truncate">{clientMap[s.client_id]?.full_name || 'Client'}</p>
                    <p className="text-xs text-muted-foreground text-right shrink-0">{formatDate(s.date)}<br />{formatTime(s.start_time)} – {formatTime(s.end_time)}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" onClick={() => onAi(s)}><Sparkles className="w-4 h-4 mr-1" /> AI note</Button>
                    <Button size="sm" variant="outline" onClick={() => onNote(s)}><FileText className="w-4 h-4 mr-1" /> Write note</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-heading font-bold text-lg mb-3">My recent notes</h2>
        {notes.length === 0 ? (
          <p className="border border-dashed rounded-xl py-8 text-center text-sm text-muted-foreground">You haven't written any notes yet.</p>
        ) : (
          <div className="space-y-2">
            {notes.slice(0, 20).map((n) => {
              const shift = n.shift_id ? shiftMap[n.shift_id] : null;
              return (
                <button key={n.id} type="button" onClick={() => onEditNote(n)} className="w-full text-left rounded-xl border bg-card p-4 shadow-sm hover:bg-muted/50">
                  <div className="flex items-start justify-between gap-3 mb-1">
                    <p className="font-semibold text-sm min-w-0 truncate">{clientMap[n.client_id]?.full_name || 'Client'}</p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {n.status === 'draft' && <Badge variant="outline" className="border-amber-400 text-amber-700">Draft</Badge>}
                      <Badge variant="secondary">{CATEGORY[n.note_category] || 'Note'}</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mb-1">{shift ? `Shift ${formatDate(shift.date)}` : formatDate(String(n.created_date).slice(0, 10))}</p>
                  <p className="text-sm text-muted-foreground line-clamp-2 whitespace-pre-wrap">{n.content}</p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <MyClientsSection user={user} />
    </div>
  );
}
