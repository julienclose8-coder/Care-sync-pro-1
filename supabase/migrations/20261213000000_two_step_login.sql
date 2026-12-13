-- Two-step login (authenticator app, Supabase Auth MFA).
--
-- Once a person has a verified authenticator app, their password-only session (aal1)
-- can no longer read or change any data; they must enter a code first (aal2).
-- People without an authenticator app are not affected.
-- Applied as a restrictive policy on every public table and the documents bucket,
-- so it adds to the existing organisation, admin, worker and client rules.

create or replace function private.two_step_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    or not exists (
      select 1 from auth.mfa_factors f
      where f.user_id = auth.uid() and f.status = 'verified'
    );
$$;
revoke all on function private.two_step_ok() from public, anon;
grant execute on function private.two_step_ok() to authenticated, service_role;

do $$
declare t text;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
  loop
    execute format('drop policy if exists "two-step login" on public.%I', t);
    execute format(
      'create policy "two-step login" on public.%I as restrictive for all to authenticated '
      'using (private.two_step_ok()) with check (private.two_step_ok())', t);
  end loop;
end $$;

drop policy if exists "two-step login" on storage.objects;
create policy "two-step login" on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'documents' or private.two_step_ok())
  with check (bucket_id <> 'documents' or private.two_step_ok());
