-- After migration 0016: closing an account also empties what was written for the providers. And the project study: its file on the site is locked with a long random key,
-- which leaves the server only for the right code. Tries are counted, so four digits cannot be gone through one by one. Neither the code nor the key is in any file.
create or replace function close_account(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where id = p_id and is_active and not is_demo for update;
  if not found then raise exception 'not_authorized'; end if;
  if exists (select 1 from public.user_roles where user_id = p_id and role <> 'tourist') or exists (select 1 from public.organization_members where user_id = p_id)
     or exists (select 1 from public.provider_applications where user_id = p_id and status = 'submitted')
     or exists (select 1 from public.bookings where user_id = p_id and (status = 'pending_payment' and hold_expires_at > now() or status in ('confirmed', 'in_progress'))) then raise exception 'has_bookings'; end if;
  update public.booking_extras x set hotel = '—' from public.bookings b where b.id = x.booking_id and b.user_id = p_id and x.hotel is not null;
  delete from public.job_applications where user_id = p_id;
  delete from public.invest_requests where user_id = p_id;
  update public.bookings set guest_name = '—', request = '{}' where user_id = p_id;
  update public.messages set body = '—' where sender_id = p_id;
  delete from public.notices where user_id = p_id;
  update public.provider_applications set display_name = '—', bio = '' where user_id = p_id;
  update public.profiles set full_name = 'حساب محذوف', is_active = false where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id) values (p_id, 'account.closed', 'profile', p_id::text);
end $$;
revoke execute on function close_account(uuid) from public, anon, authenticated;
create table if not exists study_lock (only_one boolean primary key default true check (only_one), hash text not null, key text not null);
alter table study_lock enable row level security;
revoke all on study_lock from anon, authenticated;
create or replace function study_key(p_code text) returns text language plpgsql security definer set search_path = '' as $$
declare k public.study_lock; who text := coalesce(split_part(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ',', 1), '-');
begin
  if not public.may_try('study:' || who, 5, 15) or not public.may_try('study:all', 30, 60) then return 'wait'; end if;
  select * into k from public.study_lock;
  return case when k.hash is not null and extensions.crypt(left(p_code, 8), k.hash) = k.hash then k.key else 'wrong' end;
end $$;
revoke execute on function study_key(text) from public;
grant execute on function study_key(text) to anon, authenticated;
