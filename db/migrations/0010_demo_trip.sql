-- Demo only: brings a confirmed trip to "about to start", so starting and finishing can be tried without waiting for the day.
create function demo_trip_day(booking uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.bookings set ends_at = now() + interval '5 minutes' + (ends_at - starts_at), starts_at = now() + interval '5 minutes' where id = booking and user_id = auth.uid() and status = 'confirmed';
  if not found then raise exception 'not_found'; end if;
end $$;
revoke execute on function demo_trip_day(uuid) from public;
grant execute on function demo_trip_day(uuid) to authenticated;
