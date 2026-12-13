import React, { useEffect, useState } from 'react';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import AuthLayout from '@/components/AuthLayout';
import CodeInput from '@/components/account/CodeInput';

// Shown after the password step when the account has two-step login turned on.
export default function TwoStepChallenge({ onVerified }) {
  const [factors, setFactors] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.auth.mfa.factors().then(setFactors).catch((err) => { setFactors([]); setError(err.message); });
  }, []);

  const verify = async (value = code) => {
    if (!factors?.length || value.length < 6 || busy) return;
    setBusy(true); setError('');
    try {
      await api.auth.mfa.verify(factors[0].id, value);
      await onVerified?.();
    } catch (err) {
      setError(err.message || 'That code did not work.');
      setCode('');
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      icon={ShieldCheck}
      title="Two-step login"
      subtitle="Enter the 6-digit code from your authenticator app"
      footer={<button type="button" className="text-primary font-medium hover:underline" onClick={() => api.auth.logout()}>Sign out</button>}
    >
      {error && <div role="alert" className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
      <form onSubmit={(e) => { e.preventDefault(); verify(); }}>
        <div className="flex justify-center mb-6">
          <CodeInput value={code} onChange={setCode} onComplete={verify} disabled={busy || !factors} />
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={busy || !factors?.length || code.length < 6}>
          {busy ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Checking...</> : 'Continue'}
        </Button>
      </form>
      <p className="mt-4 text-xs text-muted-foreground text-center">
        Lost your phone? Contact CareSync Pro support to reset two-step login for your account.
      </p>
    </AuthLayout>
  );
}
