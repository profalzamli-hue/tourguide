-- Run on a Supabase project after the numbered migrations. Accounts here come from Supabase Auth, through the `account` edge function.
revoke execute on function demo_signup(text, text) from anon, authenticated; -- in the browser demo only

-- Counts attempts, so passwords and the trial code cannot be guessed and accounts cannot be made in bulk.
create table attempts (bucket text not null, at timestamptz not null default now());
create index on attempts (bucket, at);
alter table attempts enable row level security; -- no policy: only the edge function, through may_try
create function may_try(p_bucket text, p_max int, p_minutes int) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_bucket, 0));
  if (select count(*) from public.attempts where bucket = p_bucket and at > now() - make_interval(mins => p_minutes)) >= p_max then return false; end if;
  insert into public.attempts (bucket) values (p_bucket);
  return true;
end $$;

-- Opens the profile that belongs to a new login.
create function open_account(p_id uuid, p_name text, p_lang text) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, locale) values (p_id, btrim(p_name), p_lang);
  insert into public.user_roles (user_id, role) values (p_id, 'tourist');
  insert into public.audit_log (actor, action, entity, entity_id) values (p_id, 'account.created', 'profile', p_id::text);
end $$;

-- Takes the person's name off everything they booked. Refused while someone else still depends on the account.
create function close_account(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where id = p_id and is_active and not is_demo for update;
  if not found then raise exception 'not_authorized'; end if;
  if exists (select 1 from public.user_roles where user_id = p_id and role <> 'tourist') or exists (select 1 from public.organization_members where user_id = p_id)
     or exists (select 1 from public.provider_applications where user_id = p_id and status = 'submitted')
     or exists (select 1 from public.bookings where user_id = p_id and (status = 'pending_payment' and hold_expires_at > now() or status in ('confirmed', 'in_progress'))) then raise exception 'has_bookings'; end if;
  update public.bookings set guest_name = '—' where user_id = p_id;
  update public.provider_applications set display_name = '—', bio = '' where user_id = p_id;
  update public.profiles set full_name = 'حساب محذوف', is_active = false where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id) values (p_id, 'account.closed', 'profile', p_id::text);
end $$;
create function is_demo_account(p_id uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.profiles where id = p_id and is_demo and is_active) $$;
revoke execute on function may_try(text, int, int), open_account(uuid, text, text), close_account(uuid), is_demo_account(uuid) from public, anon, authenticated;
grant execute on function may_try(text, int, int), open_account(uuid, text, text), close_account(uuid), is_demo_account(uuid) to service_role;
grant usage on schema public to service_role;
