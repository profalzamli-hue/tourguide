-- Three promises of the guest charter: permission for pictures, a health note only the provider of that service reads and that leaves by itself, and an urgent report.
insert into settings values ('care_hours_after', '24'), ('photo_remove_hours', '48'), ('reports_per_hour', '5');

-- Kept apart from the messages. Chosen from a list, so nobody has to write an illness down.
create table care_notes (
  booking_id uuid primary key references bookings,
  items text[] not null check (cardinality(items) between 1 and 8 and items <@ array['nuts', 'dairy', 'wheat', 'breathing', 'heart', 'walking', 'senses', 'in_person']),
  agreed_at timestamptz not null default now()
);
-- No row means no permission. A withdrawn one stays, so the provider can see what has to be removed and by when.
create table photo_consents (
  booking_id uuid primary key references bookings,
  level text not null check (level in ('mine', 'publish')),
  places text[] not null default '{}' check (places <@ array['site', 'social', 'portfolio']),
  days int check (days in (30, 180, 365)),
  first_name boolean not null default false,
  child boolean not null default false,
  agreed_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  check ((level = 'publish') = (cardinality(places) > 0 and days is not null))
);
create table urgent_reports (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings,
  side text not null check (side in ('traveller', 'provider')),
  sender uuid not null references profiles,
  kind text not null check (kind in ('danger', 'hurt', 'harassment', 'lost', 'stopped', 'other')),
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'open' check (status in ('open', 'seen', 'closed')),
  answer text check (char_length(answer) <= 500),
  at timestamptz not null default now(), seen_at timestamptz, closed_at timestamptz, handled_by uuid references profiles,
  check (status = 'open' or handled_by is not null)
);
create index on urgent_reports (status, at);
-- The traveller can stop the provider's messages without saying why.
create table quiet_bookings (booking_id uuid primary key references bookings, at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['care_notes', 'photo_consents', 'urgent_reports', 'quiet_bookings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
  end loop;
end $$;
create function my_booking(b uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.bookings x where x.id = b and x.user_id = auth.uid()) $$;
create function care_is_open(b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bookings x where x.id = b and x.status in ('confirmed', 'in_progress', 'completed') and now() < coalesce(x.finished_at, x.ends_at) + make_interval(hours => public.setting('care_hours_after'))) $$;
create function i_run(b uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.bookings x where x.id = b and x.terms_accepted_at is not null and public.runs(x)) $$;
create policy traveller on care_notes for select to authenticated using (my_booking(booking_id));
create policy those_who_serve on care_notes for select to authenticated using (i_run(booking_id) and care_is_open(booking_id));
create policy parties on photo_consents for select to authenticated using (my_booking(booking_id) or i_run(booking_id));
-- Never the other side: not that there is a report, nor who sent it.
create policy sender_or_staff on urgent_reports for select to authenticated using (sender = (select auth.uid()) or (select has_role('admin', 'super_admin')));
create policy traveller_or_staff on quiet_bookings for select to authenticated using (my_booking(booking_id) or (select has_role('admin', 'super_admin')));

create function my_live_booking(booking uuid) returns bookings language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  select * into b from public.bookings x where x.id = booking and x.user_id = auth.uid() and x.terms_accepted_at is not null for update;
  if b.id is null then raise exception 'not_found'; end if;
  return b;
end $$;
create function save_care(booking uuid, items text[], agree boolean) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings := public.my_live_booking(booking);
begin
  if b.status not in ('confirmed', 'in_progress') then raise exception 'not_now'; end if;
  if coalesce(cardinality(items), 0) = 0 then delete from public.care_notes n where n.booking_id = b.id; return; end if;
  if agree is not true then raise exception 'care_agree'; end if;
  insert into public.care_notes (booking_id, items) values (b.id, save_care.items) on conflict (booking_id) do update set items = excluded.items, agreed_at = now();
end $$;
create function save_photo(booking uuid, level text, places text[], days int, first_name boolean, child boolean) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings := public.my_live_booking(booking); had public.photo_consents;
begin
  select * into had from public.photo_consents c where c.booking_id = b.id;
  if level = 'none' then -- always possible, also long after the trip
    if had.booking_id is null or had.withdrawn_at is not null then return; end if;
    update public.photo_consents c set withdrawn_at = now() where c.booking_id = b.id;
    perform public.log_booking(b.id, 'traveller', 'photo_no'); perform public.notify_office(b, 'photo_no'); return;
  end if;
  if b.status not in ('confirmed', 'in_progress', 'completed') then raise exception 'not_now'; end if;
  if level = 'publish' and (coalesce(cardinality(places), 0) = 0 or days is null) then raise exception 'photo_where'; end if;
  insert into public.photo_consents (booking_id, level, places, days, first_name, child)
    values (b.id, save_photo.level, case when save_photo.level = 'publish' then save_photo.places else '{}' end, case when save_photo.level = 'publish' then save_photo.days end, save_photo.level = 'publish' and coalesce(save_photo.first_name, false), coalesce(save_photo.child, false))
    on conflict (booking_id) do update set level = excluded.level, places = excluded.places, days = excluded.days, first_name = excluded.first_name, child = excluded.child, agreed_at = now(), withdrawn_at = null;
  perform public.log_booking(b.id, 'traveller', 'photo_yes', jsonb_build_object('level', save_photo.level)); perform public.notify_office(b, 'photo_yes');
end $$;
create function send_report(booking uuid, kind text, note text, quiet boolean) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings; mine boolean; me uuid := auth.uid();
begin
  select * into b from public.bookings x where x.id = booking and x.terms_accepted_at is not null;
  mine := b.user_id = me;
  if b.id is null or not (mine or public.runs(b)) or not exists (select 1 from public.profiles p where p.id = me and p.is_active) then raise exception 'not_found'; end if;
  if not public.can_message(b) then raise exception 'not_now'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 19));
  if (select count(*) from public.urgent_reports r where r.sender = me and r.at > now() - interval '1 hour') >= public.setting('reports_per_hour') then raise exception 'too_many_messages'; end if;
  insert into public.urgent_reports (booking_id, side, sender, kind, note) values (b.id, case when mine then 'traveller' else 'provider' end, me, send_report.kind, left(btrim(coalesce(send_report.note, '')), 300));
  if mine and quiet then insert into public.quiet_bookings (booking_id) values (b.id) on conflict do nothing; end if;
