import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { disablePush, enablePush, needsHomeScreen, pushStatus } from '@/lib/push';

// Turn phone notifications on or off on this device. `compact` hides itself once
// notifications are on (for the home screen); the full card always shows.
export default function PushNotificationsCard({ compact = false, audience = 'worker' }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => { pushStatus().then(setStatus).catch(() => setStatus('unsupported')); }, []);

  const iphone = needsHomeScreen();
  if (status === null) return null;
  if (compact && (status === 'on' || (status === 'unsupported' && !iphone))) return null;

  const run = async (fn) => {
    setBusy(true); setMessage('');
    try { setStatus(await fn()); } catch (err) { setMessage(err.response?.data?.error || err.message); }
    finally { setBusy(false); }
  };
  const test = async () => {
    setBusy(true); setMessage('');
    try { const { data } = await api.functions.invoke('shiftAlerts', { action: 'test' }); setMessage(data?.sent ? 'Test sent. It should appear in a few seconds.' : 'No device got the test. Try turning notifications off and on again.'); }
    catch (err) { setMessage(err.response?.data?.error || 'Could not send a test.'); }
    finally { setBusy(false); }
  };
  const what = audience === 'manager' ? 'help requests and workers who have not clocked off' : 'shift reminders, finishing time and check-ins';

  return (
    <section className={`rounded-xl border p-4 space-y-2 ${status === 'on' ? 'bg-card' : 'border-amber-300 bg-amber-50'}`}>
      <p className="flex items-center gap-2 font-semibold">{status === 'on' ? <Bell className="w-5 h-5 text-teal-600" /> : <BellOff className="w-5 h-5 text-amber-600" />} Phone notifications {status === 'on' ? 'are on' : 'are off'}</p>
      {iphone && status !== 'on' ? (
        <p className="text-sm text-muted-foreground">On iPhone, first add this app to your Home Screen: tap Share, then Add to Home Screen. Open it from there and turn notifications on.</p>
      ) : status === 'blocked' ? (
        <p className="text-sm text-muted-foreground">Notifications are blocked for this site. Allow them in your phone or browser settings, then come back.</p>
      ) : status === 'unsupported' ? (
        <p className="text-sm text-muted-foreground">This browser can't show notifications. Use Chrome on Android, or the Home Screen app on iPhone.</p>
      ) : (
        <p className="text-sm text-muted-foreground">Get {what} on this phone.</p>
      )}
      {status === 'off' && !iphone && <Button className="w-full sm:w-auto" disabled={busy} onClick={() => run(enablePush)}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />} Turn on notifications</Button>}
      {status === 'on' && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={test}>Send a test</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(disablePush)}>Turn off</Button>
        </div>
      )}
      {message && <p role="status" className="text-sm">{message}</p>}
    </section>
  );
}
