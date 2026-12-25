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
-- Demo content for migration 0021. Every person, place to meet and time here is made up, and the pages say so.
update experiences set steps_ar = array['لقاء وقهوة سعودية، 20 دقيقة', 'مشي هادئ بين الأحياء القديمة، ساعة ونصف', 'وقفة عند البيوت الطينية، 40 دقيقة', 'السوق ثم الوداع، 30 دقيقة']::text[], steps_en = array['Meet over Saudi coffee, 20 minutes', 'A slow walk through the old quarters, an hour and a half', 'A stop at the mud houses, 40 minutes', 'The market, then goodbye, 30 minutes']::text[], fit = array['children', 'elders']::text[], drive_min = 0, prayer_ar = 'مسجد قريب في منتصف الجولة.', prayer_en = 'A mosque is near the middle of the walk.' where slug = 'old-abha-morning' and is_demo;
update experiences set steps_ar = array['لقاء عند مدخل القرية، 10 دقائق', 'صعود الدرج بين الحصون، ساعة', 'البيوت من الداخل ونقش القط، ساعة', 'قهوة على المطل، 20 دقيقة']::text[], steps_en = array['Meet at the village entrance, 10 minutes', 'Up the steps between the towers, an hour', 'Inside the houses and the Qatt patterns, an hour', 'Coffee at the viewpoint, 20 minutes']::text[], fit = array['children']::text[], drive_min = 60, prayer_ar = 'مصلى عند مدخل القرية.', prayer_en = 'A prayer room is at the village entrance.' where slug = 'stone-houses' and is_demo;
update experiences set steps_ar = array['لقاء عند السوق، 10 دقائق', 'الأروقة وأهل الحِرف، ساعة', 'البهارات والعسل، 50 دقيقة']::text[], steps_en = array['Meet at the market, 10 minutes', 'The aisles and the makers, an hour', 'Spices and honey, 50 minutes']::text[], fit = array['children', 'elders']::text[], drive_min = 30, prayer_ar = 'مسجد السوق على الطريق.', prayer_en = 'The market mosque is on the way.' where slug = 'khamis-market' and is_demo;
update experiences set steps_ar = array['لقاء عند بوابة السوق، 10 دقائق', 'جولة بين الباعة، ساعة وربع', 'تذوّق واختيار ما تحمله معك، 35 دقيقة']::text[], steps_en = array['Meet at the market gate, 10 minutes', 'Among the sellers, an hour and a quarter', 'Taste, and choose what to take home, 35 minutes']::text[], fit = array['children', 'elders']::text[], drive_min = 0, prayer_ar = 'مسجد السوق على الطريق.', prayer_en = 'The market mosque is on the way.' where slug = 'tuesday-market' and is_demo;
update experiences set steps_ar = array['لقاء عند مدخل القرية، 10 دقائق', 'المتحف مع الراوية، 50 دقيقة', 'أسئلة وقهوة، 30 دقيقة']::text[], steps_en = array['Meet at the village entrance, 10 minutes', 'The museum with the storyteller, 50 minutes', 'Questions and coffee, 30 minutes']::text[], fit = array['children', 'elders']::text[], drive_min = 60, prayer_ar = 'مصلى عند مدخل القرية.', prayer_en = 'A prayer room is at the village entrance.' where slug = 'village-museum' and is_demo;
update experiences set steps_ar = array['تعارف وقصة القط، 20 دقيقة', 'اختيار النقش والألوان، 25 دقيقة', 'ترسم لوحتك بيدك، ساعة وربع']::text[], steps_en = array['Introductions and the story of Qatt, 20 minutes', 'Choose your pattern and colours, 25 minutes', 'Paint your own panel, an hour and a quarter']::text[], fit = array['children', 'elders', 'wheelchair']::text[], drive_min = 60, prayer_ar = 'مكان للصلاة في البيت.', prayer_en = 'There is a place to pray in the house.' where slug = 'qatt-workshop' and is_demo;
update experiences set steps_ar = array['استقبال وقهوة، 20 دقيقة', 'المائدة العسيرية، ساعة', 'حديث بعد العشاء، 40 دقيقة']::text[], steps_en = array['Welcome and coffee, 20 minutes', 'The Asiri table, an hour', 'Talk after dinner, 40 minutes']::text[], fit = array['children', 'elders', 'wheelchair']::text[], drive_min = 0, prayer_ar = 'مكان للصلاة في الموقع.', prayer_en = 'There is a place to pray on site.' where slug = 'asiri-dinner' and is_demo;
update experiences set steps_ar = array['استقبال وقهوة، 20 دقيقة', 'ترى كيف يُعدّ الطعام، 40 دقيقة', 'الغداء معًا، ساعة ونصف']::text[], steps_en = array['Welcome and coffee, 20 minutes', 'See how the food is made, 40 minutes', 'Lunch together, an hour and a half']::text[], fit = array['children', 'elders', 'wheelchair']::text[], drive_min = 0, prayer_ar = 'مكان للصلاة في الموقع.', prayer_en = 'There is a place to pray on site.' where slug = 'asiri-table' and is_demo;
update experiences set steps_ar = array['تعارف في المطبخ، 15 دقيقة', 'تعجن وتطبخ مع أهل البيت، ساعة وربع', 'تأكلون ما أعددتم، ساعة']::text[], steps_en = array['Meet in the kitchen, 15 minutes', 'Knead and cook with the family, an hour and a quarter', 'Eat what you made, an hour']::text[], fit = array['children', 'elders']::text[], drive_min = 60, prayer_ar = 'مكان للصلاة في البيت.', prayer_en = 'There is a place to pray in the house.' where slug = 'cook-with-family' and is_demo;
update experiences set steps_ar = array['لقاء عند المطل، 10 دقائق', 'الفطور والخبز الساخن، 45 دقيقة', 'مشي قصير للصور، 20 دقيقة']::text[], steps_en = array['Meet at the viewpoint, 10 minutes', 'Breakfast and hot bread, 45 minutes', 'A short walk for photos, 20 minutes']::text[], fit = array['children', 'elders']::text[], drive_min = 30, prayer_ar = '', prayer_en = '' where slug = 'highland-breakfast' and is_demo;
update experiences set steps_ar = array['لقاء وفحص الأحذية والماء، 15 دقيقة', 'الصعود بين أشجار العرعر، ساعة ونصف', 'وقفة على الحافة، 30 دقيقة', 'العودة من طريق أسهل، ساعة و45 دقيقة']::text[], steps_en = array['Meet, check shoes and water, 15 minutes', 'Up through the junipers, an hour and a half', 'A pause at the edge, 30 minutes', 'Back by an easier way, an hour and 45 minutes']::text[], fit = array[]::text[], drive_min = 30, prayer_ar = 'وقفة للصلاة في منتصف المسار.', prayer_en = 'A stop to pray halfway.' where slug = 'juniper-walk' and is_demo;
update experiences set steps_ar = array['لقاء وشرح المسار، 15 دقيقة', 'المشي على الحافة، ساعة و45 دقيقة', 'استراحة وغداء خفيف، 30 دقيقة', 'العودة، ساعة ونصف']::text[], steps_en = array['Meet and go over the route, 15 minutes', 'Along the ridge, an hour and 45 minutes', 'Rest and a light lunch, 30 minutes', 'The way back, an hour and a half']::text[], fit = array[]::text[], drive_min = 30, prayer_ar = 'وقفة للصلاة عند الاستراحة.', prayer_en = 'A stop to pray at the rest point.' where slug = 'ridge-hike' and is_demo;
update experiences set steps_ar = array['اختيار الدراجة والخوذة، 15 دقيقة', 'الركوب على مسار السحاب، ساعة', 'صور وماء، 15 دقيقة']::text[], steps_en = array['Choose a bike and helmet, 15 minutes', 'Ride the cloud track, an hour', 'Photos and water, 15 minutes']::text[], fit = array[]::text[], drive_min = 30, prayer_ar = '', prayer_en = '' where slug = 'cloud-track-ride' and is_demo;
update experiences set steps_ar = array['لقاء في أبها، 10 دقائق', 'المدينة القديمة، ساعتان', 'الغداء، ساعة', 'السودة ومطلاتها، ثلاث ساعات', 'العودة إلى أبها، ساعة']::text[], steps_en = array['Meet in Abha, 10 minutes', 'The old town, two hours', 'Lunch, an hour', 'Al Soudah and its viewpoints, three hours', 'Back to Abha, an hour']::text[], fit = array['private']::text[], drive_min = 0, prayer_ar = 'وقفتان للصلاة في اليوم.', prayer_en = 'Two prayer stops in the day.' where slug = 'two-summits' and is_demo;
update experiences set steps_ar = array['لقاء عند المطل، 10 دقائق', 'ضبط الكاميرا أو الجوال، 20 دقيقة', 'التصوير حتى الغروب، ساعة ونصف']::text[], steps_en = array['Meet at the viewpoint, 10 minutes', 'Set up your camera or phone, 20 minutes', 'Photograph until sunset, an hour and a half']::text[], fit = array['children']::text[], drive_min = 30, prayer_ar = 'المغرب في مصلى المطل.', prayer_en = 'Maghrib at the viewpoint prayer area.' where slug = 'fog-sunset' and is_demo;
update experiences set steps_ar = array['قهوة حول النار، 20 دقيقة', 'حكايات القرية، ساعة و10 دقائق', 'أسئلة ووداع، 30 دقيقة']::text[], steps_en = array['Coffee by the fire, 20 minutes', 'Stories of the village, an hour and 10 minutes', 'Questions and goodbye, 30 minutes']::text[], fit = array['children', 'elders']::text[], drive_min = 60, prayer_ar = 'العشاء جماعة قبل السمر.', prayer_en = 'Isha is prayed together before the stories.' where slug = 'storyteller-evening' and is_demo;
update experiences set steps_ar = array['استقبال وقهوة، 20 دقيقة', 'مجلسكم مع الراوي، ساعة و40 دقيقة', 'ضيافة وختام، 30 دقيقة']::text[], steps_en = array['Welcome and coffee, 20 minutes', 'Your own majlis with the storyteller, an hour and 40 minutes', 'Refreshments and close, 30 minutes']::text[], fit = array['children', 'elders', 'wheelchair', 'private']::text[], drive_min = 0, prayer_ar = 'مكان للصلاة في المجلس.', prayer_en = 'There is a place to pray in the majlis.' where slug = 'private-majlis' and is_demo;
-- A published page and its published version say the same thing.
update experience_versions v set content = experience_content(e) from experiences e where e.id = v.experience_id and e.is_demo and v.status = 'published';
insert into meeting_points (experience_id, place_ar, place_en, lat, lng)
  select e.id, x.a, x.b, x.lat, x.lng from experiences e join (values
    ('old-abha-morning', 'نقطة تجريبية في وسط أبها. في الرحلة الحقيقية يكتب المرشد هنا المكان بمعلم واضح.', 'A demo point in central Abha. On a real trip the guide writes the place here, with a clear landmark.', 18.21640, 42.50530),
    ('asiri-dinner', 'نقطة تجريبية في وسط أبها. في الرحلة الحقيقية يكتب مقدّم الخدمة هنا العنوان ومعلمًا قريبًا.', 'A demo point in central Abha. On a real trip the provider writes the address here, with a landmark.', 18.21640, 42.50530),
    ('asiri-table', 'نقطة تجريبية في وسط أبها. في الرحلة الحقيقية يكتب المرشد هنا العنوان ومعلمًا قريبًا.', 'A demo point in central Abha. On a real trip the guide writes the address here, with a landmark.', 18.21640, 42.50530),
    ('highland-breakfast', 'نقطة تجريبية في السودة. في الرحلة الحقيقية يكتب مقدّم الخدمة هنا المكان بمعلم واضح ورابط خريطة.', 'A demo point in Al Soudah. On a real trip the provider writes the place here, with a landmark and a map link.', null, null)) x(slug, a, b, lat, lng) on x.slug = e.slug where e.is_demo;
