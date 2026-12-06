-- 1. A client's usual support setting can be both in-home and centre-based.
--    (Each shift and request is still one or the other.)
do $$
declare c text;
begin
  select conname into c from pg_constraint
    where conrelid = 'public.clients'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%support_setting%';
  if c is not null then execute format('alter table public.clients drop constraint %I', c); end if;
end $$;
alter table public.clients add constraint clients_support_setting_check
  check (support_setting in ('in_home', 'centre_based', 'both'));

-- 2. Support ratio on shifts: one worker to this many clients at once (group supports).
alter table public.shifts add column if not exists support_ratio text not null default '1:1'
  check (support_ratio in ('1:1', '1:2', '1:3', '1:4', '1:5'));

-- 3. Organisation setup (custom onboarding questions, house check questions,
--    support types, extra hazard categories). Owners edit it under the
--    existing organisations update policy.
alter table public.organisations add column if not exists settings jsonb not null default '{}'::jsonb;
