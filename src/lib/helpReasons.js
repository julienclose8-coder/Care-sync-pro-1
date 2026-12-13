// Keep in step with HELP_REASONS in supabase/functions/api/handlers/helpRequests.ts.
export const HELP_REASONS = [
  { id: 'need_backup', label: 'Need backup' },
  { id: 'client_unwell', label: 'Client unwell or hurt' },
  { id: 'behaviour', label: 'Behaviour escalating' },
  { id: 'worker_unsafe', label: 'I feel unsafe' },
  { id: 'worker_injured', label: "I'm hurt or unwell" },
  { id: 'other', label: 'Other' },
];
export const helpReasonLabel = (id) => HELP_REASONS.find((r) => r.id === id)?.label || 'Other';
