// Phone notifications (Web Push) for the website and home-screen app.
// The phone apps (Capacitor) would need native push instead, so they skip this.
import { api } from '@/api/client';
import { isNativeApp } from '@/lib/native';

export const pushSupported = () => !isNativeApp && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// iPhones only allow notifications once the site is added to the Home Screen.
export const needsHomeScreen = () => {
  if (typeof navigator === 'undefined') return false;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;
  return ios && !standalone;
};

export function registerServiceWorker() {
  if (!pushSupported()) return;
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

const toKey = (base64) => {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

// 'unsupported' | 'blocked' | 'on' | 'off'
export async function pushStatus() {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

// Must be called from a tap (browsers only ask for permission after one).
export async function enablePush() {
  if (!pushSupported()) throw new Error('This browser cannot show notifications.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notifications were not allowed. Turn them on for this site in your phone settings.');
  const { data } = await api.functions.invoke('shiftAlerts', { action: 'push_key' });
  if (!data?.public_key) throw new Error('Phone notifications are not switched on yet. Ask your manager to finish the setup.');
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(data.public_key) });
  await api.functions.invoke('shiftAlerts', { action: 'subscribe', subscription: sub.toJSON() });
  return 'on';
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api.functions.invoke('shiftAlerts', { action: 'unsubscribe', endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe();
  }
  return 'off';
}
