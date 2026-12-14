-- Three-part shift notes:
--   content        Client note: what the client did
--   evidence_note  Evidence of support: what the support worker did for the client
--   worker_note    Support worker note: how the shift was for the worker. Only the
--                  author and managers see it (the careNotes function hides it from
--                  other workers).
alter table public.care_notes add column if not exists evidence_note text not null default '';
alter table public.care_notes add column if not exists worker_note text not null default '';
notify pgrst, 'reload schema';
