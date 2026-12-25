-- The platform connects; the partner runs the service. A partner says so when applying, and the reviewer sees whether they did.
alter table provider_applications add column own_service boolean not null default false;
alter table job_applications add column own_service boolean not null default false;
grant insert (own_service) on provider_applications to authenticated;
drop function send_job(text, text, text[], text);
create function send_job(opening text, base text, langs text[], about text, own boolean default false) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_active) then raise exception 'not_authorized'; end if;
  if not exists (select 1 from public.openings o where o.id = opening and o.is_open) then raise exception 'job_closed'; end if;
  if opening <> 'support' and own is not true then raise exception 'own_service'; end if; -- support is a job, the others are partners
  if exists (select 1 from public.job_applications j where j.opening_id = opening and j.user_id = auth.uid() and j.status = 'submitted') then raise exception 'already_open'; end if;
  insert into public.job_applications (opening_id, base_destination, languages, about, own_service) values (opening, base, langs, btrim(send_job.about), opening <> 'support');
end $$;
revoke execute on function send_job(text, text, text[], text, boolean) from public, anon;
grant execute on function send_job(text, text, text[], text, boolean) to authenticated;
