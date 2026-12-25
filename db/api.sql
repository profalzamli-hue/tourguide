-- Every read the app makes, by name. The browser can call these and the rule functions of the migrations, and send no SQL of its own.
-- They run with the caller's own rights (security invoker), so row-level security decides what each person sees.
-- Applied again whenever this file changes. To change a function's parameters, drop the old one here first.
create or replace function tr(p_lang text, ar text, en text) returns text language sql immutable set search_path = '' as $$ select case p_lang when 'en' then en else ar end $$;
create or replace function tr(p_lang text, ar text[], en text[]) returns text[] language sql immutable set search_path = '' as $$ select case p_lang when 'en' then en else ar end $$;

-- Everyone

create or replace function me() returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select p.id, full_name, locale, array(select role::text from user_roles r where r.user_id = p.id) as roles from profiles p where p.id = auth.uid()
) t $$;

create or replace function destination_list(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select slug, tr(p_lang, d.name_ar, d.name_en) name, tr(p_lang, d.summary_ar, d.summary_en) summary, elevation_m, elevation_source from destinations d order by sort
) t $$;

create or replace function experience_cards(p_lang text, p_text text, p_destination text, p_category text, p_language text, p_date date, p_party int, p_sort text, p_limit int) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select e.id, e.slug, e.scene, tr(p_lang, e.title_ar, e.title_en) title, tr(p_lang, e.summary_ar, e.summary_en) summary, e.category, tr(p_lang, d.name_ar, d.name_en) place, tr(p_lang, p.name_ar, p.name_en) provider,
    e.duration_min, e.price_halalas, e.price_unit, e.max_group, e.distance_m, e.climb_m, e.effort, e.languages, p.slug provider_slug, s.seats, s.next_at, p.license_number provider_licence, e.fit, r.n reviews, r.stars
  from search_experiences(p_text, p_destination, p_category, p_language, p_date, p_party, p_sort) with ordinality s(id, next_at, seats, n)
  join experiences e on e.id = s.id join destinations d on d.slug = e.destination join providers p on p.id = e.provider_id cross join lateral (select count(*)::int n, round(avg(x.stars), 1)::float stars from reviews x where x.experience_id = e.id and x.hidden_at is null) r order by s.n limit least(p_limit, 100)
) t $$;

create or replace function provider_cards(p_lang text, p_kind provider_kind, p_text text, p_destination text, p_language text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select p.id, p.slug, p.kind, tr(p_lang, p.name_ar, p.name_en) name, tr(p_lang, p.bio_ar, p.bio_en) bio, p.languages, p.specialties, tr(p_lang, d.name_ar, d.name_en) place, s.offers, s.from_halalas, p.is_demo
  from search_providers(p_kind, p_text, p_destination, p_language) with ordinality s(id, offers, from_halalas, n) join providers p on p.id = s.id join destinations d on d.slug = p.base_destination order by s.n
) t $$;

create or replace function experience_page(p_lang text, p_slug text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select e.*, tr(p_lang, e.title_ar, e.title_en) title, tr(p_lang, e.summary_ar, e.summary_en) summary, tr(p_lang, e.includes_ar, e.includes_en) includes, tr(p_lang, e.excludes_ar, e.excludes_en) excludes, tr(p_lang, e.meeting_ar, e.meeting_en) meeting, tr(p_lang, e.safety_ar, e.safety_en) safety, tr(p_lang, e.cancel_ar, e.cancel_en) cancel,
    tr(p_lang, d.name_ar, d.name_en) place, d.slug place_slug, tr(p_lang, p.name_ar, p.name_en) provider, p.slug provider_slug, p.kind provider_kind, p.is_demo provider_demo, p.license_number provider_licence, p.license_category provider_category, p.license_expires_on::text provider_expires, p.last_verified_at provider_checked, p.face provider_face, tr(p_lang, p.quote_ar, p.quote_en) provider_quote, tr(p_lang, p.known_ar, p.known_en) provider_known, p.since_year provider_since,
    tr(p_lang, e.steps_ar, e.steps_en) steps, tr(p_lang, e.prayer_ar, e.prayer_en) prayer, tr(p_lang, g.name_ar, g.name_en) lead, g.slug lead_slug
  from experiences e left join providers g on g.id = e.lead_id join destinations d on d.slug = e.destination join providers p on p.id = e.provider_id where e.slug = p_slug
) t $$;

