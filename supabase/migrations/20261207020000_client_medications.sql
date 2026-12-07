-- A client's medication list (name, dose, how and when it is given, etc.).
alter table public.clients add column if not exists medications jsonb not null default '[]'::jsonb;
