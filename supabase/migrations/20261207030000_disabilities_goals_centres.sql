-- Disabilities and support needs as lists, NDIS-style goals, and day centres
-- with programs and room bookings.

alter table public.clients add column if not exists disabilities jsonb not null default '[]'::jsonb;
alter table public.clients add column if not exists support_need_items jsonb not null default '[]'::jsonb;

alter table public.goals add column if not exists term text default 'short';
alter table public.goals add column if not exists life_area text default '';
alter table public.goals add column if not exists steps text default '';
alter table public.goals add column if not exists supports text default '';

create table if not exists public.day_centres (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  name text not null,
  address text default '',
  phone text default '',
  notes text default '',
  rooms jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text default auth.uid()::text,
  organisation_id uuid not null default private.my_organisation_id() references public.organisations(id) on delete restrict
);

create table if not exists public.centre_programs (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  centre_id text not null references public.day_centres(id) on delete cascade,
  name text not null,
  description text default '',
  room_id text default '',
  day_of_week integer not null check (day_of_week between 0 and 6),
  start_time text not null,
  end_time text not null,
  capacity integer,
  support_ratio text default '',
  staff text default '',
  client_ids jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text default auth.uid()::text,
  organisation_id uuid not null default private.my_organisation_id() references public.organisations(id) on delete restrict
);

create table if not exists public.room_bookings (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  centre_id text not null references public.day_centres(id) on delete cascade,
  room_id text not null,
  booking_date date not null,
  start_time text not null,
  end_time text not null,
  title text not null,
  notes text default '',
  booked_by_name text default '',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text default auth.uid()::text,
  organisation_id uuid not null default private.my_organisation_id() references public.organisations(id) on delete restrict
);

do $$
declare t text;
begin
  foreach t in array array['day_centres', 'centre_programs', 'room_bookings'] loop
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
    execute format('create policy "read" on public.%I for select to authenticated using (true)', t);
    execute format('drop policy if exists "create" on public.%I', t);
    execute format('create policy "create" on public.%I for insert to authenticated with check (private.is_admin())', t);
    execute format('drop policy if exists "update" on public.%I', t);
    execute format('create policy "update" on public.%I for update to authenticated using (private.is_admin()) with check (private.is_admin())', t);
    execute format('drop policy if exists "delete" on public.%I', t);
    execute format('create policy "delete" on public.%I for delete to authenticated using (private.is_admin())', t);
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;
end $$;

create index if not exists centre_programs_centre_idx on public.centre_programs (centre_id);
create index if not exists room_bookings_centre_date_idx on public.room_bookings (centre_id, booking_date);
