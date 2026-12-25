-- After the review: a provider can decline one addition and leave the trip as it is, search forgives spelling, and a full date can be seen as full.
alter table booking_extras add column declined_at timestamptz, add column declined_why text check (char_length(declined_why) <= 200), add check (declined_at is null or done_at is null);
alter table refunds add column extra_id uuid unique references booking_extras, drop constraint refunds_payment_id_key, drop constraint refunds_reason_check,
  add constraint refunds_reason_check check (reason in ('traveller_cancelled', 'provider_cancelled', 'paid_after_expiry', 'paid_twice', 'extra_declined')), add check ((reason = 'extra_declined') = (extra_id is not null));
create unique index one_refund_of_the_rest on refunds (payment_id) where extra_id is null; -- a payment goes back once, apart from additions that were declined one by one

-- What is still to be delivered of what was paid: an addition already given back is not given back again.
create function still_owed(b bookings) returns int language sql stable security definer set search_path = '' as $$
  select b.total_halalas - coalesce((select sum(x.price_halalas) from public.booking_extras x where x.booking_id = b.id and x.declined_at is not null), 0)::int
$$;
create or replace function cancellation_quote(booking uuid) returns table (percent int, refund_halalas int) language sql stable security definer set search_path = '' as $$
  select public.refund_percent(b, false), case when b.status = 'confirmed' then round(public.still_owed(b) * public.refund_percent(b, false) / 100.0)::int else 0 end
  from public.bookings b where b.id = booking and b.user_id = auth.uid()
