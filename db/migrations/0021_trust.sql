-- What a visitor needs before trusting a stranger with a day: who the guide is, what will happen, where to stand, what others found, and an answer to a question.

-- 1. The guide as a person. The picture is only ever put there by the person themselves, with their agreement, and leaves the moment they say so.
alter table providers
  add column quote_ar text not null default '' check (char_length(quote_ar) <= 160), add column quote_en text not null default '' check (char_length(quote_en) <= 160),
  add column known_ar text not null default '' check (char_length(known_ar) <= 120), add column known_en text not null default '' check (char_length(known_en) <= 120),
  add column since_year int check (since_year between 1960 and 2100),
  add column face text check (face ~ '^data:image/(webp|jpeg);base64,[A-Za-z0-9+/=]+$' and char_length(face) <= 90000), add column face_agreed_at timestamptz,
  add check (face is null or face_agreed_at is not null);
create function save_person(provider uuid, quote_ar text, quote_en text, known_ar text, known_en text, since_year int, face text, agree boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_edit(provider) then raise exception 'not_authorized'; end if;
  if save_person.face <> '' and agree is not true then raise exception 'face_agree'; end if; -- null keeps the picture, '' removes it
  update public.providers p set quote_ar = btrim(coalesce(save_person.quote_ar, '')), quote_en = btrim(coalesce(save_person.quote_en, '')), known_ar = btrim(coalesce(save_person.known_ar, '')), known_en = btrim(coalesce(save_person.known_en, '')), since_year = save_person.since_year,
    face = case when save_person.face is null then p.face else nullif(save_person.face, '') end, face_agreed_at = case when save_person.face is null then p.face_agreed_at when save_person.face = '' then null else now() end
  where p.id = provider;
  if save_person.face is not null then perform public.log_event(case when save_person.face = '' then 'face.removed' else 'face.added' end, 'provider', provider); end if;
end $$;

-- 2. The trip itself, step by step, and whom it suits. Part of the reviewed content, like the rest of the page.
alter table experiences
  add column steps_ar text[] not null default '{}' check (cardinality(steps_ar) <= 6), add column steps_en text[] not null default '{}' check (cardinality(steps_en) <= 6),
  add column fit text[] not null default '{}' check (fit <@ array['children', 'elders', 'wheelchair', 'private']),
  add column drive_min int check (drive_min between 0 and 600),
  add column prayer_ar text not null default '' check (char_length(prayer_ar) <= 160), add column prayer_en text not null default '' check (char_length(prayer_en) <= 160),
  add check (cardinality(steps_ar) = cardinality(steps_en));
create or replace function apply_content(exp uuid, c jsonb) returns void language sql security definer set search_path = '' as $$
  update public.experiences e set (destination, category, scene, title_ar, title_en, summary_ar, summary_en, includes_ar, includes_en, excludes_ar, excludes_en,
      meeting_ar, meeting_en, safety_ar, safety_en, cancel_ar, cancel_en, languages, duration_min, effort, price_halalas, price_unit, max_group, lead_id, distance_m, climb_m, steps_ar, steps_en, fit, drive_min, prayer_ar, prayer_en)
    = (select n.destination, n.category, n.scene, n.title_ar, n.title_en, n.summary_ar, n.summary_en, n.includes_ar, n.includes_en, n.excludes_ar, n.excludes_en,
      n.meeting_ar, n.meeting_en, n.safety_ar, n.safety_en, n.cancel_ar, n.cancel_en, n.languages, n.duration_min, n.effort, n.price_halalas, n.price_unit, n.max_group, n.lead_id, n.distance_m, n.climb_m, n.steps_ar, n.steps_en, n.fit, n.drive_min, n.prayer_ar, n.prayer_en
      from jsonb_populate_record(e, c) n)
  where e.id = exp
$$;

-- A new draft may leave the new parts out.
create or replace function save_experience(exp uuid, provider uuid, c jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare e public.experiences; v public.experience_versions; id uuid := exp;
begin
  -- The cancellation text is a platform policy awaiting legal review, not the provider's to write.
  c := (c - array['id', 'slug', 'provider_id', 'status', 'is_demo'])
    || jsonb_build_object('cancel_ar', 'تُعرض هنا سياسة الإلغاء المعتمدة بعد مراجعتها نظاميًا.', 'cancel_en', 'The approved cancellation policy will appear here after legal review.');
  if exp is null then
    if not public.can_edit(provider) then raise exception 'not_authorized'; end if;
    perform public.check_content(provider, c);
    id := gen_random_uuid();
    e := jsonb_populate_record(null::public.experiences, '{"steps_ar": [], "steps_en": [], "fit": [], "prayer_ar": "", "prayer_en": ""}'::jsonb || c || jsonb_build_object('id', id, 'slug', 'e-' || left(id::text, 8), 'provider_id', provider,
      'status', 'draft', 'is_demo', (select is_demo from public.providers p where p.id = provider)));
    insert into public.experiences select (e).*;
    insert into public.experience_versions (experience_id, version, content) values (id, 1, public.experience_content(e));
  else
    e := public.editable_experience(exp);
    c := public.experience_content(e) || c;
    perform public.check_content(e.provider_id, c);
    select * into v from public.experience_versions where experience_id = exp and status in ('draft', 'in_review', 'rejected') for update;
    if v.status = 'in_review' then raise exception 'in_review'; end if;
    perform jsonb_populate_record(e, c); -- wrong types fail here, not at approval
    if v.id is null then
      insert into public.experience_versions (experience_id, version, content)
        select exp, max(version) + 1, c from public.experience_versions where experience_id = exp;
    else
      update public.experience_versions set content = c, status = 'draft', reason = null, updated_at = now() where experience_versions.id = v.id;
    end if;
    if not exists (select 1 from public.experience_versions where experience_id = exp and status = 'published') then
      perform public.apply_content(exp, c); perform public.rebuild_slots(exp);
    end if;
  end if;
  return id;
end $$;

-- 3. The exact meeting place. Kept out of the public page: only those who are part of a confirmed booking read it.
create table meeting_points (
  experience_id uuid primary key references experiences,
  place_ar text not null check (char_length(place_ar) between 3 and 300), place_en text not null check (char_length(place_en) between 3 and 300),
  lat numeric(8, 5) check (lat between 15 and 33), lng numeric(8, 5) check (lng between 34 and 56),
  updated_at timestamptz not null default now(), check ((lat is null) = (lng is null))
);
alter table meeting_points enable row level security;
revoke all on meeting_points from anon, authenticated;
create function save_meeting(exp uuid, place_ar text, place_en text, lat numeric, lng numeric) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.experiences e where e.id = exp and public.can_edit(e.provider_id)) then raise exception 'not_authorized'; end if;
  if (lat is null) <> (lng is null) or lat not between 15 and 33 or lng not between 34 and 56 then raise exception 'map_point'; end if;
  insert into public.meeting_points values (exp, btrim(save_meeting.place_ar), btrim(save_meeting.place_en), round(save_meeting.lat, 5), round(save_meeting.lng, 5), now())
    on conflict (experience_id) do update set place_ar = excluded.place_ar, place_en = excluded.place_en, lat = excluded.lat, lng = excluded.lng, updated_at = now();
end $$;
create function trip_meeting(p_booking uuid) returns setof jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('place_ar', m.place_ar, 'place_en', m.place_en, 'lat', m.lat, 'lng', m.lng) from public.bookings b join public.meeting_points m on m.experience_id = b.experience_id
  where b.id = p_booking and b.status in ('confirmed', 'in_progress') and (b.user_id = auth.uid() or public.runs(b)) $$;
create function edit_meeting(p_experience uuid) returns setof jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(m) from public.meeting_points m join public.experiences e on e.id = m.experience_id where m.experience_id = p_experience and public.manages(e.provider_id) $$;

-- 4. Reviews: one for each finished trip, by the person who booked it, good or bad. The provider may answer once and can remove nothing.
create table reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references bookings,
  experience_id uuid not null references experiences, provider_id uuid not null references providers, author uuid not null references profiles,
  stars int not null check (stars between 1 and 5), body text not null default '' check (char_length(body) <= 600),
  at timestamptz not null default now(),
  reply text check (char_length(reply) between 2 and 600), replied_at timestamptz,
  hidden_at timestamptz, hidden_why text, check ((hidden_at is null) = (hidden_why is null))
);
create index on reviews (experience_id) where hidden_at is null; create index on reviews (provider_id) where hidden_at is null;
alter table reviews enable row level security;
revoke all on reviews from anon, authenticated;
grant select (id, experience_id, provider_id, stars, body, at, reply, replied_at, hidden_at) on reviews to anon, authenticated; -- never who wrote it or which booking
create policy shown on reviews for select to anon, authenticated using (hidden_at is null and is_live(provider_id));
create policy staff on reviews for select to authenticated using ((select has_role('admin', 'super_admin')));
create function leave_review(booking uuid, stars int, body text) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  select * into b from public.bookings x where x.id = booking and x.user_id = auth.uid();
  if b.id is null then raise exception 'not_found'; end if;
  if b.status <> 'completed' then raise exception 'not_now'; end if;
  if public.manages(b.provider_id) then raise exception 'own_review'; end if; -- nobody marks their own service
  if stars is null or stars not between 1 and 5 then raise exception 'stars_required'; end if;
  if exists (select 1 from public.reviews r where r.booking_id = b.id) then raise exception 'already_reviewed'; end if;
  insert into public.reviews (booking_id, experience_id, provider_id, author, stars, body) values (b.id, b.experience_id, b.provider_id, b.user_id, leave_review.stars, left(btrim(coalesce(leave_review.body, '')), 600));