drop function if exists open_times(uuid, int);
create or replace function open_times(p_experience uuid, p_party int, p_units int default 1) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select s.id, s.starts_at, y.n from slots s join experiences e on e.id = s.experience_id cross join lateral (select seats_left(s.id) n) y
  where s.experience_id = p_experience and s.starts_at > now() and y.n >= places_needed(e.price_unit, p_party, s.capacity) and (p_units <= 1 or days_free(s.id, p_units)) order by s.starts_at limit 60
) t $$;
-- The next times that are already full, so a date does not simply vanish.
create or replace function full_times(p_experience uuid, p_party int, p_units int default 1) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select s.id, s.starts_at from slots s join experiences e on e.id = s.experience_id
  where s.experience_id = p_experience and s.starts_at > now() and s.starts_at < now() + interval '45 days' and (seats_left(s.id) < places_needed(e.price_unit, p_party, s.capacity) or (p_units > 1 and not days_free(s.id, p_units))) order by s.starts_at limit 6
) t $$;
-- Trips whose provider also offers this service: the way from "choose a photographer" to a trip that can have one.
create or replace function extra_offers(p_lang text, p_kind text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select e.id, e.slug, e.scene, tr(p_lang, e.title_ar, e.title_en) title, e.category, tr(p_lang, d.name_ar, d.name_en) place, tr(p_lang, p.name_ar, p.name_en) provider, x.price_halalas extra_halalas, e.price_halalas, e.price_unit,
    (select min(s.starts_at) from slots s where s.experience_id = e.id and s.starts_at > now() and seats_left(s.id) > 0) next_at
  from extras x join experiences e on e.provider_id = x.provider_id and e.status = 'published' join providers p on p.id = e.provider_id join destinations d on d.slug = e.destination
  where x.kind = p_kind and x.is_on and is_live(p.id) and (e.lead_id is null or is_live(e.lead_id)) order by next_at nulls last, e.slug
) t $$;

-- Everything that can start on one day, in the order of its time: the shelf from which a day is put together.
create or replace function day_options(p_lang text, p_date date, p_party int) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select e.slug, e.scene, tr(p_lang, e.title_ar, e.title_en) title, e.category, door(e.category) door, tr(p_lang, d.name_ar, d.name_en) place, d.slug place_slug, tr(p_lang, p.name_ar, p.name_en) provider, e.price_unit, q.total_halalas, s.starts_at,
    case when by_day(e.price_unit) then null else s.starts_at + make_interval(mins => e.duration_min) end ends_at, y.n
  from slots s join experiences e on e.id = s.experience_id and e.status = 'published' and e.max_group >= p_party join providers p on p.id = e.provider_id join destinations d on d.slug = e.destination
    cross join lateral (select seats_left(s.id) n) y cross join lateral service_quote(e.id, p_party, 1) q
  where (s.starts_at at time zone 'Asia/Riyadh')::date = p_date and s.starts_at > now() and is_live(p.id) and (e.lead_id is null or is_live(e.lead_id)) and y.n >= places_needed(e.price_unit, p_party, s.capacity) order by s.starts_at, e.slug
) t $$;
-- The visitor's own plan, priced and checked by the server. A line that can no longer be booked comes back with ok = false.
create or replace function plan_lines(p_lang text, p_items jsonb, p_party int) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select i.n - 1 line, e.id, e.slug, e.scene, tr(p_lang, e.title_ar, e.title_en) title, e.category, tr(p_lang, d.name_ar, d.name_en) place, d.slug place_slug, tr(p_lang, p.name_ar, p.name_en) provider, e.price_unit, e.max_group, i.units, i.at starts_at,
    i.at + case when by_day(e.price_unit) then make_interval(days => i.units) else make_interval(mins => e.duration_min) end ends_at, s.id slot,
    s.id is not null and p_party <= e.max_group and seats_left(s.id) >= places_needed(e.price_unit, p_party, s.capacity) and (i.units = 1 or days_free(s.id, i.units)) ok, p_party > e.max_group too_many,
    case when p_party <= e.max_group then (select total_halalas from service_quote(e.id, p_party, i.units)) end service_halalas,
    coalesce((select jsonb_agg(jsonb_build_object('kind', x.kind, 'price_halalas', x.price_halalas, 'on', x.kind = any (i.kinds)) order by x.kind desc) from extras x where x.provider_id = p.id and x.is_on), '[]') extras
  from (select n, x ->> 'slug' slug, (x ->> 'at')::timestamptz at, case when by_day(y.price_unit) then least(greatest(coalesce((x ->> 'units')::int, 1), 1), 14) else 1 end units, array(select jsonb_array_elements_text(coalesce(x -> 'kinds', '[]'))) kinds
      from jsonb_array_elements(p_items) with ordinality a(x, n) join experiences y on y.slug = x ->> 'slug' where n <= 20) i
    join experiences e on e.slug = i.slug and e.status = 'published' join providers p on p.id = e.provider_id join destinations d on d.slug = e.destination left join slots s on s.experience_id = e.id and s.starts_at = i.at
  order by i.at, i.n
) t $$;

