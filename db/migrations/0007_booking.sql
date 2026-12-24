-- P1: instant booking of dated places. Booking, payment and refund are separate records with separate states,
-- so a refund never erases that a trip was booked. Every change goes through one function per event.
create type booking_status as enum ('pending_payment', 'confirmed', 'in_progress', 'completed', 'cancelled', 'expired', 'no_show');
create type payment_status as enum ('not_started', 'captured', 'failed', 'reconciliation_required');
create type refund_status as enum ('pending', 'refunded', 'failed');

insert into settings values ('hold_minutes', '10'), ('min_notice_minutes', '120'), ('max_open_holds', '3');
drop policy everyone on settings;
create policy everyone on settings for select to anon, authenticated using (true);
grant select on settings to anon;

-- Versioned: a booking keeps the version it was made under. approved_reference stays empty until legal review.
create table cancellation_policies (
  id text primary key,
  tiers jsonb not null, -- [{"hours": 48, "percent": 100}, …] from longest notice to shortest
  approved_reference text,
  is_current boolean not null
);
create unique index one_current_policy on cancellation_policies (is_current) where is_current;
insert into cancellation_policies values ('example-1', '[{"hours": 48, "percent": 100}, {"hours": 24, "percent": 50}, {"hours": 0, "percent": 0}]', null, true);

alter table slots add column closed boolean not null default false; -- keeps existing bookings, takes no new ones

create table bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid not null references profiles,
  guest_name text not null,
  slot_id bigint references slots on delete set null,
  experience_id uuid not null references experiences,
  provider_id uuid not null references providers,
  lead_id uuid references providers,
  starts_at timestamptz not null, ends_at timestamptz not null,
  party int not null check (party > 0),
  seats int not null check (seats > 0), -- places taken; a group price takes the whole slot
  total_halalas int not null check (total_halalas > 0),
  currency text not null default 'SAR' check (currency = 'SAR'),
  snapshot jsonb not null, -- experience, seller, licence, price and policy as they were when booked
  status booking_status not null default 'pending_payment',
  hold_expires_at timestamptz not null,
  terms_accepted_at timestamptz,
  cancelled_by text check (cancelled_by in ('traveller', 'provider')),
  cancel_reason text,
  request_key uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, request_key),
  check (status <> 'cancelled' or (cancelled_by is not null and cancel_reason is not null)),
  check (status not in ('confirmed', 'in_progress', 'completed', 'no_show') or terms_accepted_at is not null)
);
create index on bookings (slot_id);
create index on bookings (provider_id, starts_at);
create table booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references bookings,
  at timestamptz not null default now(),
  actor text not null check (actor in ('traveller', 'provider', 'payment', 'system')),
  actor_id uuid,
  event text not null,
  details jsonb not null default '{}'
);
create trigger booking_events_no_change before update or delete on booking_events for each row execute function audit_is_append_only();

create table payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings,
  amount_halalas int not null check (amount_halalas > 0),
  currency text not null,
  status payment_status not null default 'not_started',
  created_at timestamptz not null default now()
);
create table payment_events ( -- inbox: the same provider event can be stored only once
  provider text not null, event_id text not null,
  payment_id uuid references payments,
  type text not null, amount_halalas int, currency text,
  result text not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);
