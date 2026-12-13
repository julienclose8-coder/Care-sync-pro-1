-- Phone notifications and timed shift alerts.
--
-- push_subscriptions  each phone/browser a person turned notifications on for
-- shift_alerts        which timed alerts have gone out for a shift (each once),
--                     plus a worker's check-in reply
-- server_settings     server-only values: the notification signing keys (made by
--                     the server on first use) and the token pg_cron uses
--
-- All three are only reachable by the server functions (row level security on,
-- no policies for app users).
--
-- A pg_cron job calls the `cron` function every minute to send the alerts.
-- Run help_requests.sql first.

create table if not exists public.push_subscriptions (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  user_id text not null,
  organisation_id uuid references public.organisations(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text default '',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;

create table if not exists public.shift_alerts (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  shift_id text not null,
  kind text not null,
  organisation_id uuid references public.organisations(id) on delete cascade,
  detail jsonb not null default '{}'::jsonb,
  created_date timestamptz not null default now(),
  unique (shift_id, kind)
);
alter table public.shift_alerts enable row level security;

create table if not exists public.server_settings (
  key text primary key,
  value text not null,
  created_date timestamptz not null default now()
);
alter table public.server_settings enable row level security;

revoke all on public.push_subscriptions, public.shift_alerts, public.server_settings from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions, public.shift_alerts, public.server_settings to service_role;

insert into public.server_settings (key, value)
values ('cron_token', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

-- Every minute: send due shift reminders and overdue clock-off alerts.
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'shift-alerts') then
    perform cron.unschedule('shift-alerts');
  end if;
end $$;

select cron.schedule(
  'shift-alerts',
  '* * * * *',
  $job$
    select net.http_post(
      url := 'https://wcrbdotwhvbukzcscktb.supabase.co/functions/v1/cron',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-token', (select value from public.server_settings where key = 'cron_token')),
      body := '{}'::jsonb,
      timeout_milliseconds := 20000
    );
  $job$
);

notify pgrst, 'reload schema';
