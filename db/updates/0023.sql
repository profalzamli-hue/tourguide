-- The board of indicators, the visit signals behind it, and the provider's own studio: price, accounts, pictures, clips.

-- 1. Signals of a visit. The browser works them out and sends one word; the server keeps a number for a day. No person, no device, no path.
create table signal_counts (day date not null default today_riyadh(), code text not null, part text not null default '', lang text not null check (lang in ('ar', 'en')), n int not null default 0, primary key (day, code, part, lang));
alter table signal_counts enable row level security;
revoke all on signal_counts from anon, authenticated;
create function count_signal(code text, part text, lang text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if lang not in ('ar', 'en') or not (
    code = 'stuck' and part in ('nav', 'search', 'card', 'date', 'pay', 'other', 'form', 'network')
    or code in ('nofruit', 'torn', 'doubt', 'price', 'assure', 'clear', 'explore', 'ready') and part = ''
    or code in ('band', 'booked') and part in ('low', 'mid', 'high')
    or code in ('ease', 'end') and part in ('1', '2', '3', '4', '5')
    or code = 'help' and part in ('compare', 'ask', 'share', 'reload', 'nearest')) then raise exception 'bad_signal'; end if;
  insert into public.signal_counts as s (code, part, lang, n) values (code, part, lang, 1) on conflict on constraint signal_counts_pkey do update set n = s.n + 1;
end $$;

-- 2. The indicators. d is the first day not counted; k = 0 is the 28 days before it, k = 1 the 28 before those. All days are days in Riyadh.
create function ind_from(d date, k int) returns timestamptz language sql immutable set search_path = '' as $$ select (d - 28 * (k + 1))::timestamp at time zone 'Asia/Riyadh' $$;
create view ind_trips as
  select b.id, b.provider_id, b.experience_id, b.slot_id, b.status, b.seats, b.starts_at, b.ends_at, b.created_at, b.started_at, b.finished_at, b.cancelled_by,
    (select min(v.at) from booking_events v where v.booking_id = b.id and v.event = 'confirmed') confirmed_at,
    exists (select 1 from slots s where s.id = b.slot_id and s.starts_at <> b.starts_at) date_forced
  from bookings b join profiles u on u.id = b.user_id where not u.is_demo;
revoke all on ind_trips from public, anon, authenticated;
create function ind_xn(d date, k int) returns table (id text, x numeric, n numeric) language sql stable security definer set search_path = public as $$
  with w as (select ind_from(d, k) a, ind_from(d, k - 1) z, d - 28 * (k + 1) da, d - 28 * k dz),
  t as (select * from ind_trips), c as (select s.step, s.lang, s.n from step_counts s, w where s.day >= w.da and s.day < w.dz)
  select 'completed', count(*), null::bigint from t, w where t.status = 'completed' and t.started_at is not null and not t.date_forced and t.finished_at >= w.a and t.finished_at < w.z
  union all select 'visits', coalesce(sum(c.n), 0), null from c where c.step = 'open'
  union all select 'to_date', coalesce(sum(c.n) filter (where c.step = 'date'), 0), coalesce(sum(c.n) filter (where c.step = 'open'), 0) from c
  union all select 'to_date_ar', coalesce(sum(c.n) filter (where c.step = 'date'), 0), coalesce(sum(c.n) filter (where c.step = 'open'), 0) from c where c.lang = 'ar'
  union all select 'to_date_en', coalesce(sum(c.n) filter (where c.step = 'date'), 0), coalesce(sum(c.n) filter (where c.step = 'open'), 0) from c where c.lang = 'en'
  union all select 'confirmed', count(*) filter (where t.confirmed_at is not null), count(*) from t, w where t.created_at >= w.a and t.created_at < w.z
  union all select 'filled', coalesce(sum(least(q.used, s.capacity)), 0), coalesce(sum(s.capacity), 0) from slots s, w, lateral (select coalesce(sum(t.seats), 0) used from t where t.status in ('confirmed', 'in_progress', 'completed', 'no_show') and t.slot_id = s.id) q where s.starts_at >= w.a and s.starts_at < w.z and s.starts_at < now() and not s.closed
  union all select 'lead', percentile_cont(0.5) within group (order by extract(epoch from s.starts_at - t.confirmed_at) / 3600)::numeric, count(*) from t join slots s on s.id = t.slot_id, w where t.confirmed_at >= w.a and t.confirmed_at < w.z
  union all select 'reports', count(*) filter (where exists (select 1 from urgent_reports r where r.booking_id = t.id and r.kind in ('danger', 'hurt', 'harassment'))), count(*) from t, w where t.started_at >= w.a - interval '56 days' and t.started_at < w.z
  union all select 'seen', count(*) filter (where r.seen_at <= r.at + interval '15 minutes'), count(*) from urgent_reports r join t on t.id = r.booking_id, w where r.at >= w.a - interval '56 days' and r.at < w.z
  union all select 'provider_cancel', count(*) filter (where t.status = 'cancelled' and t.cancelled_by = 'provider'), count(*) from t, w where t.confirmed_at is not null and not t.date_forced and t.starts_at >= w.a and t.starts_at < w.z
  union all select 'no_show', count(*) filter (where t.status = 'no_show'), count(*) from t, w where t.status in ('in_progress', 'completed', 'no_show') and not t.date_forced and t.starts_at >= w.a and t.starts_at < w.z
  union all select 'low', count(*) filter (where r.stars <= 3), count(*) from reviews r join t on t.id = r.booking_id, w where r.at >= w.a and r.at < w.z
  union all select 'rated', count(r.id), count(*) from t left join reviews r on r.booking_id = t.id and r.at < t.finished_at + interval '14 days', w where t.status = 'completed' and t.finished_at >= w.a - interval '14 days' and t.finished_at < w.z - interval '14 days'
  union all select 'answered', count(*) filter (where q.answered_at <= q.at + interval '24 hours'), count(*) from questions q join profiles u on u.id = q.asker and not u.is_demo, w where q.at >= w.a - interval '1 day' and q.at < w.z - interval '1 day'
  union all select 'value', coalesce(sum(still_owed(b)), 0) / 100, count(*) from bookings b join t on t.id = b.id, w where t.confirmed_at >= w.a and t.confirmed_at < w.z and b.status <> 'cancelled'
  union all select 'providers', count(*) filter (where exists (select 1 from t, w where t.provider_id = p.id and t.confirmed_at >= w.a and t.confirmed_at < w.z)), count(*) from providers p where is_live(p.id) and exists (select 1 from experiences e where e.provider_id = p.id and e.status = 'published')
$$;
/** Everything the board shows, in one answer. With p_full false (the short code) small numbers are gone before the answer leaves the server,
 *  the 28 days end on the last Sunday, and people's counts are rounded to fives, so that two looks at two days cannot single anyone out. */
create function board_data(p_full boolean) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d date := case when p_full then today_riyadh() else today_riyadh() - extract(dow from today_riyadh())::int end; r jsonb;
begin
  with raw as (select a.id, a.x, a.n, b.x px, b.n pn from ind_xn(d, 0) a join ind_xn(d, 1) b using (id)),
  safe as (select id, x, n, px, pn, case when p_full then false when n is null then x < 5 when id in ('lead', 'value') then n < 10 else x < 5 or n - x < 5 end few,
    case when p_full then false when n is null then px < 5 when id in ('lead', 'value') then pn < 10 else px < 5 or pn - px < 5 end pfew from raw),
  shown as (select id, few, case when few then null when p_full or id = 'lead' then round(x, 1) else round(x / 5) * 5 end x, case when few then null when p_full then n else round(n / 5) * 5 end n,
    case when pfew then null when p_full or id = 'lead' then round(px, 1) else round(px / 5) * 5 end px, case when pfew then null when p_full then pn else round(pn / 5) * 5 end pn from safe),
  supply as (select count(*) filter (where exists (select 1 from slots s where s.experience_id = e.id and s.starts_at between now() and now() + interval '14 days' and seats_left(s.id) > 0)) x, count(*) n from experiences e where e.status = 'published' and is_live(e.provider_id) and (e.lead_id is null or is_live(e.lead_id))),
  lic as (select count(*) filter (where license_expires_on < today_riyadh() + 30) x, count(*) n from providers p where is_live(p.id)),
  times as (select extract(dow from l.at)::int wd, case when l.at::time < '12:00' then 1 when l.at::time < '16:00' then 2 when l.at::time < '20:00' then 3 else 4 end part, s.id, s.starts_at from slots s join experiences e on e.id = s.experience_id and e.status = 'published' and not by_day(e.price_unit), lateral (select s.starts_at at time zone 'Asia/Riyadh' at) l where s.starts_at > ind_from(d, 2) and s.starts_at < now() + interval '14 days' and not s.closed),
  grid as (select wd, part, count(*) offered, count(*) filter (where starts_at >= now()) ahead, count(*) filter (where exists (select 1 from ind_trips t where t.slot_id = times.id and t.status in ('confirmed', 'in_progress', 'completed', 'no_show'))) booked from times group by 1, 2),
  sig as (select code, part, sum(n) n from signal_counts where day >= d - 28 and day < d + case when p_full then 1 else 0 end group by 1, 2),
  live as (select count(distinct w.who) n from (select actor_id who from booking_events where at > now() - interval '1 hour' union all select sender_id from messages where at > now() - interval '1 hour' union all select asker from questions where at > now() - interval '1 hour') w join profiles u on u.id = w.who and not u.is_demo),
  today as (select count(*) n from ind_trips where status in ('confirmed', 'in_progress') and starts_at < now() + interval '24 hours' and ends_at > now())
  select jsonb_build_object('at', now(), 'until', d, 'full', p_full,
    'rows', (select jsonb_agg(to_jsonb(shown)) from shown) || jsonb_build_array(jsonb_build_object('id', 'supply', 'x', (select x from supply), 'n', (select n from supply)), jsonb_build_object('id', 'licences', 'x', (select x from lic), 'n', (select n from lic))),
    'live', (select case when p_full then n::text when n < 5 then '<5' when n < 10 then '5-9' when n < 20 then '10-19' else '20+' end from live),
    'today', (select case when p_full then n::text when n < 5 then '<5' when n < 10 then '5-9' when n < 20 then '10-19' else '20+' end from today),
    'open', (select jsonb_build_object('dates', count(*), 'seats', coalesce(sum(seats_left(s.id)), 0)) from slots s join experiences e on e.id = s.experience_id and e.status = 'published' and is_live(e.provider_id) where s.starts_at between now() and now() + interval '7 days' and not s.closed and seats_left(s.id) > 0),
    'next', (select jsonb_agg(to_jsonb(q)) from (select s.starts_at at, e.title_ar, e.title_en, e.slug, seats_left(s.id) seats from slots s join experiences e on e.id = s.experience_id and e.status = 'published' and is_live(e.provider_id) and not by_day(e.price_unit) where s.starts_at > now() and not s.closed and seats_left(s.id) > 0 order by s.starts_at limit 6) q),
    'times', (select jsonb_agg(jsonb_build_object('wd', wd, 'part', part, 'offered', offered, 'ahead', ahead, 'booked', case when p_full or booked >= 5 then booked end)) from grid),
    'signals', (select jsonb_agg(jsonb_build_object('code', code, 'part', part, 'n', case when p_full then n when n >= 5 then round(n / 5.0) * 5 end)) from sig)) into r;
  return r;
end $$;
revoke execute on function ind_from(date, int), ind_xn(date, int), board_data(boolean) from public, anon, authenticated;
create function staff_board() returns setof jsonb language sql stable security definer set search_path = public as $$ select board_data(true) where has_role('admin', 'super_admin', 'compliance_officer', 'finance_officer') $$;

-- 4. The provider's price. It holds for new bookings at once; bookings already made keep theirs.
create table price_changes (id bigint generated always as identity primary key, experience_id uuid not null references experiences, old_halalas int not null, new_halalas int not null, unit text not null, by uuid references profiles, at timestamptz not null default now());
create index on price_changes (experience_id, at);
alter table price_changes enable row level security;
revoke all on price_changes from anon, authenticated;
create function set_price(exp uuid, halalas int) returns void language plpgsql security definer set search_path = '' as $$
declare e public.experiences;
begin
  select * into e from public.experiences x where x.id = exp for update;
  if e.id is null or not public.can_edit(e.provider_id) then raise exception 'not_authorized'; end if;
  if e.status <> 'published' then raise exception 'price_first_review'; end if;
  if halalas is null or halalas < 100 or halalas > 5000000 or halalas % 100 <> 0 then raise exception 'price_range'; end if;
  if halalas = e.price_halalas then return; end if;
  insert into public.price_changes (experience_id, old_halalas, new_halalas, unit, by) values (exp, e.price_halalas, halalas, e.price_unit, auth.uid());
  update public.experiences x set price_halalas = halalas where x.id = exp;
  -- An open draft must not bring the old price back when it is approved.
  update public.experience_versions v set content = jsonb_set(v.content, '{price_halalas}', to_jsonb(halalas)) where v.experience_id = exp;
  perform public.log_event('price.changed', 'experience', exp, jsonb_build_object('from', e.price_halalas, 'to', halalas));
end $$;
create function price_history(p_experience uuid) returns setof jsonb language sql stable security definer set search_path = public as $$ select jsonb_build_object('at', c.at, 'old', c.old_halalas, 'new', c.new_halalas) from price_changes c join experiences e on e.id = c.experience_id where c.experience_id = p_experience and can_edit(e.provider_id) order by c.id desc limit 20 $$;
/** The middle half of what at least five other providers have published for the same kind of thing. Never a name, never a lowest or highest. Off with one row in settings. */
insert into settings values ('price_range', '"on"');
create function price_range(p_experience uuid) returns setof jsonb language sql stable security definer set search_path = public as $$
  with me as (select e.* from experiences e where e.id = p_experience and can_edit(e.provider_id)),
  others as (select e.provider_id, e.price_halalas, e.category = me.category and e.destination = me.destination and (by_day(me.price_unit) or e.duration_min between me.duration_min * .65 and me.duration_min * 1.35) near, e.category = me.category same
    from experiences e, me where e.provider_id <> me.provider_id and e.status = 'published' and is_live(e.provider_id) and e.price_unit = me.price_unit and door(e.category) = door(me.category)),
  steps as (select 1 step, provider_id, price_halalas from others where near union all select 2, provider_id, price_halalas from others where same union all select 3, provider_id, price_halalas from others),
  mid as (select step, provider_id, percentile_cont(.5) within group (order by price_halalas) p from steps group by 1, 2),
  best as (select step, count(*) n, percentile_cont(.25) within group (order by p) a, percentile_cont(.75) within group (order by p) z from mid group by 1 having count(*) >= 5 order by step limit 1)
  select case when b.step is null then jsonb_build_object('enough', false) else jsonb_build_object('enough', true, 'step', b.step, 'from', round(b.a / 500) * 500, 'to', round(b.z / 500) * 500) end from me left join best b on true where (select value from settings where key = 'price_range') = '"on"' $$;

-- 5. The provider's accounts, pictures and clips. A person looks at each before visitors do; taking one away is immediate.
create table provider_links (provider_id uuid not null references providers, net text not null check (net in ('x', 'instagram', 'tiktok', 'snapchat', 'youtube')), handle text not null check (handle ~ '^[A-Za-z0-9._-]{2,40}$'), status text not null default 'waiting' check (status in ('waiting', 'shown', 'returned')), why text, at timestamptz not null default now(), primary key (provider_id, net));
create table provider_media (id uuid primary key default gen_random_uuid(), provider_id uuid not null references providers, kind text not null check (kind in ('photo', 'x', 'youtube')),
  data text check (data ~ '^data:image/(webp|jpeg);base64,[A-Za-z0-9+/=]+$' and char_length(data) <= 400000), ref text check (ref ~ '^[A-Za-z0-9_-]{6,25}$'), caption_ar text not null check (char_length(caption_ar) between 3 and 120), caption_en text not null check (char_length(caption_en) between 3 and 120),
  rights_text text not null, rights_by uuid not null references profiles, status text not null default 'waiting' check (status in ('waiting', 'shown', 'returned')), why text, sort int not null default 0, at timestamptz not null default now(), check ((kind = 'photo') = (data is not null) and (kind = 'photo') = (ref is null)));
create index on provider_media (provider_id);
alter table provider_links enable row level security; alter table provider_media enable row level security;
revoke all on provider_links, provider_media from anon, authenticated;
create function save_link(provider uuid, net text, handle text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_edit(provider) then raise exception 'not_authorized'; end if;
  if coalesce(handle, '') = '' then delete from public.provider_links l where l.provider_id = provider and l.net = save_link.net; return; end if;
  if handle !~ '^[A-Za-z0-9._-]{2,40}$' then raise exception 'handle'; end if;
  insert into public.provider_links as l (provider_id, net, handle) values (provider, save_link.net, save_link.handle) on conflict on constraint provider_links_pkey do update set handle = excluded.handle, status = case when l.handle = excluded.handle then l.status else 'waiting' end, why = null, at = now();
end $$;
create function add_media(provider uuid, kind text, data text, ref text, caption_ar text, caption_en text, rights boolean, rights_text text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_edit(provider) then raise exception 'not_authorized'; end if;
  if rights is not true or char_length(coalesce(rights_text, '')) < 20 then raise exception 'rights'; end if;
  perform 1 from public.providers p where p.id = provider for update;
  if (select count(*) from public.provider_media m where m.provider_id = provider and (m.kind = 'photo') = (add_media.kind = 'photo')) >= (case when add_media.kind = 'photo' then 10 else 3 end) then raise exception 'media_full'; end if;
  insert into public.provider_media (provider_id, kind, data, ref, caption_ar, caption_en, rights_text, rights_by) values (provider, add_media.kind, add_media.data, add_media.ref, btrim(add_media.caption_ar), btrim(add_media.caption_en), add_media.rights_text, auth.uid());
end $$;
create function remove_media(media uuid) returns void language plpgsql security definer set search_path = '' as $$ begin delete from public.provider_media m where m.id = media and public.can_edit(m.provider_id); if not found then raise exception 'not_found'; end if; end $$;
create function decide_media(media uuid, p_net text, ok boolean, why text) returns void language plpgsql security definer set search_path = '' as $$
declare s text := case when ok then 'shown' else 'returned' end;
begin
  if not public.has_role('admin', 'super_admin', 'compliance_officer') then raise exception 'not_authorized'; end if;
  if not ok and char_length(btrim(coalesce(why, ''))) < 3 then raise exception 'reason_required'; end if;
  if p_net is null then update public.provider_media m set status = s, why = nullif(btrim(decide_media.why), '') where m.id = media and m.status = 'waiting';
  else update public.provider_links l set status = s, why = nullif(btrim(decide_media.why), '') where l.provider_id = media and l.net = p_net and l.status = 'waiting'; end if;
  if not found then raise exception 'not_found'; end if;
  perform public.log_event('media.' || s, 'provider', media, jsonb_build_object('net', p_net));
end $$;
create function provider_wall(p_provider uuid, p_lang text, p_own boolean) returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('links', coalesce((select jsonb_agg(jsonb_build_object('net', l.net, 'handle', l.handle, 'status', l.status, 'why', case when p_own then l.why end) order by l.net) from provider_links l where l.provider_id = p_provider and (l.status = 'shown' or p_own)), '[]'),
    'media', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'data', m.data, 'ref', m.ref, 'caption', case p_lang when 'en' then m.caption_en else m.caption_ar end, 'status', m.status, 'why', case when p_own then m.why end) order by m.at) from provider_media m where m.provider_id = p_provider and (m.status = 'shown' or p_own)), '[]'))
  where case when p_own then can_edit(p_provider) else is_live(p_provider) end $$;
