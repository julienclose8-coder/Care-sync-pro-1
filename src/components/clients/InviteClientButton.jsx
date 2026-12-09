import React, { useState } from 'react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/use-toast';
import { Send } from 'lucide-react';

// Emails the client an invite to the Client portal (or a password link if
// they already have a login). Uses the email on the client's profile.
export default function InviteClientButton({ client }) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const email = (client.email || '').trim();

  const send = async () => {
    setSending(true);
    try {
      const { data } = await api.functions.invoke('inviteClient', { client_id: client.id });
      toast({ title: data?.kind === 'reset' ? 'Sign-in link sent' : 'Invite sent', description: data?.kind === 'reset'
        ? `${email} already has a login, so we sent them a link to set a new password.`
        : `${email} will get an email to set a password and open their portal.` });
      setOpen(false);
    } catch (err) {
      toast({ title: 'Invite not sent', description: err?.response?.data?.error || err.message || 'Please try again.', variant: 'destructive' });
    } finally { setSending(false); }
  };

  return (
    <>
      <Button variant="outline" onClick={() => (email ? setOpen(true) : toast({ title: 'No email address', description: 'Add the client’s email with Edit profile first, then send the invite.' }))}>
        <Send className="w-4 h-4 mr-1.5" /> Invite to portal
      </Button>
      <AlertDialog open={open} onOpenChange={(o) => !sending && setOpen(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send {client.full_name} a portal invite?</AlertDialogTitle>
            <AlertDialogDescription>
              We&apos;ll email <span className="font-medium text-foreground">{email}</span> a link to set a password. Once they sign in they&apos;ll see their supports, visits and charges, and can send requests. If this is a family member or nominee&apos;s email, they&apos;ll see the same.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={sending} onClick={(e) => { e.preventDefault(); send(); }}>{sending ? 'Sending…' : 'Send invite'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