$$;
create or replace function cancel_booking(booking uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings; mine boolean; amount int; pay uuid;
begin
  select * into b from public.bookings where id = booking for update;
  mine := b.user_id = auth.uid();
  if b.id is null or not (mine or public.can_edit(b.provider_id)) then raise exception 'not_found'; end if;
  if b.status = 'cancelled' then return; end if; -- repeating the request changes nothing
  if b.status not in ('pending_payment', 'confirmed') or (b.status = 'pending_payment' and not mine) or b.starts_at <= now() then raise exception 'cannot_cancel'; end if;
  if not mine and coalesce(btrim(why), '') = '' then raise exception 'reason_required'; end if;
  if b.status = 'confirmed' then
    amount := round(public.still_owed(b) * public.refund_percent(b, not mine) / 100.0)::int;
    select id into pay from public.payments p where p.booking_id = b.id and p.status = 'captured' and not exists (select 1 from public.refunds r where r.payment_id = p.id and r.extra_id is null) limit 1;
  end if;
  update public.bookings set status = 'cancelled', cancelled_by = case when mine then 'traveller' else 'provider' end, cancel_reason = coalesce(nullif(btrim(why), ''), '-') where id = b.id;
  perform public.log_booking(b.id, case when mine then 'traveller' else 'provider' end, 'cancelled');
  if amount > 0 and pay is not null then
    insert into public.refunds (booking_id, payment_id, amount_halalas, reason) values (b.id, pay, amount, case when mine then 'traveller_cancelled' else 'provider_cancelled' end);
    perform public.log_booking(b.id, 'system', 'refund_opened', jsonb_build_object('amount', amount));
  end if;
end $$;

create or replace function receive_payment_event(p_provider text, p_event text, p_payment uuid, p_type text, p_amount int, p_currency text) returns text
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
    update public.refunds set status = 'refunded', settled_at = now() where id = (select r.id from public.refunds r where r.payment_id = pay.id and r.status <> 'refunded' and r.amount_halalas = p_amount order by r.created_at limit 1);
    if found then perform public.log_booking(b.id, 'payment', 'refunded', jsonb_build_object('amount', p_amount)); outcome := 'refunded'; else outcome := 'mismatch'; end if;
  end if;
  update public.payment_events set result = outcome, payment_id = pay.id where provider = p_provider and event_id = p_event;
  return outcome;
end $$;

create function decline_extra(extra uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
declare x public.booking_extras; b public.bookings; pay uuid;
begin
  select * into x from public.booking_extras where id = extra;
  if x.id is null then raise exception 'not_found'; end if;
  b := public.booking_i_run(x.booking_id);
  select * into x from public.booking_extras where id = extra for update;
  if x.declined_at is not null then return; end if; -- repeating the request changes nothing
  if x.done_at is not null or b.status not in ('confirmed', 'in_progress') then raise exception 'not_now'; end if;
  if char_length(btrim(coalesce(why, ''))) < 3 then raise exception 'reason_required'; end if;
  update public.booking_extras set declined_at = now(), declined_why = left(btrim(why), 200) where id = x.id;
  perform public.log_booking(b.id, 'provider', 'extra_declined', jsonb_build_object('kind', x.kind));
  select id into pay from public.payments where booking_id = b.id and status = 'captured' order by created_at limit 1;
  if pay is not null then
    insert into public.refunds (booking_id, payment_id, amount_halalas, reason, extra_id) values (b.id, pay, x.price_halalas, 'extra_declined', x.id);
    perform public.log_booking(b.id, 'system', 'refund_opened', jsonb_build_object('amount', x.price_halalas));
  end if;
  perform public.notify_person(b.user_id, b.id, 'extra_declined');
end $$;
create or replace function finish_extra(extra uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x public.booking_extras; b public.bookings;
begin
  select * into x from public.booking_extras where id = extra;
  b := public.booking_i_run(x.booking_id);
  if x.done_at is not null then return; end if;
  if x.declined_at is not null or b.status not in ('confirmed', 'in_progress', 'completed') then raise exception 'not_now'; end if;
  update public.booking_extras set done_at = now() where id = x.id;
  perform public.log_booking(b.id, 'provider', x.kind || '_done');
end $$;

-- Search as people type: no vowel marks, one form of alif, ya and ta marbuta, and the other names a thing goes by.
create function plain(t text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(translate(regexp_replace(lower(coalesce(t, '')), '[\u064B-\u0652\u0640]', '', 'g'), 'أإآٱىةؤئ', 'اااايهوي'), '(^|\s)ال(?=\S{3})', '\1', 'g')
$$;
create function also_called(category text) returns text language sql immutable set search_path = '' as $$
  select case category when 'hiking' then 'هايكنق هايكنج هايكينج مسير مشي درب جبل trek trail walk' when 'cycling' then 'دراجة دراجات درجة سيكل بايك bike bicycle' when 'nature' then 'طبيعة مشي درب walk'
    when 'photographer' then 'مصور تصوير صور كاميرا فيديو photographer photo video' when 'gift' then 'هدية هدايا ورد توصيل gift flowers' when 'car' then 'سيارة سيارات تأجير أجار إيجار استئجار rent rental hire' when 'transfer' then 'سائق نقل مطار توصيل driver airport transfer'
    when 'stay' then 'سكن إقامة فندق منتجع نزل بيت hotel resort lodge' when 'food' then 'أكل طعام مطعم عشاء فطور غداء مائدة food dinner breakfast' when 'market' then 'سوق أسواق شعبي تسوق market souk' when 'museum' then 'متحف متاحف تراث museum'
    when 'stories' then 'سمر قصص حكاية راوي رواية سهرة story stories evening' when 'craft' then 'حرفة حرف يدوي قط craft' when 'heritage' then 'تراث قرية تاريخ heritage history' when 'photo' then 'تصوير صور photo' else '' end
$$;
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
    and (p_text is null or not exists (select 1 from regexp_split_to_table(public.plain(p_text), '\s+') w where w <> '' and position(w in public.plain(concat_ws(' ', e.title_ar, e.title_en, e.summary_ar, e.summary_en, d.name_ar, d.name_en, p.name_ar, p.name_en, public.also_called(e.category)))) = 0))
  order by case when p_sort = 'price' then e.price_halalas end, s.starts_at nulls last, e.slug
$$;
revoke execute on function still_owed(bookings), decline_extra(uuid, text), plain(text), also_called(text) from public, anon, authenticated;
grant execute on function decline_extra(uuid, text) to authenticated;
grant execute on function plain(text), also_called(text) to anon, authenticated;