create function media_queue(p_lang text) returns setof jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(q) from (select m.id, null::text net, m.kind, m.data, m.ref, case p_lang when 'en' then m.caption_en else m.caption_ar end caption, case p_lang when 'en' then p.name_en else p.name_ar end provider, m.at from provider_media m join providers p on p.id = m.provider_id where m.status = 'waiting'
    union all select l.provider_id, l.net, 'link', null, l.handle, null, case p_lang when 'en' then p.name_en else p.name_ar end, l.at from provider_links l join providers p on p.id = l.provider_id where l.status = 'waiting') q where has_role('admin', 'super_admin', 'compliance_officer') order by q.at $$;

-- 3. What needs a hand now, for people who are signed in. Worked out when asked, so nothing can go stale.
create function staff_alerts() returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', q.id, 'n', q.n, 'level', q.level) from (
    select 'report' id, 1 level, count(*) n from urgent_reports where status = 'open' and kind in ('danger', 'hurt', 'harassment')
    union all select 'report_other', 2, count(*) from urgent_reports where status = 'open' and kind not in ('danger', 'hurt', 'harassment') and at < now() - interval '30 minutes'
    union all select 'licence_trip', 1, count(*) from bookings b where b.status = 'confirmed' and b.starts_at between now() and now() + interval '48 hours' and not (is_live(b.provider_id) and (b.lead_id is null or is_live(b.lead_id)))
    union all select 'money', 2, (select count(*) from payments where status = 'reconciliation_required') + (select count(*) from refunds where status <> 'refunded' and created_at < now() - interval '24 hours')
    union all select 'question', 2, count(*) from questions where answer is null and at < now() - interval '12 hours'
    union all select 'unclosed', 2, count(*) from bookings where status = 'confirmed' and ends_at < now()
    union all select 'media', 3, (select count(*) from provider_media where status = 'waiting') + (select count(*) from provider_links where status = 'waiting')
    union all select 'licence', 3, count(*) from providers p where is_live(p.id) and license_expires_on < today_riyadh() + 30
    union all select 'waiting', 3, count(*) from (select created_at from provider_applications where status = 'submitted' union all select created_at from license_renewals where status = 'submitted' union all select created_at from job_applications where status = 'submitted' union all select created_at from invest_requests where status = 'submitted') x where created_at < now() - interval '3 days'
  ) q where q.n > 0 and has_role('admin', 'super_admin', 'compliance_officer', 'finance_officer') order by q.level, q.id $$;

