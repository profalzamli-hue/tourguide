-- From a confirmed booking to a finished trip: a start code, finishing, no-show, moving the date, messages and notices.
insert into settings values ('start_early_minutes', '60'), ('no_show_minutes', '30'), ('change_notice_hours', '24'), ('max_changes', '2'), ('message_days_after', '7'), ('messages_per_hour', '30');
create function setting(k text) returns int language sql stable security definer set search_path = '' as $$ select value::text::int from public.settings where key = k $$;

alter table bookings add column changes int not null default 0,
  add column refund_cap int not null default 100 check (refund_cap between 0 and 100), -- moving the date never buys back a refund already lost
  add column started_at timestamptz, add column finished_at timestamptz;

-- The traveller holds the code and gives it when they meet. Kept apart from the booking, which the guide can read.
create table trip_codes (booking_id uuid primary key references bookings, code text not null check (code ~ '^\d{6}$'), wrong int not null default 0, locked_until timestamptz);
create table messages (
  id bigint generated always as identity primary key,
  booking_id uuid not null references bookings,
  sender text not null check (sender in ('traveller', 'provider')),
  sender_id uuid not null references profiles,
  body text not null check (char_length(body) between 1 and 1000),
  at timestamptz not null default now()
);
create index on messages (booking_id, id);
create table notices (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles,
  booking_id uuid not null references bookings,
  kind text not null,
  at timestamptz not null default now(),
  read_at timestamptz
);
create index on notices (user_id, id);
create unique index one_reminder on notices (user_id, booking_id) where kind = 'reminder';

create function runs(b bookings) returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_edit(b.provider_id) or (b.lead_id is not null and public.can_edit(b.lead_id)) $$;
create function can_message(b bookings) returns boolean language sql stable security definer set search_path = '' as $$
  select b.status in ('confirmed', 'in_progress') or (b.status in ('completed', 'no_show', 'cancelled') and b.terms_accepted_at is not null and now() < b.ends_at + make_interval(days => public.setting('message_days_after'))) $$;

