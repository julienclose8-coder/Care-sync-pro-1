import { createAppClient } from '../../_shared/server.ts';
import { redactForAI } from '../../_shared/redact.ts';

async function handler(req: Request) {
  try {
    const app = createAppClient(req);
    const user = await app.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const [clients, shifts, workers] = await Promise.all([
      app.entities.Client.list().catch(() => []),
      app.entities.Shift.list().catch(() => []),
      app.entities.User.list().catch(() => []),
    ]);

    // Privacy: only first names leave Australia for the AI provider; no emails, surnames or contact details.
    const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'Unknown';
    const clientNames = Object.fromEntries(clients.map((c) => [c.id, c.ai_opt_out === true ? 'A participant (AI opt-out)' : firstName(c.full_name)]));
    const workerNames = Object.fromEntries(workers.map((w) => [w.id, firstName(w.full_name)]));

    const roster = shifts.slice(0, 200).map((s) => ({
      client: clientNames[s.client_id] || 'Unknown',
      worker: workerNames[s.worker_id] || (s.worker_name ? firstName(s.worker_name) : 'Unassigned'),
      date: s.date,
      start: s.start_time,
      end: s.end_time,
      service: s.service_type,
      status: s.status,
      clocked: !!(s.clock_in && s.clock_out),
    }));

    // Leave out participants who asked that AI is not used with their information.
    const needs = clients.filter((c) => c.ai_opt_out !== true).slice(0, 80).map((c) => ({
      name: firstName(c.full_name),
      support_needs: redactForAI(c.support_needs, [c.full_name]),
      preferences: redactForAI(c.preferences, [c.full_name]),
      funding: c.funding_type,
      status: c.status,
    }));

    const prompt = `You are an experienced support coordinator for a disability and community support service in Australia.
Analyse the roster and client data below. Identify:
1. Recurring support patterns per client (usual days, times, service types) that the roster shows or should show.
2. Gaps or risks: clients with no upcoming shifts, workers overloaded on a day, missing patterns vs the client's stated support needs and preferences.
3. Practical rostering suggestions for the coming week, in plain language a coordinator can act on.

DATA:
${JSON.stringify({ shifts: roster, clients: needs })}

Return concise, specific insights. Reference clients and workers by name. Do not invent data that is not present.`;

    const res = await app.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          insights: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                detail: { type: 'string' },
              },
              required: ['title', 'detail'],
            },
          },
        },
        required: ['insights'],
      },
    });

    return Response.json({ insights: (res.insights || []).slice(0, 6) });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

export default handler;
