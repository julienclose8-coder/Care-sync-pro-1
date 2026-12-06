-- Client hazards (shown as bubbles, each with its own procedure) and WHS house
-- checks (a dated checklist, kept as history). Same rules as home_assessments:
-- admins manage; support workers assigned to the client can read. Assigned
-- workers can also submit a house check.

create table public.client_hazards (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  client_id text not null,
  category text not null,
  title text not null,
  details text default '',
  procedure jsonb not null default '[]'::jsonb,
  applies_to text not null default 'client' check (applies_to in ('client', 'home', 'worker')),
  risk_level text not null default 'medium' check (risk_level in ('low', 'medium', 'high')),
  active boolean not null default true,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text default auth.uid()::text,
  organisation_id uuid not null default private.my_organisation_id() references public.organisations(id) on delete restrict
);

create table public.home_safety_checks (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  client_id text not null,
  check_date date not null default current_date,
  items jsonb not null default '{}'::jsonb,
  issues_count integer not null default 0,
  actions_required text default '',
  notes text default '',
  completed_by_name text default '',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text default auth.uid()::text,
  organisation_id uuid not null default private.my_organisation_id() references public.organisations(id) on delete restrict
);

do $$
declare t text;
begin
  foreach t in array array['client_hazards', 'home_safety_checks'] loop
    execute format('create index on public.%I (client_id)', t);
    execute format('create index on public.%I (organisation_id)', t);
    execute format('create trigger set_updated_date before update on public.%I for each row execute function public.set_updated_date()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "same organisation" on public.%I as restrictive for all to authenticated '
      'using (organisation_id = private.my_organisation_id()) '
      'with check (organisation_id = private.my_organisation_id())', t);
    execute format(
      'create policy "read" on public.%I for select to authenticated '
      'using (private.is_admin() or client_id in (select private.my_assigned_client_ids()))', t);
    execute format('create policy "update" on public.%I for update to authenticated using (private.is_admin()) with check (private.is_admin())', t);
    execute format('create policy "delete" on public.%I for delete to authenticated using (private.is_admin())', t);
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;

create policy "create" on public.client_hazards for insert to authenticated with check (private.is_admin());
create policy "create" on public.home_safety_checks for insert to authenticated with check (
  private.is_admin() or client_id in (select private.my_assigned_client_ids())
);