create or replace function current_policy() returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select tiers, approved_reference is not null approved from cancellation_policies where is_current
) t $$;

create or replace function provider_page(p_lang text, p_slug text, p_kind provider_kind) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select p.id, p.kind, tr(p_lang, p.name_ar, p.name_en) name, tr(p_lang, p.bio_ar, p.bio_en) bio, p.languages, p.specialties, tr(p_lang, d.name_ar, d.name_en) base, p.license_number, p.license_category, p.license_expires_on::text expires, p.last_verified_at, p.is_demo, is_live(p.id) live, p.face, tr(p_lang, p.quote_ar, p.quote_en) quote, tr(p_lang, p.known_ar, p.known_en) known, p.since_year
  from providers p join destinations d on d.slug = p.base_destination where p.slug = p_slug and p.kind = p_kind
) t $$;

create or replace function provider_offers(p_lang text, p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select e.id, e.slug, e.scene, tr(p_lang, e.title_ar, e.title_en) title, tr(p_lang, e.summary_ar, e.summary_en) summary, e.category, e.languages, tr(p_lang, d.name_ar, d.name_en) place, '' provider, e.duration_min, e.price_halalas, e.price_unit, e.max_group, e.distance_m, e.climb_m, e.effort,
    (select min(starts_at) from slots where experience_id = e.id and starts_at > now() and seats_left(id) > 0) next_at
  from experiences e join destinations d on d.slug = e.destination where e.provider_id = p_provider and e.status = 'published' order by e.slug
) t $$;

-- The ready-made demo people. Entering as one of them is a separate step.
create or replace function demo_list(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, tr(p_lang, name_ar, name_en) full_name, role from demo_accounts() order by id
) t $$;

-- The traveller

create or replace function my_application() returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select status, decision_reason, created_at from provider_applications where user_id = auth.uid() order by created_at desc limit 1
) t $$;

create or replace function my_trips(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select b.id, b.reference, case when b.status = 'pending_payment' and b.hold_expires_at <= now() then 'expired' else b.status::text end status, b.starts_at, b.ends_at, b.party, b.units, b.total_halalas, b.snapshot -> 'experience' ->> ('title_' || p_lang) title, b.snapshot -> 'experience' ->> 'category' category, b.snapshot -> 'seller' ->> ('name_' || p_lang) seller, b.cancelled_by, b.ends_at < now() as past from bookings b where b.user_id = auth.uid() order by b.starts_at
) t $$;

create or replace function my_trip(p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select b.*, case when b.status = 'pending_payment' and b.hold_expires_at <= now() then 'expired' else b.status::text end status, now() server_now, (select code from trip_codes c where c.booking_id = b.id) start_code, can_message(b) can_message,
    b.status = 'confirmed' and b.units = 1 and b.changes < (select value::text::int from settings where key = 'max_changes') and b.starts_at >= now() + make_interval(hours => (select value::text::int from settings where key = 'change_notice_hours')) can_move, coalesce((select slug from experiences e where e.id = b.experience_id), '') slug from bookings b where b.id = p_booking and b.user_id = auth.uid()
) t $$;

-- What else the traveller holds at that hour. Told, not refused: a person may book for others.
create or replace function my_clashes(p_lang text, p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select o.id, o.snapshot -> 'experience' ->> ('title_' || p_lang) title, o.starts_at from bookings b join bookings o on o.user_id = b.user_id and o.id <> b.id and o.starts_at < b.ends_at and o.ends_at > b.starts_at
  where b.id = p_booking and b.user_id = auth.uid() and not by_day(b.snapshot -> 'experience' ->> 'price_unit') and not by_day(o.snapshot -> 'experience' ->> 'price_unit') and (o.status in ('confirmed', 'in_progress') or (o.status = 'pending_payment' and o.hold_expires_at > now())) and not (array[b.snapshot -> 'experience' ->> 'category', o.snapshot -> 'experience' ->> 'category'] && array['gift', 'transfer']) order by o.starts_at
) t $$;
-- The same question before anything is held: what of mine happens at this time?
create or replace function slot_clashes(p_lang text, p_slot bigint) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select o.id, o.snapshot -> 'experience' ->> ('title_' || p_lang) title, o.starts_at from slots s join experiences e on e.id = s.experience_id join bookings o on o.user_id = auth.uid() and o.starts_at < s.starts_at + make_interval(mins => e.duration_min) and o.ends_at > s.starts_at
  where s.id = p_slot and auth.uid() is not null and not by_day(e.price_unit) and e.category not in ('gift', 'transfer') and not by_day(o.snapshot -> 'experience' ->> 'price_unit') and (o.snapshot -> 'experience' ->> 'category') not in ('gift', 'transfer')
    and (o.status in ('confirmed', 'in_progress') or (o.status = 'pending_payment' and o.hold_expires_at > now())) order by o.starts_at
) t $$;