create table refunds (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings,
  payment_id uuid not null unique references payments, -- never refund one payment twice
  amount_halalas int not null check (amount_halalas > 0),
  reason text not null check (reason in ('traveller_cancelled', 'provider_cancelled', 'paid_after_expiry', 'paid_twice')),
  status refund_status not null default 'pending',
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

do $$ declare t text; begin
  foreach t in array array['cancellation_policies', 'bookings', 'booking_events', 'payments', 'payment_events', 'refunds'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;
grant select on cancellation_policies to anon, authenticated;
grant select on bookings, booking_events, payments, refunds to authenticated; -- payment_events stays internal
create policy everyone on cancellation_policies for select to anon, authenticated using (true);
create policy parties on bookings for select to authenticated using (
  user_id = (select auth.uid()) or (status in ('confirmed', 'in_progress', 'completed', 'cancelled', 'no_show') and terms_accepted_at is not null and (manages(provider_id) or (lead_id is not null and manages(lead_id))))
  or (select has_role('admin', 'super_admin', 'finance_officer')));
create policy parties on booking_events for select to authenticated using (exists (select 1 from bookings b where b.id = booking_id));
create policy parties on payments for select to authenticated using (exists (select 1 from bookings b where b.id = booking_id and b.user_id = (select auth.uid())) or (select has_role('admin', 'super_admin', 'finance_officer')));
create policy parties on refunds for select to authenticated using (exists (select 1 from bookings b where b.id = booking_id and b.user_id = (select auth.uid())) or (select has_role('admin', 'super_admin', 'finance_officer')));

-- A hold counts only until its time passes, whether or not the clean-up has run.
create function takes_place(b bookings) returns boolean language sql stable set search_path = '' as $$
  select b.status in ('confirmed', 'in_progress', 'completed', 'no_show') or (b.status = 'pending_payment' and b.hold_expires_at > now())
$$;
create function seats_left(slot bigint) returns int language sql stable security definer set search_path = '' as $$
  select case when s.closed or s.starts_at <= now() + make_interval(mins => (select value::text::int from public.settings where key = 'min_notice_minutes')) then 0
    else greatest(s.capacity - coalesce((select sum(b.seats) from public.bookings b where b.slot_id = s.id and public.takes_place(b)), 0), 0)::int end
  from public.slots s where s.id = slot
$$;
create function log_booking(b uuid, actor text, event text, details jsonb default '{}') returns void language sql security definer set search_path = '' as $$
  insert into public.booking_events (booking_id, actor, actor_id, event, details) values (b, actor, case when actor in ('traveller', 'provider') then auth.uid() end, event, details)
$$;

create function start_booking(slot bigint, people int, key uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s public.slots; e public.experiences; p public.providers; g public.providers; pol public.cancellation_policies; q record; b public.bookings; need int; name text;
begin
  select full_name into name from public.profiles where id = me and is_active for update; -- one booking at a time per person
  if name is null then raise exception 'not_authorized'; end if;
  select * into b from public.bookings where user_id = me and request_key = key;
  if found then return b.id; end if; -- a repeated request gets the same booking
  select * into s from public.slots where id = slot for update; -- everyone wanting this time queues here
  if not found or s.closed then raise exception 'slot_gone'; end if;
  select * into e from public.experiences where id = s.experience_id;
  select * into p from public.providers where id = e.provider_id;
  select * into g from public.providers where id = e.lead_id;
  if e.status <> 'published' or not public.is_live(p.id) or (e.lead_id is not null and not public.is_live(e.lead_id)) then raise exception 'slot_gone'; end if;
  if public.manages(p.id) or (e.lead_id is not null and public.manages(e.lead_id)) then raise exception 'own_booking'; end if;
  if people is null or people < 1 or people > e.max_group then raise exception 'party_size'; end if;
  if (select count(*) from public.bookings x where x.user_id = me and x.status = 'pending_payment' and x.hold_expires_at > now())
     >= (select value::text::int from public.settings where settings.key = 'max_open_holds') then raise exception 'too_many_holds'; end if;
  need := case e.price_unit when 'group' then s.capacity else people end;
  if people > s.capacity or public.seats_left(slot) < need then raise exception 'slot_full'; end if;
  select * into q from public.price_quote(e.id, people);
  select * into pol from public.cancellation_policies where is_current;
  insert into public.bookings (reference, user_id, guest_name, slot_id, experience_id, provider_id, lead_id, starts_at, ends_at, party, seats, total_halalas, snapshot, hold_expires_at, request_key)
  values ('TG-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8)), me, name, s.id, e.id, p.id, e.lead_id, s.starts_at, s.starts_at + make_interval(mins => e.duration_min), people, need, q.total_halalas,
    jsonb_build_object('experience', public.experience_content(e), 'version', (select version from public.experience_versions v where v.experience_id = e.id and v.status = 'published'),
      'unit_halalas', q.unit_halalas, 'quantity', q.quantity, 'policy', jsonb_build_object('id', pol.id, 'tiers', pol.tiers, 'approved', pol.approved_reference is not null),
      'seller', jsonb_build_object('name_ar', p.name_ar, 'name_en', p.name_en, 'kind', p.kind, 'license_number', p.license_number, 'checked_at', p.last_verified_at),
      'lead', case when g.id is null then null else jsonb_build_object('name_ar', g.name_ar, 'name_en', g.name_en, 'license_number', g.license_number) end),
    now() + make_interval(mins => (select value::text::int from public.settings where settings.key = 'hold_minutes')), key)
  returning * into b;
  perform public.log_booking(b.id, 'traveller', 'held');
  return b.id;
end $$;

create function begin_payment(booking uuid, accept_terms boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare b public.bookings; pay uuid;
begin
  select * into b from public.bookings where id = booking and user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if b.status <> 'pending_payment' or b.hold_expires_at <= now() then raise exception 'hold_expired'; end if;
  if accept_terms is not true then raise exception 'terms_required'; end if;
  update public.bookings set terms_accepted_at = coalesce(terms_accepted_at, now()) where id = b.id;
  select id into pay from public.payments where booking_id = b.id and status = 'not_started'; -- a double tap reuses the open attempt
  if pay is null then insert into public.payments (booking_id, amount_halalas, currency) values (b.id, b.total_halalas, b.currency) returning id into pay; end if;
  return pay;
end $$;

-- The only way a booking becomes confirmed. The server that receives provider webhooks calls this after checking the
-- signature; no browser role may. Returning from the payment page proves nothing and changes nothing.
create function receive_payment_event(p_provider text, p_event text, p_payment uuid, p_type text, p_amount int, p_currency text) returns text
language plpgsql security definer set search_path = '' as $$
declare pay public.payments; b public.bookings; outcome text := 'ignored'; why text;
begin
  insert into public.payment_events (provider, event_id, type, amount_halalas, currency, result) values (p_provider, p_event, p_type, p_amount, p_currency, 'received') on conflict do nothing;
  if not found then return 'duplicate'; end if;
  select booking_id into b.id from public.payments where id = p_payment;
  select * into b from public.bookings where id = b.id for update;
  select * into pay from public.payments where id = p_payment for update;
  if pay.id is null then outcome := 'unknown_payment';
  elsif p_type = 'failed' then
    if pay.status = 'not_started' then
      update public.payments set status = 'failed' where id = pay.id; perform public.log_booking(b.id, 'payment', 'payment_failed'); outcome := 'failed';
    end if; -- a late "failed" never undoes a capture
  elsif p_type = 'captured' then
    if pay.status in ('captured', 'reconciliation_required') then outcome := 'ignored';
    elsif p_amount is distinct from pay.amount_halalas or p_currency is distinct from pay.currency then
      update public.payments set status = 'reconciliation_required' where id = pay.id; perform public.log_booking(b.id, 'payment', 'payment_mismatch'); outcome := 'mismatch';
    else
      update public.payments set status = 'captured' where id = pay.id;
      if b.status = 'pending_payment' and b.hold_expires_at > now() then
        update public.bookings set status = 'confirmed' where id = b.id; perform public.log_booking(b.id, 'payment', 'confirmed'); outcome := 'confirmed';
      else -- decided in advance: money that arrives too late, or twice, goes back; it never takes a place someone else may hold
        why := case when b.status in ('confirmed', 'in_progress', 'completed') then 'paid_twice' else 'paid_after_expiry' end;
        if b.status = 'pending_payment' then update public.bookings set status = 'expired' where id = b.id; end if;
        insert into public.refunds (booking_id, payment_id, amount_halalas, reason) values (b.id, pay.id, pay.amount_halalas, why);
        perform public.log_booking(b.id, 'payment', 'refund_opened', jsonb_build_object('amount', pay.amount_halalas, 'reason', why)); outcome := 'refund';
      end if;
    end if;
  elsif p_type = 'refunded' then
    update public.refunds set status = 'refunded', settled_at = now() where payment_id = pay.id and status <> 'refunded' and amount_halalas = p_amount;
    if found then perform public.log_booking(b.id, 'payment', 'refunded', jsonb_build_object('amount', p_amount)); outcome := 'refunded'; else outcome := 'mismatch'; end if;
  end if;
  update public.payment_events set result = outcome, payment_id = pay.id where provider = p_provider and event_id = p_event;
  return outcome;
end $$;

create function refund_percent(b bookings, by_provider boolean) returns int language sql stable set search_path = '' as $$
  select case when by_provider then 100 else coalesce((select (x ->> 'percent')::int from jsonb_array_elements(b.snapshot -> 'policy' -> 'tiers') x
    where b.starts_at - now() >= make_interval(hours => (x ->> 'hours')::int) order by (x ->> 'hours')::int desc limit 1), 0) end
$$;
create function cancellation_quote(booking uuid) returns table (percent int, refund_halalas int) language sql stable security definer set search_path = '' as $$
  select public.refund_percent(b, false), case when b.status = 'confirmed' then round(b.total_halalas * public.refund_percent(b, false) / 100.0)::int else 0 end
  from public.bookings b where b.id = booking and b.user_id = auth.uid()
$$;
create function cancel_booking(booking uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings; mine boolean; amount int; pay uuid;
begin
  select * into b from public.bookings where id = booking for update;
  mine := b.user_id = auth.uid();
  if b.id is null or not (mine or public.can_edit(b.provider_id)) then raise exception 'not_found'; end if;
  if b.status = 'cancelled' then return; end if; -- repeating the request changes nothing
  if b.status not in ('pending_payment', 'confirmed') or (b.status = 'pending_payment' and not mine) or b.starts_at <= now() then raise exception 'cannot_cancel'; end if;
  if not mine and coalesce(btrim(why), '') = '' then raise exception 'reason_required'; end if;
  if b.status = 'confirmed' then
    amount := round(b.total_halalas * public.refund_percent(b, not mine) / 100.0)::int;
    select id into pay from public.payments p where p.booking_id = b.id and p.status = 'captured' and not exists (select 1 from public.refunds r where r.payment_id = p.id) limit 1;
  end if;
  update public.bookings set status = 'cancelled', cancelled_by = case when mine then 'traveller' else 'provider' end, cancel_reason = coalesce(nullif(btrim(why), ''), '-') where id = b.id;
  perform public.log_booking(b.id, case when mine then 'traveller' else 'provider' end, 'cancelled');
  if amount > 0 and pay is not null then
    insert into public.refunds (booking_id, payment_id, amount_halalas, reason) values (b.id, pay, amount, case when mine then 'traveller_cancelled' else 'provider_cancelled' end);
    perform public.log_booking(b.id, 'system', 'refund_opened', jsonb_build_object('amount', amount));
  end if;
end $$;
-- Run every minute by the server's owner. Places are already free without it; this only records what happened.
create function expire_holds() returns int language plpgsql security definer set search_path = '' as $$
declare b uuid; n int := 0;
begin
  for b in update public.bookings set status = 'expired' where status = 'pending_payment' and hold_expires_at <= now() returning id loop
    perform public.log_booking(b, 'system', 'expired'); n := n + 1;
  end loop;
  return n;
end $$;

-- Schedule changes now respect bookings. Rows are locked first, so a booking made at the same moment is seen.
create function clear_free_slots(ids bigint[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.slots where id = any (ids) order by id for update;
  delete from public.slots s where s.id = any (ids) and not exists (select 1 from public.bookings b where b.slot_id = s.id and public.takes_place(b));
end $$;
create or replace function rebuild_slots(exp uuid) returns void language plpgsql security definer set search_path = '' as $$
declare hit record; now_resource uuid;
begin
  perform public.clear_free_slots(array(select id from public.slots where experience_id = exp and starts_at > now()));
  select coalesce(e.lead_id, case p.kind when 'guide' then p.id else e.id end) into now_resource from public.experiences e join public.providers p on p.id = e.provider_id where e.id = exp;
  if exists (select 1 from public.slots where experience_id = exp and starts_at > now() and resource_id <> now_resource) then raise exception 'booked_lead'; end if;
  -- booked times that no longer fit the plan keep their travellers and take no new ones
  update public.slots s set closed = n.starts_at is null,
      capacity = greatest(coalesce(n.capacity, 0), (select sum(b.seats) from public.bookings b where b.slot_id = s.id and public.takes_place(b)))
    from public.slots k left join public.planned_slots(exp) n on n.starts_at = k.starts_at
    where s.id = k.id and k.experience_id = exp and k.starts_at > now();
  select e.title_ar, e.title_en into hit from public.planned_slots(exp) n
    join public.slots s on s.resource_id = n.resource_id and s.span && n.span and not (s.experience_id = exp and s.starts_at = n.starts_at) join public.experiences e on e.id = s.experience_id limit 1;
  if found then raise exception 'schedule_conflict|%|%', hit.title_ar, hit.title_en; end if;
  begin
    insert into public.slots (experience_id, starts_at, capacity, resource_id, span) select n.* from public.planned_slots(exp) n
      where not exists (select 1 from public.slots s where s.experience_id = exp and s.starts_at = n.starts_at);
  exception when exclusion_violation then
    select title_ar, title_en into hit from public.experiences where id = exp;
    raise exception 'schedule_conflict|%|%', hit.title_ar, hit.title_en;
  end;
end $$;
create or replace function add_day_off(provider uuid, first date, last date, why text) returns void language plpgsql security definer set search_path = '' as $$
declare ids bigint[];
begin
  if not public.can_edit(provider) then raise exception 'not_authorized'; end if;
  if first is null or last is null or last < first or last < public.today_riyadh() then raise exception 'date_range'; end if;
  ids := array(select s.id from public.slots s join public.experiences e on e.id = s.experience_id where provider in (e.provider_id, e.lead_id) and s.starts_at > now()
               and (s.starts_at at time zone 'Asia/Riyadh')::date between first and last);
  perform public.clear_free_slots(ids);
  if exists (select 1 from public.slots where id = any (ids)) then raise exception 'booked_days'; end if; -- the guide decides about each traveller first
  insert into public.availability_exceptions (provider_id, starts_on, ends_on, reason) values (provider, first, last, coalesce(btrim(why), ''));
  perform public.log_event('availability.changed', 'provider', provider);
end $$;
create or replace function set_buffer(provider uuid, minutes int) returns void language plpgsql security definer set search_path = '' as $$
declare e uuid;
begin
  if not public.can_edit(provider) then raise exception 'not_authorized'; end if;
  update public.providers set buffer_min = minutes where id = provider;
  perform public.clear_free_slots(array(select s.id from public.slots s join public.experiences x on x.id = s.experience_id where coalesce(x.lead_id, x.provider_id) = provider and s.starts_at > now()));
  for e in select id from public.experiences where coalesce(lead_id, provider_id) = provider loop perform public.rebuild_slots(e); end loop;
end $$;

-- Search counts real remaining places. Booked-out dates are skipped, not shown as available.
create or replace function search_experiences(p_text text, p_destination text, p_category text, p_language text, p_date date, p_party int, p_sort text)
returns table (id uuid, next_at timestamptz, seats int) language sql stable set search_path = '' as $$
  select e.id, s.starts_at, s.n
  from public.experiences e
  join public.destinations d on d.slug = e.destination
  join public.providers p on p.id = e.provider_id
  left join lateral (
    select x.starts_at, y.n from public.slots x cross join lateral (select public.seats_left(x.id) n) y
    where x.experience_id = e.id and x.starts_at > now() and y.n >= greatest(coalesce(p_party, 1), 1)
      and (p_date is null or (x.starts_at at time zone 'Asia/Riyadh')::date = p_date)
    order by x.starts_at limit 1) s on true
  where e.status = 'published' and public.is_live(e.provider_id) and (e.lead_id is null or public.is_live(e.lead_id))
    and (p_destination is null or e.destination = p_destination)
    and (p_category is null or e.category = p_category)
    and (p_language is null or p_language = any (e.languages))
    and (p_date is null or s.starts_at is not null)
    and (p_party is null or e.max_group >= p_party)
    and (p_text is null or position(lower(p_text) in lower(concat_ws(' ', e.title_ar, e.title_en, e.summary_ar, e.summary_en, d.name_ar, d.name_en, p.name_ar, p.name_en))) > 0)
  order by case when p_sort = 'price' then e.price_halalas end, s.starts_at nulls last, e.slug
$$;

revoke execute on all functions in schema public from public;
grant execute on function seats_left(bigint) to anon, authenticated;
grant execute on function start_booking(bigint, int, uuid), begin_payment(uuid, boolean), cancellation_quote(uuid), cancel_booking(uuid, text) to authenticated;
