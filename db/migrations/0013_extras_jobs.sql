-- 1) Services a traveller can add to a booking: a photographer who comes along, and a gift waiting at the hotel.
create table extras (
  provider_id uuid not null references providers,
  kind text not null check (kind in ('photographer', 'gift')),
  price_halalas int not null check (price_halalas between 1000 and 1000000),
  is_on boolean not null default true,
  primary key (provider_id, kind)
);
create table booking_extras (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings,
  kind text not null check (kind in ('photographer', 'gift')),
  price_halalas int not null, -- as it was when booked
  hotel text check (char_length(hotel) <= 80),
  done_at timestamptz,
  unique (booking_id, kind),
  check (kind <> 'gift' or hotel is not null)
);
-- 2) Work with Sabr. Guides use the licence application that already exists; other jobs are asked for here.
create table openings (
  id text primary key, sort int not null, title_ar text not null, title_en text not null, is_open boolean not null default false
);
create table job_applications (
  id uuid primary key default gen_random_uuid(),
  opening_id text not null references openings,
  user_id uuid not null default auth.uid() references profiles,
  base_destination text not null references destinations,
  languages text[] not null check (cardinality(languages) > 0 and languages <@ array['ar','en','fr','ur','zh','es','de','tr']),
  about text not null check (char_length(btrim(about)) between 20 and 800),
  status text not null default 'submitted' check (status in ('submitted', 'shortlisted', 'declined')),
  note text, decided_by uuid references profiles, decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (status = 'submitted' or (decided_by is not null and char_length(btrim(note)) >= 3))
);
create unique index one_job_application on job_applications (opening_id, user_id) where status = 'submitted';

do $$ declare t text; begin
  foreach t in array array['extras', 'booking_extras', 'openings', 'job_applications'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;
grant select on extras, openings to anon, authenticated;
grant select on booking_extras, job_applications to authenticated;
create policy everyone on extras for select to anon, authenticated using ((is_on and is_live(provider_id)) or manages(provider_id));
create policy everyone on openings for select to anon, authenticated using (true);
create policy parties on booking_extras for select to authenticated using (exists (select 1 from bookings b where b.id = booking_id)); -- whoever may see the booking
create policy own on job_applications for select to authenticated using (user_id = (select auth.uid()) or (select has_role('admin', 'super_admin')));

create function save_extra(provider uuid, kind text, price_halalas int, is_on boolean) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.can_edit(provider) then raise exception 'not_authorized'; end if;
  insert into public.extras values (provider, save_extra.kind, save_extra.price_halalas, save_extra.is_on)
    on conflict (provider_id, kind) do update set price_halalas = excluded.price_halalas, is_on = excluded.is_on;
end $$;
-- Holds the places and adds the services in one step, so the price never changes after the traveller has seen it.
create function book_with_extras(slot bigint, people int, key uuid, kinds text[], hotel text) returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid := public.start_booking(slot, people, key); b public.bookings; n int; added int;
begin
  select * into b from public.bookings where bookings.id = new_id;
  if b.created_at <> now() or cardinality(coalesce(kinds, '{}')) = 0 then return new_id; end if; -- a repeated request changes nothing
  if 'gift' = any (kinds) and char_length(btrim(coalesce(hotel, ''))) not between 2 and 80 then raise exception 'hotel_required'; end if;
  with x as (insert into public.booking_extras (booking_id, kind, price_halalas, hotel)
    select b.id, e.kind, e.price_halalas, case when e.kind = 'gift' then btrim(book_with_extras.hotel) end from public.extras e where e.provider_id = b.provider_id and e.is_on and e.kind = any (kinds) returning price_halalas)
  select count(*), coalesce(sum(price_halalas), 0) into n, added from x;
  if n <> (select count(distinct k) from unnest(kinds) k) then raise exception 'extra_gone'; end if;
  update public.bookings set total_halalas = total_halalas + added where bookings.id = b.id;
  return new_id;
end $$;
create function finish_extra(extra uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x public.booking_extras; b public.bookings;
begin
  select * into x from public.booking_extras where id = extra;
  b := public.booking_i_run(x.booking_id);
  if x.done_at is not null then return; end if;
  if b.status not in ('confirmed', 'in_progress', 'completed') then raise exception 'not_now'; end if;
  update public.booking_extras set done_at = now() where id = x.id;
  perform public.log_booking(b.id, 'provider', x.kind || '_done');
end $$;
create or replace function on_booking_event() returns trigger language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = new.booking_id;
  if new.event = 'confirmed' then
    insert into public.trip_codes (booking_id, code) values (b.id, lpad((('x' || left(replace(gen_random_uuid()::text, '-', ''), 8))::bit(32)::bigint % 1000000)::text, 6, '0')) on conflict do nothing;
    perform public.notify_person(b.user_id, b.id, 'confirmed'); perform public.notify_office(b, 'booked');
  elsif new.event = 'cancelled' and b.terms_accepted_at is not null and exists (select 1 from public.payments where booking_id = b.id and status = 'captured') then
    if new.actor = 'provider' then perform public.notify_person(b.user_id, b.id, 'cancelled'); else perform public.notify_office(b, 'cancelled'); end if;
  elsif new.event = 'moved' then perform public.notify_office(b, 'moved');
  elsif new.event in ('started', 'finished', 'no_show', 'refunded', 'gift_done', 'photographer_done') then perform public.notify_person(b.user_id, b.id, new.event);
  end if;
  return null;
end $$;

create function send_job(opening text, base text, langs text[], about text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_active) then raise exception 'not_authorized'; end if;
  if not exists (select 1 from public.openings o where o.id = opening and o.is_open) then raise exception 'job_closed'; end if;
  if exists (select 1 from public.job_applications j where j.opening_id = opening and j.user_id = auth.uid() and j.status = 'submitted') then raise exception 'already_open'; end if;
  insert into public.job_applications (opening_id, base_destination, languages, about) values (opening, base, langs, btrim(send_job.about));
end $$;
create function decide_job(job uuid, shortlist boolean, note text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role('admin', 'super_admin') then raise exception 'not_authorized'; end if;
  if char_length(btrim(coalesce(note, ''))) < 3 then raise exception 'reason_required'; end if;
  update public.job_applications j set status = case when shortlist then 'shortlisted' else 'declined' end, note = btrim(decide_job.note), decided_by = auth.uid(), decided_at = now() where j.id = job and j.status = 'submitted';
  if not found then raise exception 'not_found'; end if;
  perform public.log_event(case when shortlist then 'job.shortlisted' else 'job.declined' end, 'job_application', job);
end $$;
create function set_opening(opening text, open boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role('admin', 'super_admin') then raise exception 'not_authorized'; end if;
  update public.openings set is_open = set_opening.open where id = opening; if not found then raise exception 'not_found'; end if;
end $$;
revoke execute on all functions in schema public from public;
grant execute on function save_extra(uuid, text, int, boolean), book_with_extras(bigint, int, uuid, text[], text), finish_extra(uuid), send_job(text, text, text[], text), decide_job(uuid, boolean, text), set_opening(text, boolean) to authenticated;

insert into openings values ('guide', 1, 'مرشد أو مرشدة برخصة سارية', 'Licensed tour guide', true), ('support', 2, 'خدمة عملاء في عسير', 'Customer service in Asir', true);