create or replace function booking_history(p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, at, actor, event, details from booking_events where booking_id = p_booking order by id
) t $$;

create or replace function booking_payments(p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, status::text, amount_halalas from payments where booking_id = p_booking order by created_at
) t $$;

create or replace function booking_refunds(p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, status::text, reason, amount_halalas from refunds where booking_id = p_booking order by created_at
) t $$;

create or replace function other_times(p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select s.id, s.starts_at, seats_left(s.id) n from bookings b join slots s on s.experience_id = b.experience_id and s.id is distinct from b.slot_id
  where b.id = p_booking and b.user_id = auth.uid() and b.units = 1 and s.starts_at > now()
    and seats_left(s.id) >= places_needed(b.snapshot -> 'experience' ->> 'price_unit', b.party, s.capacity) order by s.starts_at limit 12
) t $$;

create or replace function trip_messages(p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, sender, body, at, sender_id = auth.uid() mine from (select * from messages where booking_id = p_booking order by id desc limit 200) m order by id
) t $$;

create or replace function notice_list(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select n.id, n.kind, n.booking_id, n.at, n.read_at is null fresh, b.user_id = auth.uid() mine, b.starts_at, b.snapshot -> 'experience' ->> ('title_' || p_lang) title
  from notices n join bookings b on b.id = n.booking_id where n.user_id = auth.uid() order by n.at desc, n.id desc limit 50
) t $$;

create or replace function fresh_notices() returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select (select count(*) from notices where user_id = auth.uid() and read_at is null)::int
    + (select count(*) from questions q where q.asker = auth.uid() and q.answered_at is not null and q.seen_at is null)::int + (select count(*) from questions q where q.answer is null and can_edit(q.provider_id))::int n
) t $$;

-- The guide or company office

create or replace function my_office(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select p.*, tr(p_lang, p.name_ar, p.name_en) name, tr(p_lang, d.name_ar, d.name_en) base, p.license_expires_on::text expires, p.license_expires_on - today_riyadh() days_left, is_live(p.id) live, can_edit(p.id) editor, is_owner(p.id) owner, o.registration_number cr
  from providers p join destinations d on d.slug = p.base_destination left join organizations o on o.provider_id = p.id where manages(p.id) order by p.owner_id = auth.uid() desc limit 1
) t $$;

create or replace function office_next(p_lang text, p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select s.id, s.starts_at, to_char(s.starts_at at time zone 'Asia/Riyadh', 'YYYY-MM-DD') d, s.capacity,
    s.capacity - (select coalesce(sum(seats), 0) from bookings b where b.slot_id = s.id and b.status in ('confirmed', 'in_progress', 'completed'))::int free,
    tr(p_lang, e.title_ar, e.title_en) title, tr(p_lang, g.name_ar, g.name_en) lead, tr(p_lang, p.name_ar, p.name_en) provider, e.provider_id, e.lead_id
  from slots s join experiences e on e.id = s.experience_id join providers p on p.id = e.provider_id left join providers g on g.id = e.lead_id
  where (e.provider_id = p_provider or e.lead_id = p_provider) and s.starts_at > now() order by s.starts_at limit 5
) t $$;

create or replace function office_month(p_lang text, p_provider uuid, p_month text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select s.id, s.starts_at, to_char(s.starts_at at time zone 'Asia/Riyadh', 'YYYY-MM-DD') d, s.capacity,
    s.capacity - (select coalesce(sum(seats), 0) from bookings b where b.slot_id = s.id and b.status in ('confirmed', 'in_progress', 'completed'))::int free,
    tr(p_lang, e.title_ar, e.title_en) title, tr(p_lang, g.name_ar, g.name_en) lead, tr(p_lang, p.name_ar, p.name_en) provider, e.provider_id, e.lead_id
  from slots s join experiences e on e.id = s.experience_id join providers p on p.id = e.provider_id left join providers g on g.id = e.lead_id
  where (e.provider_id = p_provider or e.lead_id = p_provider) and s.starts_at > now()
    and to_char(s.starts_at at time zone 'Asia/Riyadh', 'YYYY-MM') = p_month order by s.starts_at
) t $$;

create or replace function reminder_days() returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select max(x::text::int) max from settings, jsonb_array_elements(value) x where key = 'license_reminder_days'
) t $$;

