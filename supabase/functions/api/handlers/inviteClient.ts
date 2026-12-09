// Emails a client (or the person who manages their supports) an invite to the
// Client portal. A new email gets a Supabase invite to set a password; an email
// that already has a login gets a password-reset link instead. The new login is
// linked to the client by email (see handle_new_user in the organisations migration).
import { authAdmin, authService, createAppClient } from '../../_shared/server.ts';

const ORIGIN = (Deno.env.get('PUBLIC_APP_URL') || 'https://caresyncpro1.com').replace(/\/$/, '');

async function handler(req: Request) {
  const app = createAppClient(req);
  const user = await app.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
  if (!user) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  if (user.role !== 'admin') return Response.json({ error: 'Only admins can invite clients.' }, { status: 403 });

  const { client_id } = await req.json().catch(() => ({}));
  if (typeof client_id !== 'string' || !client_id) return Response.json({ error: 'A client is required.' }, { status: 400 });
  // Read through the admin's own access, so only clients in their organisation can be invited.
  const client = await app.entities.Client.get(client_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
  if (!client) return Response.json({ error: 'Client not found.' }, { status: 404 });
  const email = String(client.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: 'Add an email address to the client’s profile first.' }, { status: 400 });
  }

  const redirectTo = `${ORIGIN}/reset-password`;
  const { error } = await authAdmin().inviteUserByEmail(email, { redirectTo, data: { full_name: client.full_name || '' } });
  if (!error) return Response.json({ sent: true, kind: 'invite', email });

  // Already has a login: send a password link instead so they can get in.
  if (/already|registered|exists/i.test(error.message || '')) {
    const reset = await authService().resetPasswordForEmail(email, { redirectTo });
    if (reset.error) return Response.json({ error: 'Unable to send the email. Please try again later.' }, { status: 502 });
    return Response.json({ sent: true, kind: 'reset', email });
  }
  if (/rate limit/i.test(error.message || '')) return Response.json({ error: 'Too many emails sent in the last hour. Please try again later.' }, { status: 429 });
  console.error('inviteClient', error.message);
  return Response.json({ error: 'Unable to send the invite. Please try again later.' }, { status: 502 });
}

export default handler;
