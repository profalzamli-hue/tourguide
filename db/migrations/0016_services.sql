-- One trip, many providers: cars, stays, photographers, storytellers, museums, markets and gifts are booked by the same rules as a guided trip.
alter table experiences drop constraint experiences_category_check, add constraint experiences_category_check check (category in
  ('heritage', 'nature', 'food', 'craft', 'photo', 'hiking', 'cycling', 'museum', 'market', 'photographer', 'car', 'transfer', 'stay', 'stories', 'gift'));
alter table experiences drop constraint experiences_price_unit_check, add constraint experiences_price_unit_check check (price_unit in ('person', 'group', 'day', 'night'));
alter table providers drop constraint providers_specialties_known, add constraint providers_specialties_known check (specialties <@ array
  ['heritage', 'nature', 'food', 'craft', 'photo', 'hiking', 'cycling', 'museum', 'market', 'photographer', 'car', 'transfer', 'stay', 'stories', 'gift']);
-- The eight doors of the services page. Search takes either a category or a door.
create function door(category text) returns text language sql immutable set search_path = '' as $$
  select case when category in ('nature', 'hiking', 'cycling') then 'outdoors' when category in ('heritage', 'museum', 'market', 'craft') then 'culture' when category = 'food' then 'table'
    when category in ('photo', 'photographer') then 'camera' when category in ('car', 'transfer') then 'transport' when category = 'stay' then 'stays' when category = 'stories' then 'evenings' when category = 'gift' then 'gifts' end $$;

-- A car or a room is taken for whole days, one after the other. `request` holds the few choices the provider needs, never contact details.
alter table bookings add column units int not null default 1 check (units between 1 and 14), add column request jsonb not null default '{}' check (jsonb_typeof(request) = 'object');
create function by_day(unit text) returns boolean language sql immutable set search_path = '' as $$ select unit in ('day', 'night') $$;
/* Places one booking needs on one date. */
create function places_needed(unit text, people int, capacity int) returns int language sql immutable set search_path = '' as $$ select case unit when 'person' then people when 'group' then capacity else 1 end $$;
create function service_quote(experience uuid, party int, units int) returns table (unit_halalas int, quantity int, total_halalas int) language plpgsql stable set search_path = '' as $$
#variable_conflict use_column
declare unit text;
begin
  select e.price_unit into unit from public.experiences e where e.id = experience;
  if units is null or units < 1 or units > 14 or (units > 1 and not public.by_day(unit)) then raise exception 'units_range'; end if;
  select q.unit_halalas, q.quantity * service_quote.units, q.total_halalas * service_quote.units into unit_halalas, quantity, total_halalas from public.price_quote(experience, party) q;
  return next;
end $$;

create or replace function seats_left(slot bigint) returns int language sql stable security definer set search_path = '' as $$
  select case when s.closed or s.starts_at <= now() + make_interval(mins => (select value::text::int from public.settings where key = 'min_notice_minutes')) then 0
    else greatest(s.capacity - coalesce((select sum(b.seats) from public.bookings b where public.takes_place(b)
      and (b.slot_id = s.id or (b.units > 1 and b.experience_id = s.experience_id and b.starts_at < s.starts_at and b.ends_at > s.starts_at))), 0), 0)::int end
  from public.slots s where s.id = slot
$$;
-- Every day of a longer booking has a date of its own with a place left.
create function days_free(slot bigint, units int) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.slots s cross join generate_series(1, days_free.units - 1) i where s.id = slot
    and not exists (select 1 from public.slots x where x.experience_id = s.experience_id and x.starts_at = s.starts_at + make_interval(days => i) and public.seats_left(x.id) >= 1)) $$;