create or replace function last_renewal(p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select status, new_expires_on::text new_date, decision_reason from license_renewals where provider_id = p_provider order by created_at desc limit 1
) t $$;

create or replace function guide_companies(p_lang text, p_guide uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select g.company_id, g.status, tr(p_lang, c.name_ar, c.name_en) name from company_guides g join providers c on c.id = g.company_id where g.guide_id = p_guide
) t $$;

create or replace function company_guide_list(p_lang text, p_company uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select g.guide_id, g.status, tr(p_lang, x.name_ar, x.name_en) name from company_guides g left join providers x on x.id = g.guide_id where g.company_id = p_company order by g.created_at
) t $$;

create or replace function free_guides(p_lang text, p_company uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, tr(p_lang, x.name_ar, x.name_en) name from providers x where kind = 'guide' and is_live(id) and not exists (select 1 from company_guides where company_id = p_company and guide_id = x.id) order by 2
) t $$;

create or replace function days_off(p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, starts_on::text a, ends_on::text b, reason from availability_exceptions where provider_id = p_provider and ends_on >= today_riyadh() order by starts_on
) t $$;

create or replace function weekly_rules(p_lang text, p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select r.id, r.weekday, to_char(r.start_time, 'HH24:MI') at, r.capacity, tr(p_lang, e.title_ar, e.title_en) title from availability_rules r join experiences e on e.id = r.experience_id where e.provider_id = p_provider order by 5, r.weekday, r.start_time
) t $$;

create or replace function office_offers(p_lang text, p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select e.id, e.slug, coalesce(v.content ->> ('title_' || p_lang), tr(p_lang, e.title_ar, e.title_en)) title, e.status::text, v.status open
  from experiences e left join experience_versions v on v.experience_id = e.id and v.status in ('draft', 'in_review', 'rejected') where e.provider_id = p_provider order by e.status = 'published' desc, 3
) t $$;

create or replace function office_bookings(p_lang text, p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select b.id, b.reference, b.status::text, b.starts_at, b.party, b.guest_name, b.provider_id, b.cancelled_by, b.cancel_reason, b.snapshot -> 'experience' ->> ('title_' || p_lang) title
  from bookings b where (b.provider_id = p_provider or b.lead_id = p_provider) and b.user_id <> auth.uid() order by b.status <> 'confirmed', b.starts_at limit 100
) t $$;

create or replace function office_booking(p_lang text, p_provider uuid, p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select b.id, b.reference, b.status::text, b.starts_at, b.ends_at, b.party, b.guest_name, b.units, b.request, b.provider_id, b.cancelled_by, b.cancel_reason, b.started_at, b.finished_at, may_write(b) can_message,
    b.snapshot -> 'experience' ->> ('title_' || p_lang) title, b.snapshot -> 'experience' ->> ('meeting_' || p_lang) meeting,
    b.status = 'confirmed' and now() between b.starts_at - make_interval(mins => (select value::text::int from settings where key = 'start_early_minutes')) and b.ends_at can_start,
    b.status = 'confirmed' and now() >= b.starts_at + make_interval(mins => (select value::text::int from settings where key = 'no_show_minutes')) can_mark
  from bookings b where b.id = p_booking and (b.provider_id = p_provider or b.lead_id = p_provider) and b.user_id <> auth.uid()
) t $$;

create or replace function open_invites(p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select code, can_edit, expires_at from organization_invites where provider_id = p_provider and expires_at > now() order by expires_at desc
) t $$;

create or replace function edit_experience(p_experience uuid, p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select e.status::text, e.scene, e.category, v.status open, v.reason, coalesce(v.content, experience_content(e)) c
  from experiences e left join experience_versions v on v.experience_id = e.id and v.status in ('draft', 'in_review', 'rejected') where e.id = p_experience and e.provider_id = p_provider
) t $$;

-- Sabr staff

create or replace function application_queue() returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, kind, display_name, created_at from provider_applications where status = 'submitted' order by created_at limit 100
) t $$;

create or replace function application_page(p_lang text, p_application uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select a.*, a.license_expires_on::text expires, p.full_name, tr(p_lang, d.name_ar, d.name_en) base from provider_applications a join profiles p on p.id = a.user_id join destinations d on d.slug = a.base_destination where a.id = p_application
) t $$;

create or replace function licence_list(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select p.id, p.kind, tr(p_lang, p.name_ar, p.name_en) name, p.license_expires_on::text expires, case when p.license_status = 'suspended' then 'suspended' when p.license_expires_on < today_riyadh() then 'expired' else 'verified' end state from providers p order by p.license_expires_on
) t $$;