-- 6. How strong the page is, and what the provider should look at. Each item is a fact that can be checked, not an opinion.
create function office_strength(p_provider uuid) returns setof jsonb language sql stable security definer set search_path = public as $$
  with e as (select * from experiences x where x.provider_id = p_provider and x.status = 'published'), p as (select * from providers x where x.id = p_provider and can_edit(x.id)),
  q as (select count(*) n, count(*) filter (where answered_at <= at + interval '24 hours') ok from questions where provider_id = p_provider and at > now() - interval '30 days' and at < now() - interval '24 hours')
  select jsonb_build_object('items', jsonb_build_array(
    jsonb_build_object('id', 'photos', 'w', 20, 'ok', (select count(*) >= 5 from provider_media m where m.provider_id = p.id and m.kind = 'photo' and m.status = 'shown')),
    jsonb_build_object('id', 'dates', 'w', 15, 'ok', exists (select 1 from e) and not exists (select 1 from e where not exists (select 1 from slots s where s.experience_id = e.id and s.starts_at between now() and now() + interval '14 days' and seats_left(s.id) > 0))),
    jsonb_build_object('id', 'steps', 'w', 15, 'ok', exists (select 1 from e) and not exists (select 1 from e where cardinality(steps_ar) < 3 and category not in ('gift', 'car', 'transfer', 'stay', 'photographer'))),
    jsonb_build_object('id', 'includes', 'w', 10, 'ok', exists (select 1 from e) and not exists (select 1 from e where cardinality(includes_ar) < 2 or cardinality(excludes_ar) < 1)),
    jsonb_build_object('id', 'person', 'w', 10, 'ok', p.quote_ar <> '' and p.known_ar <> '' and p.since_year is not null),
    jsonb_build_object('id', 'answers', 'w', 10, 'ok', (select n = 0 or ok * 10 >= n * 9 from q)),
    jsonb_build_object('id', 'fit', 'w', 8, 'ok', exists (select 1 from e) and not exists (select 1 from e where cardinality(fit) = 0)),
    jsonb_build_object('id', 'map', 'w', 7, 'ok', exists (select 1 from e) and not exists (select 1 from e where not exists (select 1 from meeting_points m where m.experience_id = e.id and m.lat is not null))),
    jsonb_build_object('id', 'english', 'w', 5, 'ok', p.bio_en <> '' and p.bio_en <> p.bio_ar)),
    'alerts', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.n) order by a.o), '[]') from (
      select 1 o, 'question' id, count(*) n from questions where provider_id = p.id and answer is null
      union all select 2, 'soon', count(*) from bookings where provider_id = p.id and status = 'confirmed' and starts_at between now() and now() + interval '24 hours'
      union all select 3, 'unclosed', count(*) from bookings where provider_id = p.id and status = 'confirmed' and ends_at < now()
      union all select 4, 'no_dates', count(*) from e where not exists (select 1 from slots s where s.experience_id = e.id and s.starts_at between now() and now() + interval '14 days' and seats_left(s.id) > 0)
      union all select 5, 'returned', (select count(*) from provider_media where provider_id = p.id and status = 'returned') + (select count(*) from provider_links where provider_id = p.id and status = 'returned')
      union all select 6, 'licence', case when p.license_expires_on < today_riyadh() + 60 then 1 else 0 end) a where a.n > 0),
    'counts', (select jsonb_build_object('month', count(*) filter (where created_at > now() - interval '28 days' and status in ('confirmed', 'in_progress', 'completed')), 'ahead', count(*) filter (where status = 'confirmed' and starts_at > now()), 'done', count(*) filter (where status = 'completed')) from bookings where provider_id = p.id)) from p $$;