create function hold_service(slot bigint, people int, units int, key uuid) returns uuid language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); s public.slots; e public.experiences; p public.providers; g public.providers; pol public.cancellation_policies; q record; b public.bookings; need int; name text;
begin
  select full_name into name from public.profiles where id = me and is_active for update; -- one booking at a time per person
  if name is null then raise exception 'not_authorized'; end if;
  select * into b from public.bookings where user_id = me and request_key = key;
  if found then return b.id; end if; -- a repeated request gets the same booking
  select * into s from public.slots where id = slot;
  if not found then raise exception 'slot_gone'; end if;
  select * into e from public.experiences where id = s.experience_id;
  select * into q from public.service_quote(e.id, people, hold_service.units);
  -- everyone wanting any of these dates queues here, always in the same order
  perform 1 from public.slots x where x.experience_id = e.id and x.starts_at >= s.starts_at and x.starts_at < s.starts_at + make_interval(days => hold_service.units) order by x.starts_at for update;
  perform 1 from public.slots x where x.id = slot for update;
  select * into s from public.slots where id = slot;
  if not found or s.closed then raise exception 'slot_gone'; end if;
  select * into p from public.providers where id = e.provider_id;
  select * into g from public.providers where id = e.lead_id;
  if e.status <> 'published' or not public.is_live(p.id) or (e.lead_id is not null and not public.is_live(e.lead_id)) then raise exception 'slot_gone'; end if;
  if public.manages(p.id) or (e.lead_id is not null and public.manages(e.lead_id)) then raise exception 'own_booking'; end if;
  if (select count(*) from public.bookings x where x.user_id = me and x.status = 'pending_payment' and x.hold_expires_at > now())
     >= (select value::text::int from public.settings where settings.key = 'max_open_holds') then raise exception 'too_many_holds'; end if;
  need := public.places_needed(e.price_unit, people, s.capacity);
  if need > s.capacity or public.seats_left(slot) < need or not public.days_free(slot, hold_service.units) then raise exception 'slot_full'; end if;
  select * into pol from public.cancellation_policies where is_current;
  insert into public.bookings (reference, user_id, guest_name, slot_id, experience_id, provider_id, lead_id, starts_at, ends_at, party, seats, units, total_halalas, snapshot, hold_expires_at, request_key)
  values ('TG-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8)), me, name, s.id, e.id, p.id, e.lead_id, s.starts_at,
    s.starts_at + case when public.by_day(e.price_unit) then make_interval(days => hold_service.units) else make_interval(mins => e.duration_min) end, people, need, hold_service.units, q.total_halalas,
    jsonb_build_object('experience', public.experience_content(e), 'version', (select version from public.experience_versions v where v.experience_id = e.id and v.status = 'published'),
      'unit_halalas', q.unit_halalas, 'quantity', q.quantity, 'policy', jsonb_build_object('id', pol.id, 'tiers', pol.tiers, 'approved', pol.approved_reference is not null),
      'seller', jsonb_build_object('name_ar', p.name_ar, 'name_en', p.name_en, 'kind', p.kind, 'license_number', p.license_number, 'checked_at', p.last_verified_at),
      'lead', case when g.id is null then null else jsonb_build_object('name_ar', g.name_ar, 'name_en', g.name_en, 'license_number', g.license_number) end),
    now() + make_interval(mins => (select value::text::int from public.settings where settings.key = 'hold_minutes')), key)
  returning * into b;
  perform public.log_booking(b.id, 'traveller', 'held');
  return b.id;
end $$;
create or replace function start_booking(slot bigint, people int, key uuid) returns uuid language sql security definer set search_path = '' as $$ select public.hold_service(slot, people, 1, key) $$;

