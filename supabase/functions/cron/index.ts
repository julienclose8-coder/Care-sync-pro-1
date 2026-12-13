// Timed jobs, called every minute by pg_cron (see the shift_alerts SQL).
// Not behind sign-in (verify_jwt = false); instead the call must carry the
// x-cron-token kept in server_settings.
import { serve } from '../_shared/server.ts';
import { getSetting } from '../_shared/push.ts';
import { runShiftAlerts } from '../_shared/shiftAlerts.ts';

serve(async (req: Request) => {
  const token = await getSetting('cron_token');
  if (!token || req.headers.get('x-cron-token') !== token) return Response.json({ error: 'Not allowed.' }, { status: 401 });
  return Response.json(await runShiftAlerts());
});
