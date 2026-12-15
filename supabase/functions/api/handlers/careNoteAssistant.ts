import { createAppClient } from '../../_shared/server.ts';
import { firstNameOnly, redactForAI } from '../../_shared/redact.ts';

const CATEGORIES = ['general', 'support', 'progress', 'medication', 'observation', 'behavioural', 'moods', 'locked_concern'];

const CATEGORY_GUIDE = {
  general: 'General note — record any general care information.',
  support: 'Support note — record the personal care and supports provided during the shift. Ask about which allocated supports were delivered (for example personal care, domestic assistance, community access), how the client responded, any difficulties, and the outcome. The client\'s support needs and any vulnerabilities are in their file.',
  progress: 'Progress note — record progress toward the client\'s goals and overall development. Ask about what progress was observed, which goals were worked on, new achievements, and any setbacks.',
  medication: 'Medication note — record medication given or observed. The client\'s medication administration guidelines are in their file. First ask whether this is a planned medication (per the guidelines), an unplanned/PRN medication such as a painkiller, or medication observed being taken. Then ask which medication, the dose, the time, the route, whether it was administered or observed, the client\'s response, and any refusal or side effects. Reference the client\'s prescribed medications from their file where relevant.',
  observation: 'Observation note — record objective observations. Ask about what was observed (physical, emotional, behavioural or environmental), the time and context, and why it is notable.',
  behavioural: 'Behavioural note — record the behaviour. Ask about the behaviour itself, what happened before it (the antecedent), the context, how staff responded, and the outcome.',
  moods: 'Mood note — record the client\'s mood and affect. Ask about the client\'s overall mood, energy level, affect, any triggers or changes during the shift, and how it compared to their usual baseline.',
  locked_concern: 'Locked note of concern — record a private concern. This note is private to the author. Ask about the nature of the concern, who was involved, when it occurred, any immediate action taken, who it was reported to, and any follow-up needed.',
};

const KIND_LABELS = { mobility: 'Mobility', transfer: 'Transfers', communication: 'Communication', personal_care: 'Personal care', ppe: 'PPE', other: 'Other' };
const OWNER_LABELS = { participant: "participant's own", provider: "provider's", worker: 'worker brings it' };
const WALKTHROUGH = ['support', 'progress', 'general'];

// The client's equipment and PPE, and the shift's support activities with the
// checklist ticks already saved. Missing tables (database not updated) give empty lists.
async function loadShiftExtras(service, client, shift) {
  const [equipment, activities, records] = await Promise.all([
    service.ClientEquipment.filter({ client_id: client.id, active: true }).catch(() => []),
    shift ? service.ClientSupportActivity.filter({ client_id: client.id, active: true }, 'sort_order').catch(() => []) : [],
    shift ? service.ShiftActivityChecklist.filter({ shift_id: shift.id }).catch(() => []) : [],
  ]);
  const picked = Array.isArray(shift?.activity_ids) ? shift.activity_ids : [];
  const onShift = picked.length ? activities.filter((a) => picked.includes(a.id)) : activities;
  const checklists = onShift.map((a) => {
    const record = records.find((r) => r.activity_id === a.id);
    const saved = Array.isArray(record?.items) ? record.items : [];
    const items = (Array.isArray(a.checklist) ? a.checklist : []).map((label) => String(label || '').trim()).filter(Boolean).map((label) => {
      const found = saved.find((i) => i.label === label);
      return { label, done: !!found?.done, reason: found?.reason || '' };
    });
    return { id: a.id, name: a.name, support_type: a.support_type || '', description: a.description || '', items };
  });
  return { equipment, checklists };
}

function extrasContext({ equipment, checklists }) {
  const lines = [];
  if (equipment.length) {
    lines.push('Equipment and PPE for this client:');
    for (const e of equipment) lines.push(`- ${e.name} (${KIND_LABELS[e.kind] || 'Other'}, ${OWNER_LABELS[e.owner] || "participant's own"})${e.instructions ? `: ${e.instructions}` : ''}`);
  }
  if (checklists.length) {
    lines.push('Support activities on this shift, with their checklists ([x] = already ticked by the worker, [ ] = not answered yet):');
    for (const a of checklists) {
      lines.push(`* ${a.name}${a.support_type ? ` (NDIS: ${a.support_type})` : ''}${a.description ? ` — ${a.description}` : ''}`);
      for (const i of a.items) lines.push(`  ${i.done ? '[x]' : '[ ]'} ${i.label}${!i.done && i.reason ? ` (not done: ${i.reason})` : ''}`);
    }
  }
  return lines.join('\n');
}