do $$ declare t text; begin
  foreach t in array array['trip_codes', 'messages', 'notices'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
  end loop;
end $$;
revoke select on trip_codes from authenticated;
grant select (booking_id, code) on trip_codes to authenticated;
create policy traveller on trip_codes for select to authenticated using (exists (select 1 from bookings b where b.id = booking_id and b.user_id = (select auth.uid()) and b.status = 'confirmed'));
-- Only the two sides read messages. Sabr staff do not, until a dispute process gives a reason and a record.
create policy parties on messages for select to authenticated using (exists (select 1 from bookings b where b.id = booking_id and (b.user_id = (select auth.uid()) or manages(b.provider_id) or (b.lead_id is not null and manages(b.lead_id)))));
create policy own on notices for select to authenticated using (user_id = (select auth.uid()));

create function notify_person(person uuid, b uuid, what text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if what = 'message' then -- one unread notice per conversation, not one per message
    update public.notices set at = now() where user_id = person and booking_id = b and kind = 'message' and read_at is null;
    if found then return; end if;
  end if;
  insert into public.notices (user_id, booking_id, kind) values (person, b, what) on conflict do nothing;
end $$;
create function notify_office(b bookings, what text) returns void language sql security definer set search_path = '' as $$
  select public.notify_person(x.id, b.id, what) from (
    select p.owner_id id from public.providers p where p.id in (b.provider_id, b.lead_id)
    union select m.user_id from public.organization_members m where m.provider_id = b.provider_id and m.can_edit) x
  where x.id <> b.user_id and x.id is distinct from auth.uid()
$$;
create function on_booking_event() returns trigger language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = new.booking_id;
  if new.event = 'confirmed' then
    insert into public.trip_codes (booking_id, code) values (b.id, lpad((('x' || left(replace(gen_random_uuid()::text, '-', ''), 8))::bit(32)::bigint % 1000000)::text, 6, '0')) on conflict do nothing;
    perform public.notify_person(b.user_id, b.id, 'confirmed'); perform public.notify_office(b, 'booked');
  elsif new.event = 'cancelled' and b.terms_accepted_at is not null and exists (select 1 from public.payments where booking_id = b.id and status = 'captured') then
    if new.actor = 'provider' then perform public.notify_person(b.user_id, b.id, 'cancelled'); else perform public.notify_office(b, 'cancelled'); end if;
  elsif new.event = 'moved' then perform public.notify_office(b, 'moved');
  elsif new.event in ('started', 'finished', 'no_show', 'refunded') then perform public.notify_person(b.user_id, b.id, new.event);
  end if;
  return null;
end $$;
create trigger tell after insert on booking_events for each row execute function on_booking_event();

create function booking_i_run(booking uuid) returns bookings language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = booking and terms_accepted_at is not null for update;
  if b.id is null or not public.runs(b) then raise exception 'not_found'; end if;
  return b;
end $$;
-- Gives an answer instead of an error for a wrong code, so the count of tries is kept.
create function start_trip(booking uuid, code text) returns text language plpgsql security definer set search_path = '' as $$
declare b public.bookings := public.booking_i_run(booking); c public.trip_codes;
begin
  if b.status = 'in_progress' then return 'started'; end if;
  if b.status <> 'confirmed' then raise exception 'not_now'; end if;
  if now() < b.starts_at - make_interval(mins => public.setting('start_early_minutes')) then raise exception 'too_early'; end if;
  if now() > b.ends_at then raise exception 'too_late'; end if;
  if not public.is_live(b.provider_id) or (b.lead_id is not null and not public.is_live(b.lead_id)) then raise exception 'licence_stopped'; end if;
  select * into c from public.trip_codes t where t.booking_id = b.id for update;
  if c.locked_until > now() then return 'code_locked'; end if;
  if c.code is distinct from btrim(start_trip.code) then
    update public.trip_codes set wrong = case when wrong >= 4 then 0 else wrong + 1 end, locked_until = case when wrong >= 4 then now() + interval '15 minutes' end where booking_id = b.id;
    return 'wrong_start_code';
  end if;
  update public.bookings set status = 'in_progress', started_at = now() where id = b.id;
  perform public.log_booking(b.id, 'provider', 'started');
  return 'started';
end $$;
create function finish_trip(booking uuid) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings := public.booking_i_run(booking);
begin
  if b.status = 'completed' then return; end if;
  if b.status <> 'in_progress' then raise exception 'not_now'; end if;
  update public.bookings set status = 'completed', finished_at = now() where id = b.id;
  perform public.log_booking(b.id, 'provider', 'finished');
end $$;
create function mark_no_show(booking uuid) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings := public.booking_i_run(booking);
begin
  if b.status = 'no_show' then return; end if;
  if b.status <> 'confirmed' or now() < b.starts_at + make_interval(mins => public.setting('no_show_minutes')) then raise exception 'not_now'; end if;
  update public.bookings set status = 'no_show' where id = b.id;
  perform public.log_booking(b.id, 'provider', 'no_show');
end $$;

create or replace function refund_percent(b bookings, by_provider boolean) returns int language sql stable set search_path = '' as $$
  select case when by_provider then 100 else least(b.refund_cap, coalesce((select (x ->> 'percent')::int from jsonb_array_elements(b.snapshot -> 'policy' -> 'tiers') x
    where b.starts_at - now() >= make_interval(hours => (x ->> 'hours')::int) order by (x ->> 'hours')::int desc limit 1), 0)) end
$$;
-- The traveller moves to another date of the same experience, at the price already paid.
create function move_booking(booking uuid, slot bigint) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings; s public.slots; e public.experiences; need int; old_start timestamptz;
begin
  select * into b from public.bookings where id = booking and user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if b.slot_id = slot then return; end if;
  if b.status <> 'confirmed' or b.starts_at < now() + make_interval(hours => public.setting('change_notice_hours')) then raise exception 'cannot_move'; end if;
  if b.changes >= public.setting('max_changes') then raise exception 'no_more_changes'; end if;
  perform 1 from public.slots where id in (slot, b.slot_id) order by id for update;
  select * into s from public.slots where id = slot;
  select * into e from public.experiences where id = b.experience_id;
  if s.id is null or s.closed or s.experience_id <> b.experience_id or e.status <> 'published' or not public.is_live(b.provider_id) or e.lead_id is distinct from b.lead_id or (b.lead_id is not null and not public.is_live(b.lead_id)) then raise exception 'slot_gone'; end if;
  need := case b.snapshot -> 'experience' ->> 'price_unit' when 'group' then s.capacity else b.party end;
  if b.party > s.capacity or public.seats_left(slot) < need then raise exception 'slot_full'; end if;
  old_start := b.starts_at;
  update public.bookings set refund_cap = public.refund_percent(b, false), slot_id = s.id, starts_at = s.starts_at, ends_at = s.starts_at + (b.ends_at - b.starts_at), seats = need, changes = changes + 1 where id = b.id;
  delete from public.notices where booking_id = b.id and kind = 'reminder';
  perform public.log_booking(b.id, 'traveller', 'moved', jsonb_build_object('from', old_start, 'to', s.starts_at));
end $$;

create function send_message(booking uuid, body text) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings; mine boolean; me uuid := auth.uid();
begin
  select * into b from public.bookings where id = booking;
  mine := b.user_id = me;
  if b.id is null or b.terms_accepted_at is null or not (mine or public.runs(b)) or not exists (select 1 from public.profiles where id = me and is_active) then raise exception 'not_found'; end if;
  if not public.can_message(b) then raise exception 'messages_closed'; end if;
  if char_length(coalesce(btrim(body), '')) not between 1 and 1000 then raise exception 'message_length'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 9));
  if (select count(*) from public.messages m where m.sender_id = me and m.at > now() - interval '1 hour') >= public.setting('messages_per_hour') then raise exception 'too_many_messages'; end if;
  insert into public.messages (booking_id, sender, sender_id, body) values (b.id, case when mine then 'traveller' else 'provider' end, me, btrim(body));
  if mine then perform public.notify_office(b, 'message'); else perform public.notify_person(b.user_id, b.id, 'message'); end if;