end $$;
create function my_review(p_booking uuid) returns setof jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('stars', r.stars, 'body', r.body, 'reply', r.reply, 'hidden', r.hidden_at is not null, 'why', r.hidden_why) from public.reviews r where r.booking_id = p_booking and r.author = auth.uid() $$;
create function reply_review(review uuid, reply text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if char_length(btrim(coalesce(reply, ''))) < 2 then raise exception 'message_length'; end if;
  update public.reviews r set reply = left(btrim(reply_review.reply), 600), replied_at = now() where r.id = review and r.reply is null and r.hidden_at is null and public.can_edit(r.provider_id);
  if not found then raise exception 'not_found'; end if;
end $$;
-- Only for insults, private details and the like, with a reason that is kept. Not for a low mark.
create function hide_review(review uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role('admin', 'super_admin') then raise exception 'not_authorized'; end if;
  if char_length(btrim(coalesce(why, ''))) < 3 then raise exception 'reason_required'; end if;
  update public.reviews r set hidden_at = now(), hidden_why = btrim(why) where r.id = review and r.hidden_at is null;
  if not found then raise exception 'not_found'; end if;
  perform public.log_event('review.hidden', 'review', review, jsonb_build_object('why', btrim(why)));
end $$;

-- 5. A question before booking. Between the visitor and that provider only.
insert into settings values ('questions_per_hour', '6');
create table questions (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid not null references experiences, provider_id uuid not null references providers, asker uuid not null references profiles,
  body text not null check (char_length(body) between 5 and 500), at timestamptz not null default now(),
  answer text check (char_length(answer) between 2 and 800), answered_at timestamptz, seen_at timestamptz,
  check ((answer is null) = (answered_at is null))
);
create index on questions (provider_id, at); create index on questions (asker, at);
alter table questions enable row level security;
revoke all on questions from anon, authenticated;
grant select (id, experience_id, provider_id, body, at, answer, answered_at, seen_at, asker) on questions to authenticated;
create policy parties on questions for select to authenticated using (asker = (select auth.uid()) or can_edit(provider_id));
create function ask_question(exp uuid, body text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); p uuid;
begin
  if not exists (select 1 from public.profiles x where x.id = me and x.is_active) then raise exception 'not_authorized'; end if;
  select e.provider_id into p from public.experiences e where e.id = exp and e.status = 'published' and public.is_live(e.provider_id);
  if p is null then raise exception 'not_found'; end if;
  if char_length(btrim(coalesce(body, ''))) not between 5 and 500 then raise exception 'question_length'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 21));
  if (select count(*) from public.questions q where q.asker = me and q.at > now() - interval '1 hour') >= public.setting('questions_per_hour') then raise exception 'too_many_messages'; end if;
  insert into public.questions (experience_id, provider_id, asker, body) values (exp, p, me, btrim(ask_question.body));
