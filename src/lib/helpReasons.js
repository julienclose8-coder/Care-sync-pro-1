// The help checklist. Keep in step with HELP_REASONS in
// supabase/functions/api/handlers/helpRequests.ts.
export const HELP_REASONS = [
  { id: 'need_help', label: 'Help' },
  { id: 'worker_unsafe', label: 'I feel or am unsafe' },
  { id: 'client_unwell', label: 'Client unwell' },
  { id: 'behaviour', label: 'Behaviours of concern' },
  { id: 'code_yellow', label: 'Code Yellow' },
  { id: 'code_orange', label: 'Code Orange' },
];
// Raised by the server (timed shift alerts) or by older versions of the app.
const OTHER_REASONS = [
  { id: 'not_clocked_off', label: 'Not clocked off after shift' },
  { id: 'need_backup', label: 'Need backup' },
  { id: 'worker_injured', label: 'Worker hurt or unwell' },
  { id: 'other', label: 'Other' },
];
export const helpReasonLabel = (id) => [...HELP_REASONS, ...OTHER_REASONS].find((r) => r.id === id)?.label || 'Other';
// Everything ticked on a help request, for managers.
export const helpRequestSummary = (h) => {
  const list = (h.reasons?.length ? h.reasons : [h.reason]).map(helpReasonLabel).join(', ');
  return `${h.called_000 ? '000 has been called · ' : ''}${list}`;
};
