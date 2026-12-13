-- Help requests. A support worker taps Help in the app; their managers (admins)
-- are emailed straight away and see a live alert in the app until someone
-- acknowledges and resolves it. Created through the `helpRequests` server
-- function. Workers read their own requests, admins read all in their
-- organisation. Requests are kept as a record (no delete).

create table if not exists public.help_requests (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  worker_id text not null,
  worker_name text default '',
  worker_phone text default '',
  shift_id text default '',
  client_id text default '',
  client_name text default '',
  reason text not null default 'other',
  message text default '',
  latitude double precision,
  longitude double precision,
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  acknowledged_by text default '',
  acknowledged_at timestamptz,
  resolved_by text default '',
  resolved_at timestamptz,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text default auth.uid()::text,
  organisation_id uuid not null default private.my_organisation_id() references public.organisations(id) on delete restrict
);

-- The help checklist: everything the worker ticked, and whether 000 has been called.
alter table public.help_requests add column if not exists reasons text[] not null default '{}';
alter table public.help_requests add column if not exists called_000 boolean not null default false;

create index if not exists help_requests_org_idx on public.help_requests (organisation_id);
create index if not exists help_requests_worker_idx on public.help_requests (worker_id);
create index if not exists help_requests_status_idx on public.help_requests (status);

drop trigger if exists set_updated_date on public.help_requests;
create trigger set_updated_date before update on public.help_requests for each row execute function public.set_updated_date();

alter table public.help_requests enable row level security;

drop policy if exists "same organisation" on public.help_requests;
create policy "same organisation" on public.help_requests as restrictive for all to authenticated
  using (organisation_id = private.my_organisation_id())
  with check (organisation_id = private.my_organisation_id());
drop policy if exists "read" on public.help_requests;
create policy "read" on public.help_requests for select to authenticated
  using (private.is_admin() or worker_id = auth.uid()::text);
drop policy if exists "create" on public.help_requests;
create policy "create" on public.help_requests for insert to authenticated with check (private.is_admin());
drop policy if exists "update" on public.help_requests;
create policy "update" on public.help_requests for update to authenticated using (private.is_admin()) with check (private.is_admin());

revoke truncate, references, trigger on public.help_requests from anon, authenticated;
grant select, insert, update on public.help_requests to authenticated;
grant select, insert, update, delete on public.help_requests to service_role;

-- Live alerts for managers when a worker asks for help.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'help_requests') then
    alter publication supabase_realtime add table public.help_requests;
  end if;
end $$;

notify pgrst, 'reload schema';