update providers p set quote_ar = x.a, quote_en = x.b, known_ar = x.c, known_en = x.d, since_year = x.y from (values
    ('salem', 'أحب أن يخرج الضيف وهو يعرف أسماء الحارات، لا صورها وحدها.', 'I like guests to leave knowing the names of the quarters, not only their pictures.', 'حارات أبها القديمة', 'The old quarters of Abha', 2018),
    ('reem', 'كل نقشة قط وراءها امرأة، وأنا أحكي عنها.', 'Behind every Qatt pattern is a woman, and I tell her story.', 'القط العسيري وجولات العائلات', 'Asiri Qatt and family tours', 2020),
    ('faris', 'نمشي على مهل أبطئنا، والجبل ينتظر.', 'We walk at the pace of the slowest. The mountain can wait.', 'دروب السودة والتصوير', 'The trails of Al Soudah and photography', 2016)) x(slug, a, b, c, d, y) where p.slug = x.slug and p.is_demo;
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
create or replace function experience_cards(p_lang text, p_text text, p_destination text, p_category text, p_language text, p_date date, p_party int, p_sort text, p_limit int) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select e.id, e.slug, e.scene, tr(p_lang, e.title_ar, e.title_en) title, tr(p_lang, e.summary_ar, e.summary_en) summary, e.category, tr(p_lang, d.name_ar, d.name_en) place, tr(p_lang, p.name_ar, p.name_en) provider,
    e.duration_min, e.price_halalas, e.price_unit, e.max_group, e.distance_m, e.climb_m, e.effort, e.languages, p.slug provider_slug, s.seats, s.next_at, p.license_number provider_licence, e.fit, r.n reviews, r.stars
  from search_experiences(p_text, p_destination, p_category, p_language, p_date, p_party, p_sort) with ordinality s(id, next_at, seats, n)
  join experiences e on e.id = s.id join destinations d on d.slug = e.destination join providers p on p.id = e.provider_id cross join lateral (select count(*)::int n, round(avg(x.stars), 1)::float stars from reviews x where x.experience_id = e.id and x.hidden_at is null) r order by s.n limit least(p_limit, 100)
) t $$;
create or replace function experience_page(p_lang text, p_slug text) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select e.*, tr(p_lang, e.title_ar, e.title_en) title, tr(p_lang, e.summary_ar, e.summary_en) summary, tr(p_lang, e.includes_ar, e.includes_en) includes, tr(p_lang, e.excludes_ar, e.excludes_en) excludes, tr(p_lang, e.meeting_ar, e.meeting_en) meeting, tr(p_lang, e.safety_ar, e.safety_en) safety, tr(p_lang, e.cancel_ar, e.cancel_en) cancel,
    tr(p_lang, d.name_ar, d.name_en) place, d.slug place_slug, tr(p_lang, p.name_ar, p.name_en) provider, p.slug provider_slug, p.kind provider_kind, p.is_demo provider_demo, p.license_number provider_licence, p.license_category provider_category, p.license_expires_on::text provider_expires, p.last_verified_at provider_checked, p.face provider_face, tr(p_lang, p.quote_ar, p.quote_en) provider_quote, tr(p_lang, p.known_ar, p.known_en) provider_known, p.since_year provider_since,
    tr(p_lang, e.steps_ar, e.steps_en) steps, tr(p_lang, e.prayer_ar, e.prayer_en) prayer, tr(p_lang, g.name_ar, g.name_en) lead, g.slug lead_slug
  from experiences e left join providers g on g.id = e.lead_id join destinations d on d.slug = e.destination join providers p on p.id = e.provider_id where e.slug = p_slug
) t $$;
create or replace function provider_page(p_lang text, p_slug text, p_kind provider_kind) returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select p.id, p.kind, tr(p_lang, p.name_ar, p.name_en) name, tr(p_lang, p.bio_ar, p.bio_en) bio, p.languages, p.specialties, tr(p_lang, d.name_ar, d.name_en) base, p.license_number, p.license_category, p.license_expires_on::text expires, p.last_verified_at, p.is_demo, is_live(p.id) live, p.face, tr(p_lang, p.quote_ar, p.quote_en) quote, tr(p_lang, p.known_ar, p.known_en) known, p.since_year
  from providers p join destinations d on d.slug = p.base_destination where p.slug = p_slug and p.kind = p_kind
) t $$;
create or replace function fresh_notices() returns setof jsonb language sql stable set search_path = public as $$ select to_jsonb(t) from (
  select (select count(*) from notices where user_id = auth.uid() and read_at is null)::int
    + (select count(*) from questions q where q.asker = auth.uid() and q.answered_at is not null and q.seen_at is null)::int + (select count(*) from questions q where q.answer is null and can_edit(q.provider_id))::int n
) t $$;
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
revoke execute on function public_reviews(uuid, uuid), review_queue(text), my_questions(text), office_questions(text, uuid) from public, anon;
grant execute on function public_reviews(uuid, uuid) to anon;
grant execute on function public_reviews(uuid, uuid), review_queue(text), my_questions(text), office_questions(text, uuid) to authenticated;