create or replace function licence_page(p_lang text, p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select p.*, tr(p_lang, p.name_ar, p.name_en) name, p.license_expires_on::text expires, tr(p_lang, d.name_ar, d.name_en) base, case when p.license_status = 'suspended' then 'suspended' when p.license_expires_on < today_riyadh() then 'expired' else 'verified' end state from providers p join destinations d on d.slug = p.base_destination where p.id = p_provider
) t $$;

create or replace function recent_audit() returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select l.id, l.at, l.action, p.full_name as name from audit_log l left join profiles p on p.id = l.actor order by l.id desc limit 30
) t $$;

create or replace function content_queue(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select v.id, v.content ->> ('title_' || p_lang) title, v.version, tr(p_lang, p.name_ar, p.name_en) name from experience_versions v join experiences e on e.id = v.experience_id join providers p on p.id = e.provider_id where v.status = 'in_review' order by v.updated_at
) t $$;

create or replace function content_page(p_lang text, p_version uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select v.version, v.status, v.reason, v.content c, o.content old, tr(p_lang, p.name_ar, p.name_en) provider
  from experience_versions v join experiences e on e.id = v.experience_id join providers p on p.id = e.provider_id left join experience_versions o on o.experience_id = e.id and o.status = 'published' and o.id <> v.id where v.id = p_version
) t $$;

create or replace function name_list(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id::text, tr(p_lang, p.name_ar, p.name_en) name from providers p union all select slug, tr(p_lang, d.name_ar, d.name_en) from destinations d
) t $$;

create or replace function renewal_queue(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select r.id, r.new_expires_on::text new_date, tr(p_lang, p.name_ar, p.name_en) name from license_renewals r join providers p on p.id = r.provider_id where r.status = 'submitted' order by r.created_at
) t $$;

create or replace function renewal_page(p_lang text, p_renewal uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select r.status::text, r.new_expires_on::text new_date, r.created_at, p.kind, tr(p_lang, p.name_ar, p.name_en) name, p.license_number, p.license_category, p.license_expires_on::text expires from license_renewals r join providers p on p.id = r.provider_id where r.id = p_renewal
) t $$;

create or replace function booking_problems(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select b.id, b.reference, b.snapshot -> 'experience' ->> ('title_' || p_lang) title, case when b.status = 'confirmed' and b.ends_at < now() then 'not_started' when exists (select 1 from payments p where p.booking_id = b.id and p.status = 'reconciliation_required') then 'money' else 'licence' end why from bookings b
  where (b.status = 'confirmed' and b.starts_at > now() and not (is_live(b.provider_id) and (b.lead_id is null or is_live(b.lead_id)))) or (b.status = 'confirmed' and b.ends_at < now()) or exists (select 1 from payments p where p.booking_id = b.id and p.status = 'reconciliation_required') order by b.starts_at
) t $$;

create or replace function gate_list(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select key, tr(p_lang, g.title_ar, g.title_en) title, approved_reference from launch_gates g order by sort
) t $$;

-- Added services and jobs
create or replace function extra_list(p_experience uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select x.kind, x.price_halalas from experiences e join extras x on x.provider_id = e.provider_id and x.is_on where e.id = p_experience order by x.kind desc
) t $$;

create or replace function office_extras(p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select kind, price_halalas, is_on from extras where provider_id = p_provider
) t $$;

create or replace function trip_extras(p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, kind, price_halalas, hotel, done_at, declined_at, declined_why from booking_extras where booking_id = p_booking order by kind desc
) t $$;

create or replace function opening_list(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, tr(p_lang, title_ar, title_en) title, is_open from openings order by sort
) t $$;

create or replace function my_job(p_opening text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select status, note, created_at from job_applications where opening_id = p_opening and user_id = auth.uid() order by created_at desc limit 1
) t $$;

create or replace function job_queue(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select j.id, j.own_service, j.opening_id <> 'support' partner, p.full_name, tr(p_lang, o.title_ar, o.title_en) title, tr(p_lang, d.name_ar, d.name_en) base, j.languages, j.about, j.created_at
  from job_applications j join profiles p on p.id = j.user_id join openings o on o.id = j.opening_id join destinations d on d.slug = j.base_destination where j.status = 'submitted' order by j.created_at limit 100
) t $$;

create or replace function my_invest() returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select status, note, created_at from invest_requests where user_id = auth.uid() order by created_at desc limit 1
) t $$;

create or replace function invest_queue(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select r.id, p.full_name, r.field, r.stage, tr(p_lang, d.name_ar, d.name_en) place, r.about, r.created_at
  from invest_requests r join profiles p on p.id = r.user_id join destinations d on d.slug = r.place where r.status = 'submitted' order by r.created_at limit 100
) t $$;

