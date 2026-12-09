-- A client's equipment and PPE (e.g. wheelchair, communication device, hoist,
-- gloves), whether it is the participant's own or the provider's, and how to
-- use it. The AI note helper asks workers about it. Admins manage; workers
-- assigned to the client can read.

create table if not exists public.client_equipment (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  client_id text not null,
  name text not null,
  kind text not null default 'other',
  owner text not null default 'participant',
  instructions text default '',
  active boolean not null default true,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text default auth.uid()::text,
  organisation_id uuid not null default private.my_organisation_id() references public.organisations(id) on delete restrict
);

create index if not exists client_equipment_client_idx on public.client_equipment (client_id);
create index if not exists client_equipment_org_idx on public.client_equipment (organisation_id);
drop trigger if exists set_updated_date on public.client_equipment;
create trigger set_updated_date before update on public.client_equipment for each row execute function public.set_updated_date();
alter table public.client_equipment enable row level security;

drop policy if exists "same organisation" on public.client_equipment;
create policy "same organisation" on public.client_equipment as restrictive for all to authenticated
  using (organisation_id = private.my_organisation_id()) with check (organisation_id = private.my_organisation_id());
drop policy if exists "read" on public.client_equipment;
create policy "read" on public.client_equipment for select to authenticated
  using (private.is_admin() or client_id in (select private.my_assigned_client_ids()));
drop policy if exists "create" on public.client_equipment;
create policy "create" on public.client_equipment for insert to authenticated with check (private.is_admin());
drop policy if exists "update" on public.client_equipment;
create policy "update" on public.client_equipment for update to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists "delete" on public.client_equipment;
create policy "delete" on public.client_equipment for delete to authenticated using (private.is_admin());
revoke truncate, references, trigger on public.client_equipment from anon, authenticated;
grant select, insert, update, delete on public.client_equipment to authenticated, service_role;

notify pgrst, 'reload schema';
