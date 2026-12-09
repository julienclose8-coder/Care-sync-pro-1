-- SCHADS Award (MA000100) rules in rostering and payroll.
-- Employment type drives casual loading, minimum engagements, days off and
-- client cancellation pay. Shift columns record kilometres in the worker's own
-- car, time worked during a sleepover, and how a cancelled shift is paid.
alter table public.profiles add column if not exists employment_type text default ''
  check (employment_type in ('', 'full_time', 'part_time', 'casual'));
alter table public.workers add column if not exists employment_type text default ''
  check (employment_type in ('', 'full_time', 'part_time', 'casual'));

alter table public.shifts add column if not exists work_km double precision default 0;
alter table public.shifts add column if not exists sleepover_disturbed_minutes integer default 0;
alter table public.shifts add column if not exists cancelled_at timestamptz;
alter table public.shifts add column if not exists cancelled_by text default '';
alter table public.shifts add column if not exists cancellation_pay text default ''
  check (cancellation_pay in ('', 'pay', 'make_up', 'other_work', 'not_payable'));