end $$;
create function answer_question(question uuid, answer text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if char_length(btrim(coalesce(answer, ''))) not between 2 and 800 then raise exception 'message_length'; end if;
  update public.questions q set answer = btrim(answer_question.answer), answered_at = now() where q.id = question and q.answer is null and public.can_edit(q.provider_id);
  if not found then raise exception 'not_found'; end if;
end $$;
create function see_answers() returns void language sql security definer set search_path = '' as $$ update public.questions q set seen_at = now() where q.asker = auth.uid() and q.answered_at is not null and q.seen_at is null $$;

-- 6. How far visitors get. A number for each step and day: no person, no device, no address.
create table step_counts (day date not null, step text not null check (step in ('open', 'date', 'checkout')), lang text not null check (lang in ('ar', 'en')), n int not null default 0, primary key (day, step, lang));
alter table step_counts enable row level security;
revoke all on step_counts from anon, authenticated;
create function count_step(step text, lang text) returns void language sql security definer set search_path = '' as $$
  insert into public.step_counts (day, step, lang, n) values (public.today_riyadh(), step, lang, 1) on conflict (day, step, lang) do update set n = public.step_counts.n + 1 $$;
create function funnel(p_days int) returns setof jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('open', coalesce(sum(n) filter (where step = 'open'), 0), 'date', coalesce(sum(n) filter (where step = 'date'), 0), 'checkout', coalesce(sum(n) filter (where step = 'checkout'), 0), 'english', coalesce(sum(n) filter (where step = 'open' and lang = 'en'), 0),
    'booked', (select count(*) from public.booking_events v where v.event = 'confirmed' and v.at > now() - make_interval(days => p_days)), 'done', (select count(*) from public.booking_events v where v.event = 'finished' and v.at > now() - make_interval(days => p_days)))
  from public.step_counts c where c.day > public.today_riyadh() - p_days and public.has_role('admin', 'super_admin') having public.has_role('admin', 'super_admin') $$;

revoke execute on function save_person(uuid, text, text, text, text, int, text, boolean), save_meeting(uuid, text, text, numeric, numeric), trip_meeting(uuid), edit_meeting(uuid), leave_review(uuid, int, text), my_review(uuid), reply_review(uuid, text), hide_review(uuid, text), ask_question(uuid, text), answer_question(uuid, text), see_answers(), count_step(text, text), funnel(int) from public, anon;
grant execute on function save_person(uuid, text, text, text, text, int, text, boolean), save_meeting(uuid, text, text, numeric, numeric), trip_meeting(uuid), edit_meeting(uuid), leave_review(uuid, int, text), my_review(uuid), reply_review(uuid, text), hide_review(uuid, text), ask_question(uuid, text), answer_question(uuid, text), see_answers(), count_step(text, text), funnel(int) to authenticated;
grant execute on function count_step(text, text) to anon;
