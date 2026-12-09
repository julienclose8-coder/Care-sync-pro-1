-- Support activities: each client's supports (e.g. "Going to work", "Cleaning",
-- "Walking the dog"), each with its own checklist. They show as bubbles on a
-- shift. Workers tick the checklist during the shift, and the ticked list is
-- kept per shift as evidence of the support delivered.

create table if not exists public.client_support_activities (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  client_id text not null,
  name text not null,
  support_type text default '',
  icon text default '',
  description text default '',
  what_to_wear text default '',
  checklist jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text default auth.uid()::text,
  organisation_id uuid not null default private.my_organisation_id() references public.organisations(id) on delete restrict
);

create table if not exists public.shift_activity_checklists (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  shift_id text not null,
  client_id text not null,
  activity_id text not null,
  activity_name text not null default '',
  support_type text default '',
  items jsonb not null default '[]'::jsonb,
  done_count integer not null default 0,
  total_count integer not null default 0,
  notes text default '',
  completed_by_name text default '',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text default auth.uid()::text,
  organisation_id uuid not null default private.my_organisation_id() references public.organisations(id) on delete restrict,
  unique (shift_id, activity_id)
);

-- Recommended uniform / what to wear or bring (e.g. swimmers for the pool).
alter table public.client_support_activities add column if not exists what_to_wear text default '';

-- Which activities a shift covers. Empty means all of the client's activities.
alter table public.shifts add column if not exists activity_ids text[];

do $$
declare t text;
begin
  foreach t in array array['client_support_activities', 'shift_activity_checklists'] loop
    execute format('create index if not exists %I on public.%I (client_id)', t || '_client_idx', t);
    execute format('create index if not exists %I on public.%I (organisation_id)', t || '_org_idx', t);
    execute format('drop trigger if exists set_updated_date on public.%I', t);
    execute format('create trigger set_updated_date before update on public.%I for each row execute function public.set_updated_date()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "same organisation" on public.%I', t);
    execute format(
      'create policy "same organisation" on public.%I as restrictive for all to authenticated '
      'using (organisation_id = private.my_organisation_id()) '
      'with check (organisation_id = private.my_organisation_id())', t);
    execute format('drop policy if exists "read" on public.%I', t);
    execute format(
      'create policy "read" on public.%I for select to authenticated '
      'using (private.is_admin() or client_id in (select private.my_assigned_client_ids()))', t);
    execute format('drop policy if exists "delete" on public.%I', t);
    execute format('create policy "delete" on public.%I for delete to authenticated using (private.is_admin())', t);
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;

create index if not exists shift_activity_checklists_shift_idx on public.shift_activity_checklists (shift_id);

-- Only admins set up a client's activities and checklists.
drop policy if exists "create" on public.client_support_activities;
create policy "create" on public.client_support_activities for insert to authenticated with check (private.is_admin());
drop policy if exists "update" on public.client_support_activities;
create policy "update" on public.client_support_activities for update to authenticated using (private.is_admin()) with check (private.is_admin());

-- The worker rostered on the shift (or an admin) records the ticked checklist.
drop policy if exists "create" on public.shift_activity_checklists;
create policy "create" on public.shift_activity_checklists for insert to authenticated with check (
  private.is_admin() or shift_id in (select id from public.shifts where worker_id = auth.uid()::text)
);
drop policy if exists "update" on public.shift_activity_checklists;
create policy "update" on public.shift_activity_checklists for update to authenticated
  using (private.is_admin() or shift_id in (select id from public.shifts where worker_id = auth.uid()::text))
  with check (private.is_admin() or shift_id in (select id from public.shifts where worker_id = auth.uid()::text));

notify pgrst, 'reload schema';
