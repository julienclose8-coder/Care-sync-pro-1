// Phone notifications (Web Push). Workers and managers turn them on in the app;
// their browser gives us a push subscription, kept in push_subscriptions. The
// VAPID key pair that signs our pushes is made on first use and kept in
// server_settings (both tables are only reachable by the server).
import webpush from 'npm:web-push@3.6.7';
import { serviceDb } from './server.ts';

export type PushMessage = { title: string; body: string; url?: string; tag?: string; requireInteraction?: boolean; actions?: { action: string; title: string }[] };

const missing = (error: any) => /(does not exist|Could not find|schema cache)/i.test(error?.message || '');

let keys: { publicKey: string; privateKey: string } | null = null;

export async function getSetting(key: string): Promise<string | null> {
  const { data, error } = await serviceDb().from('server_settings').select('value').eq('key', key).maybeSingle();
  if (error) { if (missing(error)) return null; throw error; }
  return data?.value ?? null;
}

// The VAPID keys, made the first time they are needed. Null until the SQL is run.
export async function vapidKeys() {
  if (keys) return keys;
  let publicKey = await getSetting('vapid_public_key');
  let privateKey = await getSetting('vapid_private_key');
  if (!publicKey || !privateKey) {
    const made = webpush.generateVAPIDKeys();
    const { error } = await serviceDb().from('server_settings').upsert([
      { key: 'vapid_public_key', value: made.publicKey },
      { key: 'vapid_private_key', value: made.privateKey },
    ], { onConflict: 'key', ignoreDuplicates: true });
    if (error) { if (missing(error)) return null; throw error; }
    // Another request may have made them first: read back what was kept.
    publicKey = await getSetting('vapid_public_key');
    privateKey = await getSetting('vapid_private_key');
  }
  if (!publicKey || !privateKey) return null;
  keys = { publicKey, privateKey };
  return keys;
}

// Sends one notification to every phone/browser these people turned alerts on for.
// Returns how many devices it reached. Never throws: alerts must not break callers.
export async function pushToUsers(userIds: string[], message: PushMessage) {
  try {
    const ids = [...new Set(userIds.filter(Boolean))];
    if (!ids.length) return 0;
    const vapid = await vapidKeys();
    if (!vapid) return 0;
    const db = serviceDb();
    const { data: subs, error } = await db.from('push_subscriptions').select('*').in('user_id', ids);
    if (error || !subs?.length) return 0;
    webpush.setVapidDetails(Deno.env.get('PUSH_CONTACT') || 'https://caresyncpro1.com', vapid.publicKey, vapid.privateKey);
    const payload = JSON.stringify(message);
    let sent = 0;
    await Promise.allSettled(subs.map(async (s: any) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 600, urgency: 'high' });
        sent += 1;
      } catch (err: any) {
        // The phone has turned notifications off or the subscription expired.
        if (err?.statusCode === 404 || err?.statusCode === 410) await db.from('push_subscriptions').delete().eq('id', s.id);
        else console.warn('push failed', err?.statusCode, err?.body || err?.message);
      }
    }));
    return sent;
  } catch (error) {
    console.warn('push skipped', (error as Error).message);
    return 0;
  }
}