function walkthroughGuide(extras) {
  const hasEquipment = extras.equipment.length > 0;
  const hasChecklists = extras.checklists.some((a) => a.items.length);
  return `\n\nShift walk-through. Ask in this order, one question at a time:
1. Prerequisites. Ask what PPE they used${hasEquipment && extras.equipment.some((e) => e.kind === 'ppe') ? ' (name the PPE listed for this client)' : ' (for example gloves, mask or apron), or confirm none was needed'}.${hasEquipment ? ' Then ask about the client\'s equipment that applies to this shift, using its name. For mobility or transfer equipment ask whether it was used and how, for example "Did you push them in their wheelchair? Which chair did you use?". For a communication device ask whether it was used to communicate. If the client\'s profile says they cannot walk or need mobility support and no equipment is listed, ask how they got around and what equipment was used.' : ' If the client\'s profile says they cannot walk or need mobility support, ask how they got around and which equipment was used (for example which wheelchair, and whether it was the participant\'s own or ours).'}
${hasChecklists ? `2. Then go through each support activity's checklist. For each item marked [ ], ask a short yes/no question such as "Did you ...?" naming the activity. If the answer is no, partly or unclear, ask them to explain what happened before moving on. Do not ask about items already marked [x].` : '2. Ask which supports were delivered during the shift.'}
3. Ask how the client responded and whether there is anything else to report (incidents, concerns, mood).
4. Last, ask how the shift was for the worker themselves: anything that made it harder, such as heat, heavy pushing, old or broken equipment, or stress. They can say "nothing".
Only set "complete" to true once every [ ] item has an answer and the prerequisites are covered.`;
}

function buildContext(client, shift, category, subtype, names) {
  const lines = [];
  if (client) {
    // Privacy: only the client's first name is sent to the AI provider, and free text
    // from their file has contact details, ID numbers and surnames removed.
    const clean = (text) => redactForAI(text, names);
    lines.push(`Client: ${firstNameOnly(client.full_name)}`);
    if (client.disability_info) lines.push(`Disability/care context: ${clean(client.disability_info)}`);
    if (category === 'medication' && client.medication_info) lines.push(`Medication administration guidelines: ${clean(client.medication_info)}`);
    if (client.support_needs) lines.push(`Support needs: ${clean(client.support_needs)}`);
    if (client.plan_instructions) lines.push(`Support plan instructions: ${clean(client.plan_instructions)}`);
    if (client.preferences) lines.push(`Preferences: ${clean(client.preferences)}`);
  }
  if (shift) {
    lines.push(`Shift: ${shift.date || ''} ${shift.start_time || ''} to ${shift.end_time || ''}, ${shift.service_type || 'Support'}`);
  }
  if (category === 'behavioural' && subtype) lines.push(`Behaviour subtype: ${subtype}`);
  return lines.join('\n');
}

async function handler(req: Request) {
  try {
    const app = createAppClient(req);
    const user = await app.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Please sign in.' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const { action, category, behavioural_subtype, client_id, shift_id, messages } = body;

    if (!['ask', 'compile'].includes(action)) return Response.json({ error: 'Choose a valid assistant action.' }, { status: 400 });
    if (!CATEGORIES.includes(category)) return Response.json({ error: 'Choose a note category.' }, { status: 400 });
    if (category === 'behavioural' && behavioural_subtype && !['positive', 'negative'].includes(behavioural_subtype)) return Response.json({ error: 'Choose a valid behaviour subtype.' }, { status: 400 });
    if (typeof client_id !== 'string' || !client_id || client_id.length > 100) return Response.json({ error: 'Choose a client.' }, { status: 400 });

    // Access check — same gate as the care notes function.
    const admin = user.role === 'admin';
    const service = app.asServiceRole.entities;
    const client = await app.entities.Client.get(client_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!client) return Response.json({ error: 'Client not found.' }, { status: 404 });
    // The participant (or their nominee) can ask that AI is not used with their information.
    if (client.ai_opt_out === true) return Response.json({ error: 'This participant has asked that the AI assistant is not used for their notes. Please write the note yourself.' }, { status: 403 });
    if (!admin) {
      const [shifts, team] = await Promise.all([
        service.Shift.filter({ client_id, worker_id: user.id }, '-date', 1),
        service.SupportTeamMember.filter({ client_id, worker_id: user.id, status: 'approved' }, '-created_date', 1),
      ]);
      if (!shifts.length && !team.length) return Response.json({ error: 'Notes are available only for your assigned clients.' }, { status: 403 });
    }
    let shift = null;
    if (shift_id) {
      shift = await service.Shift.get(shift_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!shift || shift.client_id !== client_id || (!admin && shift.worker_id !== user.id)) return Response.json({ error: 'This support is not assigned to you for this client.' }, { status: 403 });
    }

    // Names to strip from anything sent to the AI: the client's and the worker's full names.
    const names = [client.full_name, user.full_name].filter(Boolean);
    const history = Array.isArray(messages)
      ? messages.filter((m) => m && typeof m.text === 'string' && ['assistant', 'user'].includes(m.role)).slice(-80).map((m) => ({ role: m.role, text: redactForAI(m.text.slice(0, 4000), names) }))
      : [];
    const extras = await loadShiftExtras(service, client, shift);
    const walkthrough = shift && WALKTHROUGH.includes(category);
    const contextBlock = [buildContext(client, shift, category, behavioural_subtype, names), redactForAI(extrasContext(extras), names)].filter(Boolean).join('\n');
    const guide = (CATEGORY_GUIDE[category] || CATEGORY_GUIDE.general) + (walkthrough ? walkthroughGuide(extras) : '');
    const role = user.role === 'admin' ? 'a manager' : 'a support worker';

    if (action === 'ask') {
      const transcript = history.length
        ? history.map((m) => `${m.role === 'assistant' ? 'Assistant' : 'Support worker'}: ${m.text}`).join('\n')
        : '(no answers yet)';
      const prompt = `You are a professional care notes assistant helping ${role} write a ${category.replace('_', ' ')} note for an Australian disability and community support service. You ask ONE clear question at a time to gather enough information to write the note. Never ask more than one question at once. Keep each question short, plain and specific to the worker's situation.\n\nNote category guidance:\n${guide}\n\nClient and shift context (from their file):\n${contextBlock}\n\nConversation so far:\n${transcript}\n\nDecide whether you already have enough information to write a complete, professional note. If yes, set "complete" to true and leave "question" empty. If not, set "complete" to false and provide the next single question in "question". Set "topic" to a short label for what the question is about (e.g. "Medication type", "Client response").`;
      const result = await app.asServiceRole.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: {
          type: 'object',
          properties: { question: { type: 'string' }, complete: { type: 'boolean' }, topic: { type: 'string' } },
          required: ['question', 'complete'],
        },
      });
      return Response.json({ question: result.question || '', complete: !!result.complete, topic: result.topic || '' });
    }

    // compile
    if (!history.length || history.filter((m) => m.role === 'user').length === 0) {
      return Response.json({ error: 'Answer at least one question before generating the note.' }, { status: 400 });
    }
    const transcript = history.map((m) => `${m.role === 'assistant' ? 'Assistant' : 'Support worker'}: ${m.text}`).join('\n');
    const subtypeClause = category === 'behavioural' && behavioural_subtype ? `Begin the note by noting this is a ${behavioural_subtype} behaviour. ` : '';
    const prompt = `You are a professional care notes assistant. Using the support worker's answers below, write a complete, professional ${category.replace('_', ' ')} note for an Australian disability and community support service. Write in the past tense, be factual and objective, use clear sentences, and include only what the worker reported. Do not speculate, do not give medical advice, and do not invent details that were not provided. ${subtypeClause}Keep it concise (usually 3 to 6 sentences, longer when several supports were delivered).\n\nNote category guidance:\n${guide}\n\nClient and shift context (from their file):\n${contextBlock}\n\nConversation:\n${transcript}\n\nWrite the finished note now.${walkthrough && extras.checklists.length ? ' Mention which support activities were delivered, what was not done and why, and the PPE and equipment used.\n\nAlso fill "checklist_updates": one entry for each checklist item marked [ ] that the worker answered in the conversation. Copy activity_id and item exactly from the list below. Set done to true only if the worker said it was done; otherwise set done to false and put their explanation in reason. Leave out items they did not answer.\n' + extras.checklists.map((a) => a.items.filter((i) => !i.done).map((i) => `activity_id=${a.id} | item=${i.label}`).join('\n')).filter(Boolean).join('\n') : ''} The note has three parts. Put each in its own field:
- "content" (Client note): what the client did and experienced, how they responded, and outcomes. Written about the client.
- "evidence_note" (Evidence of support): what the support worker did for the client, as evidence of the NDIS support delivered: the actions taken, skills taught or practised, prompts, equipment and PPE used, and supports not delivered with the reason.
- "worker_note" (Support worker note): only what the worker said about their own experience: strain, stress, heat, equipment problems or safety concerns for themselves. Leave it empty if they said nothing about this.`;
    const result = await app.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          content: { type: 'string' },
          evidence_note: { type: 'string' },
          worker_note: { type: 'string' },
          checklist_updates: { type: 'array', items: { type: 'object', properties: { activity_id: { type: 'string' }, item: { type: 'string' }, done: { type: 'boolean' }, reason: { type: 'string' } }, required: ['activity_id', 'item', 'done', 'reason'] } },
        },
        required: ['content', 'evidence_note', 'worker_note', 'checklist_updates'],
      },
    });
    // Keep only updates that match a real, unticked item on this shift.
    const open = new Set(extras.checklists.flatMap((a) => a.items.filter((i) => !i.done).map((i) => `${a.id}\u0000${i.label}`)));
    const updates = (Array.isArray(result.checklist_updates) ? result.checklist_updates : [])
      .filter((u) => u && open.has(`${u.activity_id}\u0000${u.item}`))
      .map((u) => ({ activity_id: u.activity_id, item: u.item, done: !!u.done, reason: u.done ? '' : String(u.reason || '').slice(0, 500) }));
    return Response.json({ content: result.content || '', evidence_note: result.evidence_note || '', worker_note: result.worker_note || '', checklist_updates: walkthrough ? updates : [] });
  } catch (error) {
    return Response.json({ error: error.message || 'Unable to generate the note. Please try again.' }, { status: 500 });
  }
}

export default handler;
