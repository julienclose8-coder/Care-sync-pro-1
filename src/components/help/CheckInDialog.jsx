import React, { useState } from 'react';
import { CheckCircle2, Clock, LogOut, Siren } from 'lucide-react';
import { api } from '@/api/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { formatTime } from '@/lib/format';

// "Are you OK?" after a shift has run over and the worker hasn't clocked off.
// The answer goes to managers with the overdue alert.
export default function CheckInDialog({ shift, clientName, open, onOpenChange, onClockOff, onHelp }) {
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!shift) return null;

  const answer = async (value) => {
    setBusy(true); setError('');
    try {
      const { data } = await api.functions.invoke('shiftAlerts', { action: 'check_in', shift_id: shift.id, answer: value });
      if (value === 'need_help') { onOpenChange(false); onHelp(); return; }
      if (value === 'finishing' || value === 'forgot') { await onClockOff(shift); onOpenChange(false); return; }
      setDone(data?.answer || 'Thanks, your manager can see your check-in.');
    } catch (err) { setError(err.response?.data?.error || 'Could not send your check-in. Please call your manager.'); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setDone(''); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Check in: are you OK?</DialogTitle>
          <DialogDescription>Your shift with {clientName || 'your client'} finished at {formatTime(shift.end_time)} and you're still clocked on.</DialogDescription>
        </DialogHeader>
        {done ? (
          <div className="space-y-3">
            <p role="status" className="flex items-center gap-2 rounded-lg bg-teal-50 p-3 text-teal-900"><CheckCircle2 className="w-5 h-5" /> Checked in. Your manager can see this. Remember to clock off when you finish.</p>
            <Button className="w-full" onClick={() => onOpenChange(false)}>OK</Button>
          </div>
        ) : (
          <div className="space-y-2">
            <Button className="w-full h-12 justify-start bg-slate-900 hover:bg-slate-800" disabled={busy} onClick={() => answer('finishing')}><LogOut className="w-5 h-5" /> I'm OK, clock me off now</Button>
            <Button variant="outline" className="w-full h-12 justify-start" disabled={busy} onClick={() => answer('running_late')}><Clock className="w-5 h-5" /> I'm OK, still working (running late)</Button>
            <Button variant="outline" className="w-full h-12 justify-start" disabled={busy} onClick={() => answer('forgot')}><LogOut className="w-5 h-5" /> I already left, clock me off</Button>
            <Button variant="destructive" className="w-full h-12 justify-start" disabled={busy} onClick={() => answer('need_help')}><Siren className="w-5 h-5" /> I need help</Button>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