create function book_service(slot bigint, people int, units int, key uuid, kinds text[], hotel text, request jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid; b public.bookings; r jsonb := coalesce(book_service.request, '{}');
begin
  if jsonb_typeof(r) <> 'object' or exists (select 1 from jsonb_each(r) x where x.key not in ('place', 'diet', 'language', 'access', 'privacy', 'output', 'use', 'back') or jsonb_typeof(x.value) <> 'string' or char_length(x.value #>> '{}') > 80) then raise exception 'request_invalid'; end if;
  new_id := public.hold_service(slot, people, book_service.units, key);
  perform public.book_with_extras(slot, people, key, kinds, hotel);
  select * into b from public.bookings where bookings.id = new_id;
  if b.created_at <> now() then return new_id; end if; -- a repeated request changes nothing
  if b.snapshot -> 'experience' ->> 'category' in ('gift', 'transfer') and char_length(btrim(coalesce(r ->> 'place', ''))) not between 2 and 80 then raise exception 'place_required'; end if;
  update public.bookings set request = r where bookings.id = new_id;
  return new_id;
end $$;

create or replace function move_booking(booking uuid, slot bigint) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings; s public.slots; e public.experiences; need int; old_start timestamptz;
begin
  select * into b from public.bookings where id = booking and user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if b.slot_id = slot then return; end if;
  if b.status <> 'confirmed' or b.units > 1 or b.starts_at < now() + make_interval(hours => public.setting('change_notice_hours')) then raise exception 'cannot_move'; end if;
  if b.changes >= public.setting('max_changes') then raise exception 'no_more_changes'; end if;
  perform 1 from public.slots where id in (slot, b.slot_id) order by id for update;
  select * into s from public.slots where id = slot;
  select * into e from public.experiences where id = b.experience_id;
  if s.id is null or s.closed or s.experience_id <> b.experience_id or e.status <> 'published' or not public.is_live(b.provider_id) or e.lead_id is distinct from b.lead_id or (b.lead_id is not null and not public.is_live(b.lead_id)) then raise exception 'slot_gone'; end if;
  need := public.places_needed(b.snapshot -> 'experience' ->> 'price_unit', b.party, s.capacity);
  if need > s.capacity or public.seats_left(slot) < need then raise exception 'slot_full'; end if;
  old_start := b.starts_at;
  update public.bookings set refund_cap = public.refund_percent(b, false), slot_id = s.id, starts_at = s.starts_at, ends_at = s.starts_at + (b.ends_at - b.starts_at), seats = need, changes = changes + 1 where id = b.id;
  delete from public.notices where booking_id = b.id and kind = 'reminder';
  perform public.log_booking(b.id, 'traveller', 'moved', jsonb_build_object('from', old_start, 'to', s.starts_at));
end $$;

create or replace function search_experiences(p_text text, p_destination text, p_category text, p_language text, p_date date, p_party int, p_sort text)
returns table (id uuid, next_at timestamptz, seats int) language sql stable set search_path = '' as $$
  select e.id, s.starts_at, s.n
  from public.experiences e
  join public.destinations d on d.slug = e.destination
  join public.providers p on p.id = e.provider_id
  left join lateral (
    select x.starts_at, y.n from public.slots x cross join lateral (select public.seats_left(x.id) n) y
    where x.experience_id = e.id and x.starts_at > now() and y.n >= public.places_needed(e.price_unit, greatest(coalesce(p_party, 1), 1), x.capacity)
      and (p_date is null or (x.starts_at at time zone 'Asia/Riyadh')::date = p_date)
    order by x.starts_at limit 1) s on true
  where e.status = 'published' and public.is_live(e.provider_id) and (e.lead_id is null or public.is_live(e.lead_id))
    and (p_destination is null or e.destination = p_destination)
    and (p_category is null or p_category in (e.category, public.door(e.category)))
    and (p_language is null or p_language = any (e.languages))
    and (p_date is null or s.starts_at is not null)
    and (p_party is null or e.max_group >= p_party)
    and (p_text is null or position(lower(p_text) in lower(concat_ws(' ', e.title_ar, e.title_en, e.summary_ar, e.summary_en, d.name_ar, d.name_en, p.name_ar, p.name_en))) > 0)
  order by case when p_sort = 'price' then e.price_halalas end, s.starts_at nulls last, e.slug
$$;
-- A day of several services is held together, then each is confirmed by itself.
update settings set value = '6' where key = 'max_open_holds';

revoke execute on function door(text), by_day(text), places_needed(text, int, int), service_quote(uuid, int, int), days_free(bigint, int), hold_service(bigint, int, int, uuid), book_service(bigint, int, int, uuid, text[], text, jsonb) from public, anon, authenticated;
grant execute on function door(text), by_day(text), places_needed(text, int, int), service_quote(uuid, int, int), days_free(bigint, int) to anon, authenticated;
grant execute on function book_service(bigint, int, int, uuid, text[], text, jsonb) to authenticated;
