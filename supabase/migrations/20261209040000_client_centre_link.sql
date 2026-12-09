-- Links a client to one of the organisation's day centres (picked from the
-- centre dropdown under "Assign support setting"). centre_name/centre_address
-- are still copied in so shifts and summaries keep working.
alter table public.clients add column if not exists centre_id text default '';

-- Link existing clients whose centre name matches a centre in their org.
update public.clients c
set centre_id = d.id
from public.day_centres d
where d.organisation_id = c.organisation_id
  and d.active
  and coalesce(c.centre_id, '') = ''
  and lower(trim(c.centre_name)) = lower(trim(d.name));