-- Direct edits a person may make to their own rows; column grants and policies still apply.
create or replace function set_language(p_lang text) returns void language sql set search_path = public as $$ update profiles set locale = p_lang where id = auth.uid() $$;
create or replace function save_profile(p_name text, p_lang text) returns void language sql set search_path = public as $$ update profiles set full_name = p_name, locale = p_lang where id = auth.uid() $$;
create or replace function save_office(p_provider uuid, p_bio_ar text, p_bio_en text, p_specialties text[]) returns void language sql set search_path = public as $$
  update providers set bio_ar = p_bio_ar, bio_en = p_bio_en, specialties = p_specialties where id = p_provider $$;
drop function if exists send_application(provider_kind, text, text, text, date, text, text[], text, text);
create or replace function send_application(p_kind provider_kind, p_name text, p_license text, p_category text, p_expires date, p_registration text, p_languages text[], p_base text, p_bio text, p_own boolean default false) returns void language plpgsql set search_path = public as $$
begin
  if p_own is not true then raise exception 'own_service'; end if;
  insert into provider_applications (kind, display_name, license_number, license_category, license_expires_on, registration_number, languages, base_destination, bio, own_service)
  values (p_kind, p_name, p_license, p_category, p_expires, p_registration, p_languages, p_base, p_bio, true);
end $$;

-- The guest charter: permission for pictures, the health note, and urgent reports
create or replace function trip_care(p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select (select to_jsonb(n.items) from care_notes n where n.booking_id = p_booking) items, (select value::text::int from settings where key = 'care_hours_after') hours,
    (select to_jsonb(c) || jsonb_build_object('remove_by', c.withdrawn_at + make_interval(hours => (select value::text::int from settings where key = 'photo_remove_hours')), 'until', c.agreed_at + make_interval(days => c.days), 'over', c.agreed_at + make_interval(days => c.days) < now()) from photo_consents c where c.booking_id = p_booking) photo,
    exists (select 1 from quiet_bookings q where q.booking_id = p_booking) quiet
) t $$;

create or replace function my_reports(p_booking uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select id, kind, note, status, answer, at from urgent_reports where booking_id = p_booking and sender = auth.uid() order by at desc
) t $$;

create or replace function report_queue(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select r.id, r.kind, r.note, r.status, r.answer, r.side, r.at, b.reference, b.snapshot -> 'experience' ->> ('title_' || p_lang) title, exists (select 1 from quiet_bookings q where q.booking_id = r.booking_id) quiet
  from urgent_reports r join bookings b on b.id = r.booking_id where r.status <> 'closed' and has_role('admin', 'super_admin') order by r.status <> 'open', r.kind not in ('danger', 'hurt', 'harassment'), r.at limit 100
) t $$;

-- Reviews and questions
create or replace function public_reviews(p_experience uuid, p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select r.id, r.stars, r.body, r.at, r.reply, count(*) over ()::int n, round(avg(r.stars) over (), 1)::float mean from reviews r
  where r.hidden_at is null and (r.experience_id = p_experience or r.provider_id = p_provider) order by r.at desc limit 60
) t $$;
create or replace function review_queue(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select r.id, r.stars, r.body, r.at, r.reply, tr(p_lang, e.title_ar, e.title_en) title from reviews r join experiences e on e.id = r.experience_id where r.hidden_at is null and has_role('admin', 'super_admin') order by r.at desc limit 30
) t $$;
create or replace function my_questions(p_lang text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select q.id, q.body, q.at, q.answer, q.answered_at, q.answered_at is not null and q.seen_at is null fresh, e.slug, tr(p_lang, e.title_ar, e.title_en) title, tr(p_lang, p.name_ar, p.name_en) provider
  from questions q join experiences e on e.id = q.experience_id join providers p on p.id = q.provider_id where q.asker = auth.uid() order by q.at desc limit 50
) t $$;
create or replace function office_questions(p_lang text, p_provider uuid) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select q.id, q.body, q.at, q.answer, q.answered_at, tr(p_lang, e.title_ar, e.title_en) title from questions q join experiences e on e.id = q.experience_id
  where q.provider_id = p_provider and can_edit(p_provider) order by q.answer is not null, q.at desc limit 60
) t $$;

