-- After migration 0021: closing an account also erases the person's questions and the words of their reviews. The mark stays, without a name.
create or replace function close_account(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where id = p_id and is_active and not is_demo for update;
  if not found then raise exception 'not_authorized'; end if;
  if exists (select 1 from public.user_roles where user_id = p_id and role <> 'tourist') or exists (select 1 from public.organization_members where user_id = p_id)
     or exists (select 1 from public.provider_applications where user_id = p_id and status = 'submitted')
     or exists (select 1 from public.bookings where user_id = p_id and (status = 'pending_payment' and hold_expires_at > now() or status in ('confirmed', 'in_progress'))) then raise exception 'has_bookings'; end if;
  delete from public.care_notes n using public.bookings b where b.id = n.booking_id and b.user_id = p_id;
  update public.photo_consents c set withdrawn_at = coalesce(c.withdrawn_at, now()), first_name = false from public.bookings b where b.id = c.booking_id and b.user_id = p_id;
  update public.urgent_reports r set note = '—' where r.sender = p_id;
  update public.booking_extras x set hotel = '—' from public.bookings b where b.id = x.booking_id and b.user_id = p_id and x.hotel is not null;
  delete from public.questions where asker = p_id;
  update public.reviews set body = '' where author = p_id;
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
