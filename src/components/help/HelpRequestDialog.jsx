import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, MapPin, Phone, Siren } from 'lucide-react';
import { api } from '@/api/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { HELP_REASONS } from '@/lib/helpReasons';

const telHref = (phone) => `tel:${String(phone).replace(/[^\d+]/g, '')}`;

// Ask for help: emails every manager straight away and shows an alert in the
// admin app. Calling 000 or a manager uses the phone's own dialler.
export default function HelpRequestDialog({ open, onOpenChange, shift, clientName }) {
  const [reason, setReason] = useState('need_backup');
  const [message, setMessage] = useState('');
  const [location, setLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setReason('need_backup'); setMessage(''); setSent(null); setError(''); setLocation(null);
    api.functions.invoke('helpRequests', { action: 'contacts' }).then(({ data }) => setContacts(data?.contacts || [])).catch(() => {});
    if (navigator.geolocation) {
      setLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => { setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }); setLocating(false); },
        () => setLocating(false),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
      );
    }
  }, [open]);

  const send = async () => {
    setSending(true); setError('');
    try {
      const { data } = await api.functions.invoke('helpRequests', { action: 'create', reason, message, shift_id: shift?.id || '', ...(location || {}) });
      setSent(data);
      if (data?.contacts?.length) setContacts(data.contacts);
    } catch (err) {
      setError(err.response?.data?.error || 'Your help request did not send. Call your manager or 000 now.');
    } finally { setSending(false); }
  };

  const callButtons = (
    <div className="space-y-2">
      <Button asChild variant="destructive" className="w-full h-12 text-base"><a href="tel:000"><Phone className="w-5 h-5" /> Call 000 (emergency)</a></Button>
      {contacts.map((c) => (
        <Button key={c.phone} asChild variant="outline" className="w-full h-12 justify-start"><a href={telHref(c.phone)}><Phone className="w-5 h-5 text-primary" /> Call {c.name}<span className="ml-auto text-xs text-muted-foreground">{c.phone}</span></a></Button>
      ))}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive"><Siren className="w-5 h-5" /> Get help</DialogTitle>
          <DialogDescription>{clientName ? `On shift with ${clientName}. ` : ''}If anyone is in danger, call 000 first.</DialogDescription>
        </DialogHeader>

        {sent ? (
          <div className="space-y-4">
            <div role="status" className="rounded-xl bg-teal-50 border border-teal-200 p-4 text-teal-900">
              <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="w-5 h-5" /> Help request sent</p>
              <p className="text-sm mt-1">{sent.emailed ? `Your ${sent.emailed === 1 ? 'manager has' : `${sent.emailed} managers have`} been alerted.` : 'It has been recorded.'} Stay safe and call if you need someone now.</p>
            </div>
            {callButtons}
            <Button variant="ghost" className="w-full" onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="What do you need help with?">
              {HELP_REASONS.map((r) => (
                <button key={r.id} type="button" role="radio" aria-checked={reason === r.id} onClick={() => setReason(r.id)}
                  className={cn('rounded-lg border px-3 py-2 text-sm font-medium text-left', reason === r.id ? 'border-destructive bg-destructive/10 text-destructive' : 'hover:bg-muted')}>
                  {r.label}
                </button>
              ))}
            </div>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={2} placeholder="Anything else? (optional)" />
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="w-3.5 h-3.5" />{locating ? 'Finding your location…' : location ? 'Your location will be sent with the request.' : 'Location not available. Your shift address will be sent.'}</p>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button variant="destructive" className="w-full h-14 text-lg" disabled={sending} onClick={send}>
              {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Siren className="w-5 h-5" />} Send help request
            </Button>
            {callButtons}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
