-- Incident reports (NDIS Incident Management and Reportable Incidents, policy 9;
-- WHS hazard and incident reporting, policy 43). A worker reports an incident from
-- the app; it goes straight to managers (admins), who review it and record any
-- NDIS Commission or SafeWork notification. Reports are a documented record:
-- workers can read their own, admins can read and review every report in their
-- organisation. Reports are created through the `incidents` server function.
--
-- Care notes can also link to other care notes (linked_note_ids).

create table if not exists public.incident_reports (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  reference text not null,
  client_id text default '',
  client_name text default '',
  shift_id text default '',
  reporter_id text not null,
  reporter_name text default '',
  occurred_at timestamptz not null default now(),
  location text default '',
  incident_types text[] not null default '{}',
  what_happened text not null,
  immediate_actions text default '',
  emergency_services text[] not null default '{}',
  anyone_injured boolean not null default false,
  injuries jsonb not null default '[]'::jsonb,
  people_involved jsonb not null default '[]'::jsonb,
  photos text[] not null default '{}',
  linked_note_ids text[] not null default '{}',
  possibly_reportable boolean not null default false,
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'actioned', 'closed')),
  reportable boolean,
  reportable_category text default '',
  commission_notified_at date,
  safework_notified_at date,
  family_informed boolean,
  manager_actions text default '',
  outcome text default '',
  reviewed_by text default '',
  reviewed_at timestamptz,
  activity jsonb not null default '[]'::jsonb,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text default auth.uid()::text,
  organisation_id uuid not null default private.my_organisation_id() references public.organisations(id) on delete restrict
);

create index if not exists incident_reports_org_idx on public.incident_reports (organisation_id);
create index if not exists incident_reports_client_idx on public.incident_reports (client_id);
create index if not exists incident_reports_reporter_idx on public.incident_reports (reporter_id);

drop trigger if exists set_updated_date on public.incident_reports;
create trigger set_updated_date before update on public.incident_reports for each row execute function public.set_updated_date();

alter table public.incident_reports enable row level security;

drop policy if exists "same organisation" on public.incident_reports;
create policy "same organisation" on public.incident_reports as restrictive for all to authenticated
  using (organisation_id = private.my_organisation_id())
  with check (organisation_id = private.my_organisation_id());
drop policy if exists "read" on public.incident_reports;
create policy "read" on public.incident_reports for select to authenticated
  using (private.is_admin() or reporter_id = auth.uid()::text);
drop policy if exists "create" on public.incident_reports;
create policy "create" on public.incident_reports for insert to authenticated with check (private.is_admin());
drop policy if exists "update" on public.incident_reports;
create policy "update" on public.incident_reports for update to authenticated using (private.is_admin()) with check (private.is_admin());
-- No delete policy: incident reports are kept as a record.

revoke truncate, references, trigger on public.incident_reports from anon, authenticated;
grant select, insert, update on public.incident_reports to authenticated;
grant select, insert, update, delete on public.incident_reports to service_role;

-- Live alerts for managers when a new report comes in.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'incident_reports') then
    alter publication supabase_realtime add table public.incident_reports;
  end if;
end $$;

-- Care notes can link to other care notes (for example two workers' notes about
-- the same personal care support).
alter table public.care_notes add column if not exists linked_note_ids text[] not null default '{}';

notify pgrst, 'reload schema';
