-- Privacy and AI safeguards (Policy 54, Privacy Act APP 1.7-1.9 and APP 8):
--   clients.ai_opt_out     the participant or their nominee asked that AI is not used
--                          with their information; the AI note assistant and roster
--                          insights leave them out.
--   care_notes.ai_assisted the note was drafted with the AI note assistant and
--                          checked by its author before saving.
alter table public.clients add column if not exists ai_opt_out boolean not null default false;
alter table public.care_notes add column if not exists ai_assisted boolean not null default false;
notify pgrst, 'reload schema';