end $$;
create function answer_report(report uuid, answer text, close boolean) returns void language plpgsql security definer set search_path = '' as $$
declare r public.urgent_reports;
begin
  if not public.has_role('admin', 'super_admin') then raise exception 'not_authorized'; end if;
  if close and char_length(btrim(coalesce(answer, ''))) < 3 then raise exception 'reason_required'; end if;
  update public.urgent_reports x set status = case when answer_report.close then 'closed' else 'seen' end, answer = coalesce(nullif(btrim(answer_report.answer), ''), x.answer), handled_by = auth.uid(), seen_at = coalesce(x.seen_at, now()), closed_at = case when answer_report.close then now() end
    where x.id = report and x.status <> 'closed' returning * into r;
  if r.id is null then raise exception 'not_found'; end if;
  perform public.notify_person(r.sender, r.booking_id, 'report_answered');
  perform public.log_event(case when answer_report.close then 'report.closed' else 'report.seen' end, 'urgent_report', r.id);
end $$;

-- A stopped conversation is closed for the provider only.
create or replace function send_message(booking uuid, body text) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings; mine boolean; me uuid := auth.uid();
begin
  select * into b from public.bookings where id = booking;
  mine := b.user_id = me;
  if b.id is null or b.terms_accepted_at is null or not (mine or public.runs(b)) or not exists (select 1 from public.profiles where id = me and is_active) then raise exception 'not_found'; end if;
  if not public.can_message(b) or (not mine and exists (select 1 from public.quiet_bookings q where q.booking_id = b.id)) then raise exception 'messages_closed'; end if;
  if char_length(coalesce(btrim(body), '')) not between 1 and 1000 then raise exception 'message_length'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 9));
  if (select count(*) from public.messages m where m.sender_id = me and m.at > now() - interval '1 hour') >= public.setting('messages_per_hour') then raise exception 'too_many_messages'; end if;
  insert into public.messages (booking_id, sender, sender_id, body) values (b.id, case when mine then 'traveller' else 'provider' end, me, btrim(body));
  if mine then perform public.notify_office(b, 'message'); else perform public.notify_person(b.user_id, b.id, 'message'); end if;
end $$;
create function may_write(b bookings) returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_message(b) and (b.user_id = auth.uid() or not exists (select 1 from public.quiet_bookings q where q.booking_id = b.id)) $$;

-- The same minute's work as before, and the health notes whose time is over are erased.
create or replace function tend_trips() returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  for b in select * from public.bookings x where x.status = 'confirmed' and x.starts_at between now() and now() + interval '24 hours'
      and not exists (select 1 from public.notices n where n.booking_id = x.id and n.kind = 'reminder' and n.user_id = x.user_id) loop
    perform public.notify_person(b.user_id, b.id, 'reminder'); perform public.notify_office(b, 'reminder');
  end loop;
  for b in update public.bookings set status = 'completed', finished_at = now() where status = 'in_progress' and ends_at < now() - interval '12 hours' returning * loop
    perform public.log_booking(b.id, 'system', 'finished');
  end loop;
  delete from public.care_notes n where not public.care_is_open(n.booking_id);
end $$;

revoke execute on function my_live_booking(uuid), my_booking(uuid), care_is_open(uuid), i_run(uuid), save_care(uuid, text[], boolean), save_photo(uuid, text, text[], int, boolean, boolean), send_report(uuid, text, text, boolean), answer_report(uuid, text, boolean), may_write(bookings), tend_trips(), send_message(uuid, text) from public, anon, authenticated;
grant execute on function my_booking(uuid), care_is_open(uuid), i_run(uuid), save_care(uuid, text[], boolean), save_photo(uuid, text, text[], int, boolean, boolean), send_report(uuid, text, text, boolean), answer_report(uuid, text, boolean), may_write(bookings), send_message(uuid, text) to authenticated;