end $$;
create function read_notices(booking uuid) returns void language sql security definer set search_path = '' as $$
  update public.notices n set read_at = now() where n.user_id = auth.uid() and n.read_at is null and (read_notices.booking is null or n.booking_id = read_notices.booking) $$;

-- Every minute: reminds both sides a day before, and closes a started trip that nobody closed.
create function tend_trips() returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  for b in select * from public.bookings x where x.status = 'confirmed' and x.starts_at between now() and now() + interval '24 hours'
      and not exists (select 1 from public.notices n where n.booking_id = x.id and n.kind = 'reminder' and n.user_id = x.user_id) loop
    perform public.notify_person(b.user_id, b.id, 'reminder'); perform public.notify_office(b, 'reminder');
  end loop;
  for b in update public.bookings set status = 'completed', finished_at = now() where status = 'in_progress' and ends_at < now() - interval '12 hours' returning * loop
    perform public.log_booking(b.id, 'system', 'finished');
  end loop;
end $$;

insert into trip_codes (booking_id, code) select id, lpad((('x' || left(replace(gen_random_uuid()::text, '-', ''), 8))::bit(32)::bigint % 1000000)::text, 6, '0') from bookings where status = 'confirmed';

revoke execute on all functions in schema public from public;
revoke execute on function runs(bookings), setting(text) from anon, authenticated;
grant execute on function can_message(bookings), start_trip(uuid, text), finish_trip(uuid), mark_no_show(uuid), move_booking(uuid, bigint), send_message(uuid, text), read_notices(uuid) to authenticated;
