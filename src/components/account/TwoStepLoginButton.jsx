import React, { useState } from 'react';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import CodeInput from '@/components/account/CodeInput';

// Turn two-step login (authenticator app) on or off for the signed-in account.
// Steps: 'loading' -> 'on' | 'off' -> 'setup' (QR code + first code) -> 'on'.
export default function TwoStepLoginButton({ className, compact = false }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState('loading');
  const [factors, setFactors] = useState([]);
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setStep('loading'); setError(''); setCode(''); setSetup(null);
    try {
      const list = await api.auth.mfa.factors();
      setFactors(list);
      setStep(list.length ? 'on' : 'off');
    } catch (err) { setError(err.message); setStep('off'); }
  };

  const openDialog = () => { setOpen(true); load(); };

  const run = async (fn) => {
    setBusy(true); setError('');
    try { await fn(); } catch (err) { setError(err.message || 'Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  };

  const startSetup = () => run(async () => {
    setSetup(await api.auth.mfa.enroll());
    setCode('');
    setStep('setup');
  });

  const finishSetup = (value = code) => {
    if (!setup || value.length < 6 || busy) return;
    return run(async () => {
      try { await api.auth.mfa.verify(setup.factorId, value); }
      catch (err) { setCode(''); throw err; }
      await load();
    });
  };

  const turnOff = () => run(async () => {
    for (const f of factors) await api.auth.mfa.unenroll(f.id);
    await load();
  });

  return <>
    <Button type="button" variant="ghost" className={className} onClick={openDialog} aria-label="Two-step login" title="Two-step login">
      <ShieldCheck className="w-4 h-4 mr-2" aria-hidden="true" />{!compact && 'Two-step login'}
    </Button>
    <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Two-step login</DialogTitle>
          <DialogDescription>
            Protect your account with a code from an authenticator app (such as Google Authenticator, Microsoft Authenticator or 1Password) as well as your password.
          </DialogDescription>
        </DialogHeader>

        {step === 'loading' && <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}

        {step === 'on' && (
          <p className="rounded-lg bg-primary/10 p-3 text-sm"><strong>Two-step login is on.</strong> You will be asked for a code from your authenticator app each time you sign in.</p>
        )}

        {step === 'off' && (
          <p className="text-sm text-muted-foreground">Two-step login is off. Turning it on is strongly recommended, because this app holds client health information.</p>
        )}

        {step === 'setup' && setup && (
          <div className="space-y-4">
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Open your authenticator app and add a new account.</li>
              <li>Scan this QR code, or type in the key below.</li>
              <li>Enter the 6-digit code the app shows.</li>
            </ol>
            <div className="flex justify-center"><img src={setup.qrCode} alt="QR code for your authenticator app" className="h-44 w-44 rounded-lg border bg-white p-2" /></div>
            <p className="break-all text-center font-mono text-xs text-muted-foreground select-all">{setup.secret}</p>
            <form className="flex justify-center" onSubmit={(e) => { e.preventDefault(); finishSetup(); }}>
              <CodeInput value={code} onChange={setCode} onComplete={finishSetup} disabled={busy} />
            </form>
          </div>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        <DialogFooter className="gap-2">
          {step === 'off' && <Button type="button" onClick={startSetup} disabled={busy}>{busy ? 'Starting…' : 'Turn on'}</Button>}
          {step === 'setup' && <Button type="button" onClick={() => finishSetup()} disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Confirm code'}</Button>}
          {step === 'on' && <Button type="button" variant="outline" className="text-destructive" onClick={turnOff} disabled={busy}>{busy ? 'Turning off…' : 'Turn off'}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