revoke execute on function demo_list(text), trip_care(uuid), my_reports(uuid), report_queue(text), public_reviews(uuid, uuid), review_queue(text), my_questions(text), office_questions(text, uuid),
  me(),
  destination_list(text),
  experience_cards(text, text, text, text, text, date, int, text, int),
  provider_cards(text, provider_kind, text, text, text),
  experience_page(text, text),
  open_times(uuid, int, int),
  full_times(uuid, int, int),
  slot_clashes(text, bigint),
  extra_offers(text, text),
  day_options(text, date, int),
  plan_lines(text, jsonb, int),
  current_policy(),
  provider_page(text, text, provider_kind),
  provider_offers(text, uuid),
  my_application(),
  my_trips(text),
  my_trip(uuid),
  extra_list(uuid),
  office_extras(uuid),
  trip_extras(uuid),
  opening_list(text),
  my_job(text),
  job_queue(text),
  my_invest(),
  invest_queue(text),
  other_times(uuid),
  trip_messages(uuid),
  notice_list(text),
  fresh_notices(),
  office_booking(text, uuid, uuid),
  my_clashes(text, uuid),
  booking_history(uuid),
  booking_payments(uuid),
  booking_refunds(uuid),
  my_office(text),
  office_next(text, uuid),
  office_month(text, uuid, text),
  reminder_days(),
  last_renewal(uuid),
  guide_companies(text, uuid),
  company_guide_list(text, uuid),
  free_guides(text, uuid),
  days_off(uuid),
  weekly_rules(text, uuid),
  office_offers(text, uuid),
  office_bookings(text, uuid),
  open_invites(uuid),
  edit_experience(uuid, uuid),
  application_queue(),
  application_page(text, uuid),
  licence_list(text),
  licence_page(text, uuid),
  recent_audit(),
  content_queue(text),
  content_page(text, uuid),
  name_list(text),
  renewal_queue(text),
  renewal_page(text, uuid),
  booking_problems(text),
  gate_list(text),
  tr(text, text, text),
  tr(text, text[], text[]),
  set_language(text),
  save_profile(text, text),
  save_office(uuid, text, text, text[]),
  send_application(provider_kind, text, text, text, date, text, text[], text, text, boolean) from public;

grant execute on function public_reviews(uuid, uuid), demo_list(text), extra_list(uuid), opening_list(text), me(), destination_list(text), experience_cards(text, text, text, text, text, date, int, text, int), provider_cards(text, provider_kind, text, text, text), experience_page(text, text), open_times(uuid, int, int), full_times(uuid, int, int), extra_offers(text, text), day_options(text, date, int), plan_lines(text, jsonb, int), current_policy(), provider_page(text, text, provider_kind), provider_offers(text, uuid), tr(text, text, text), tr(text, text[], text[]) to anon;

grant execute on function demo_list(text), trip_care(uuid), my_reports(uuid), report_queue(text), public_reviews(uuid, uuid), review_queue(text), my_questions(text), office_questions(text, uuid), me(),
  destination_list(text),
  experience_cards(text, text, text, text, text, date, int, text, int),
  provider_cards(text, provider_kind, text, text, text),
  experience_page(text, text),
  open_times(uuid, int, int),
  full_times(uuid, int, int),
  slot_clashes(text, bigint),
  extra_offers(text, text),
  day_options(text, date, int),
  plan_lines(text, jsonb, int),
  current_policy(),
  provider_page(text, text, provider_kind),
  provider_offers(text, uuid),
  my_application(),
  my_trips(text),
  my_trip(uuid),
  extra_list(uuid),
  office_extras(uuid),
  trip_extras(uuid),
  opening_list(text),
  my_job(text),
  job_queue(text),
  my_invest(),
  invest_queue(text),
  other_times(uuid),
  trip_messages(uuid),
  notice_list(text),
  fresh_notices(),
  office_booking(text, uuid, uuid),
  my_clashes(text, uuid),
  booking_history(uuid),
  booking_payments(uuid),
  booking_refunds(uuid),
  my_office(text),
  office_next(text, uuid),
  office_month(text, uuid, text),
  reminder_days(),
  last_renewal(uuid),
  guide_companies(text, uuid),
  company_guide_list(text, uuid),
  free_guides(text, uuid),
  days_off(uuid),
  weekly_rules(text, uuid),
  office_offers(text, uuid),
  office_bookings(text, uuid),
  open_invites(uuid),
  edit_experience(uuid, uuid),
  application_queue(),
  application_page(text, uuid),
  licence_list(text),
  licence_page(text, uuid),
  recent_audit(),
  content_queue(text),
  content_page(text, uuid),
  name_list(text),
  renewal_queue(text),
  renewal_page(text, uuid),
  booking_problems(text),
  gate_list(text),
  tr(text, text, text),
  tr(text, text[], text[]),
  set_language(text),
  save_profile(text, text),
  save_office(uuid, text, text, text[]),
  send_application(provider_kind, text, text, text, date, text, text[], text, text, boolean) to authenticated;