create function office_prices(p_lang text, p_provider uuid) returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', e.id, 'slug', e.slug, 'title', case p_lang when 'en' then e.title_en else e.title_ar end, 'status', e.status, 'price_halalas', e.price_halalas, 'price_unit', e.price_unit, 'max_group', e.max_group, 'duration_min', e.duration_min) from experiences e where e.provider_id = p_provider and e.status = 'published' and can_edit(p_provider) order by e.title_ar $$;

revoke execute on function count_signal(text, text, text), staff_board(), staff_alerts(), set_price(uuid, int), price_history(uuid), price_range(uuid), save_link(uuid, text, text), add_media(uuid, text, text, text, text, text, boolean, text), remove_media(uuid), decide_media(uuid, text, boolean, text), provider_wall(uuid, text, boolean), media_queue(text), office_strength(uuid), office_prices(text, uuid) from public, anon;
grant execute on function count_signal(text, text, text), staff_board(), staff_alerts(), set_price(uuid, int), price_history(uuid), price_range(uuid), save_link(uuid, text, text), add_media(uuid, text, text, text, text, text, boolean, text), remove_media(uuid), decide_media(uuid, text, boolean, text), provider_wall(uuid, text, boolean), media_queue(text), office_strength(uuid), office_prices(text, uuid) to authenticated;
grant execute on function count_signal(text, text, text), provider_wall(uuid, text, boolean) to anon;

-- The board opens from the Sabr logo with its own code. The code and the pass live in study_locks (slot c), set by hand on the server and never in this repository.
-- study_open checks the code and counts the tries; the pass it hands back opens the aggregates below and nothing else.
create or replace function board_read(p_pass text) returns setof jsonb language sql stable security definer set search_path = '' as $$
  select public.board_data(false) where exists (select 1 from public.study_locks s where s.slot = 'c' and char_length(p_pass) >= 32 and s.key = p_pass) $$;
revoke execute on function board_read(text) from public;
grant execute on function board_read(text) to anon, authenticated;
