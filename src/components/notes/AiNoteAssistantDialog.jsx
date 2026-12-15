import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles, Send, RotateCcw, FileText, Lock, ShieldCheck } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { NOTE_CATEGORIES, BEHAVIOURAL_SUBTYPES, categoryLabel } from '@/components/notes/noteCategories';
import MobileSelect from '@/components/mobile/MobileSelect';
import { toast } from '@/components/ui/use-toast';
import { formatDate } from '@/lib/format';
import { applyChecklistUpdates } from '@/lib/supportActivities';
import { useAuth } from '@/lib/AuthContext';

export default function AiNoteAssistantDialog({ open, onOpenChange, client, clientName, shift, onSaved }) {
  const [category, setCategory] = useState('support');
  const [subtype, setSubtype] = useState('positive');
  const [phase, setPhase] = useState('setup');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [evidence, setEvidence] = useState('');
  const [workerNote, setWorkerNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [updates, setUpdates] = useState([]);
  const [checked, setChecked] = useState(false);
  const { user } = useAuth();
  const scrollRef = useRef(null);

  useEffect(() => {
    if (open) {
      setCategory('support'); setSubtype('positive'); setPhase('setup');
      setMessages([]); setInput(''); setDraft(''); setEvidence(''); setWorkerNote(''); setError(''); setUpdates([]); setChecked(false);
    }
  }, [open]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages, loading]);

  const compile = async (history) => {
    setLoading(true); setError('');
    try {
      const res = await api.functions.invoke('careNoteAssistant', {
        action: 'compile', category, behavioural_subtype: category === 'behavioural' ? subtype : '',
        client_id: client?.id, shift_id: shift?.id || '', messages: history,
      });
      setDraft(res.data.content || ''); setEvidence(res.data.evidence_note || ''); setWorkerNote(res.data.worker_note || '');
      setUpdates(Array.isArray(res.data.checklist_updates) ? res.data.checklist_updates : []);
      setChecked(false); setPhase('review');
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to generate the note.');
    } finally { setLoading(false); }
  };

  const ask = async (nextMessages) => {
    setLoading(true); setError('');
    try {
      const res = await api.functions.invoke('careNoteAssistant', {
        action: 'ask', category, behavioural_subtype: category === 'behavioural' ? subtype : '',
        client_id: client?.id, shift_id: shift?.id || '', messages: nextMessages,
      });
      const data = res.data;
      if (data.complete) {
        await compile(nextMessages);
      } else {
        setMessages([...nextMessages, { role: 'assistant', text: data.question, topic: data.topic }]);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to reach the AI assistant.');
    } finally { setLoading(false); }
  };

  const start = () => { setPhase('collect'); ask([]); };

  const send = () => {
    const text = input.trim();
    if (!text || loading) return;
    const next = [...messages, { role: 'user', text }];
    setMessages(next); setInput('');
    ask(next);
  };

  const save = async () => {
    if (!draft.trim() || !checked) return;
    setSaving(true); setError('');
    try {
      await api.functions.invoke('careNotes', {
        action: 'save', client_id: client?.id, shift_id: shift?.id || '',
        note_category: category, behavioural_subtype: category === 'behavioural' ? subtype : '',
        content: draft.trim(), ai_assisted: true, ...(category !== 'locked_concern' ? { evidence_note: evidence.trim(), worker_note: workerNote.trim() } : {}), status: 'draft',
      });
      let ticked = 0;
      try { ticked = await applyChecklistUpdates(api, shift, updates, user); }
      catch { toast({ title: 'Checklist not updated', description: 'The note was saved, but the shift checklist could not be updated. Tick it from the shift instead.' }); }
      toast({ title: 'Draft saved', description: `${categoryLabel(category)} draft saved for you to review and edit.${ticked ? ' The shift checklist was updated from your answers.' : ''}` });
      await onSaved?.(); onOpenChange(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to save the note.');
    } finally { setSaving(false); }
  };

  const restart = () => { setUpdates([]); setMessages([]); setDraft(''); setPhase('setup'); setError(''); setInput(''); };
  const close = () => { if (!loading && !saving) onOpenChange(false); };
  const clientId = client?.id;

  return <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
    <DialogContent className="w-[calc(100%-2rem)] sm:w-full sm:max-w-lg grid-cols-1 max-h-[92dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /> AI note assistant</DialogTitle>
        <DialogDescription>{clientName || client?.full_name || 'Client'}{shift ? ` · ${formatDate(shift.date)}` : ''} · Guided Q&A drafts the note for you.</DialogDescription>
      </DialogHeader>

      {!clientId && <p className="text-sm text-destructive">Select a client first.</p>}

      {clientId && phase === 'setup' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Note category</Label>
            <MobileSelect value={category} onValueChange={setCategory} options={NOTE_CATEGORIES.filter(([v]) => v !== 'general').map(([value, label]) => ({ value, label }))} />
          </div>
          {category === 'behavioural' && (
            <div className="space-y-2"><Label>Behaviour type</Label><MobileSelect value={subtype} onValueChange={setSubtype} options={BEHAVIOURAL_SUBTYPES.map(([value, label]) => ({ value, label }))} /></div>
          )}
          {category === 'locked_concern' && <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />Locked notes of concern are private. Only you can see them.</div>}
          <div className="flex items-start gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span>Your answers go to an AI service outside Australia to draft the note. Use the client's first name only. Do not type surnames, addresses, phone numbers, Medicare or NDIS numbers. The app removes these if you do. You are responsible for checking the note before it is saved (Policy 54).</span>
          </div>
          <Button onClick={start} disabled={loading}><Sparkles className="mr-1 h-4 w-4" />Start</Button>
        </div>
      )}

      {clientId && phase === 'collect' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">{categoryLabel(category)}</Badge>
            {category === 'behavioural' && <Badge variant="outline">{subtype === 'positive' ? 'Positive' : 'Negative'}</Badge>}
            <Button variant="ghost" size="sm" className="ml-auto h-7 px-2 text-xs" onClick={restart} disabled={loading}><RotateCcw className="mr-1 h-3 w-3" />Restart</Button>
          </div>
          <div ref={scrollRef} className="max-h-[40dvh] space-y-2 overflow-y-auto rounded-lg border bg-muted/30 p-3">
            {messages.length === 0 && !loading && <p className="text-sm text-muted-foreground">Thinking of the first question…</p>}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-card border'}`}>
                  {m.role === 'assistant' && m.topic && <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{m.topic}</p>}
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                </div>
              </div>
            ))}
            {loading && <div className="flex justify-start"><div className="rounded-xl border bg-card px-3 py-2"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div></div>}
          </div>
          <Textarea value={input} onChange={e => setInput(e.target.value)} placeholder="Type your answer…" rows={2} disabled={loading} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} className="min-h-[44px]" />
          <div className="flex items-center justify-between gap-2">
            <Button onClick={send} disabled={loading || !input.trim()}><Send className="mr-1 h-4 w-4" />Send</Button>
            <Button variant="outline" onClick={() => compile(messages)} disabled={loading || messages.filter(m => m.role === 'user').length === 0}><FileText className="mr-1 h-4 w-4" />Generate note</Button>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      )}

      {clientId && phase === 'review' && (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5"><Badge variant="secondary">{categoryLabel(category)}</Badge>{category === 'behavioural' && <Badge variant="outline">{subtype === 'positive' ? 'Positive' : 'Negative'}</Badge>}</div>
          <p className="text-sm font-medium">Draft note — review and edit before saving</p>
          <Label htmlFor="ai-note-draft">{category === 'locked_concern' ? 'Note' : 'Client note'}</Label>
          <Textarea id="ai-note-draft" value={draft} onChange={e => setDraft(e.target.value)} rows={category === 'locked_concern' ? 8 : 4} maxLength={20000} />
          {category !== 'locked_concern' && <>
            <Label htmlFor="ai-note-evidence">Evidence of support</Label>
            <Textarea id="ai-note-evidence" value={evidence} onChange={e => setEvidence(e.target.value)} rows={4} maxLength={10000} />
            <Label htmlFor="ai-note-worker">Support worker note <span className="font-normal text-muted-foreground">(only you and managers see this)</span></Label>
            <Textarea id="ai-note-worker" value={workerNote} onChange={e => setWorkerNote(e.target.value)} rows={2} maxLength={10000} placeholder="Nothing to add" />
          </>}
          {updates.length > 0 && (
            <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Shift checklist from your answers (saved with the note)</p>
              {updates.map((u, i) => <p key={i} className={u.done ? '' : 'text-muted-foreground'}>{u.done ? '✓' : '✗'} {u.item}{!u.done && u.reason ? ` (${u.reason})` : ''}</p>)}
            </div>
          )}
          <label className="flex items-start gap-2 rounded-lg border px-3 py-2 text-sm">
            <Checkbox className="mt-0.5" checked={checked} onCheckedChange={(v) => setChecked(!!v)} />
            <span>I have read this draft. It is accurate, it only says what happened, and I have fixed anything the AI got wrong.</span>
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" onClick={restart} disabled={saving}><RotateCcw className="mr-1 h-4 w-4" />Start over</Button>
            <Button onClick={save} disabled={saving || !draft.trim() || !checked}>{saving ? 'Saving…' : 'Save as draft'}</Button>
          </div>
        </div>
      )}

      <DialogFooter><Button variant="ghost" onClick={close} disabled={loading || saving}>Close</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}