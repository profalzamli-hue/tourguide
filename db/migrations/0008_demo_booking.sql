-- Stands in for the payment provider in the demo. No money, no card, no network. Not installed on a real server.
create function demo_payment(payment uuid, succeed boolean) returns text language plpgsql security definer set search_path = '' as $$
declare p public.payments;
begin
  select x.* into p from public.payments x join public.bookings b on b.id = x.booking_id where x.id = payment and b.user_id = auth.uid();
  if p.id is null then raise exception 'not_found'; end if;
  return public.receive_payment_event('demo', 'evt_' || gen_random_uuid(), p.id, case when succeed then 'captured' else 'failed' end, p.amount_halalas, p.currency);
end $$;
create function demo_refund(refund uuid) returns text language plpgsql security definer set search_path = '' as $$
declare r public.refunds;
begin
  select x.* into r from public.refunds x join public.bookings b on b.id = x.booking_id where x.id = refund and b.user_id = auth.uid();
  if r.id is null then raise exception 'not_found'; end if;
  return public.receive_payment_event('demo', 'evt_' || gen_random_uuid(), r.payment_id, 'refunded', r.amount_halalas, 'SAR');
end $$;
revoke execute on function demo_payment(uuid, boolean), demo_refund(uuid) from public;
grant execute on function demo_payment(uuid, boolean), demo_refund(uuid) to authenticated;

-- One confirmed booking, so the guide office and "My trips" are not empty at first sight.
do $$ declare b uuid; s bigint; begin
  perform set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-000000000002"}', true);
  select x.id into s from slots x join experiences e on e.id = x.experience_id where e.slug = 'old-abha-morning' and x.starts_at > now() + interval '4 days' order by x.starts_at limit 1;
  if s is not null and is_live('00000000-0000-4000-8000-000000000101') then
    b := start_booking(s, 2, gen_random_uuid());
    perform demo_payment(begin_payment(b, true), true);
  end if;
  perform set_config('request.jwt.claims', '', true);
end $$;

-- English pages showed Arabic demo names and categories.
update providers set license_category = 'DEMO' where license_category = 'فئة تجريبية';
drop function demo_accounts();
create function demo_accounts() returns table (id uuid, name_ar text, name_en text, role app_role) language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, coalesce(n.name, p.full_name), r.role from public.profiles p join public.user_roles r on r.user_id = p.id
  left join (values (1, 'Noura (demo traveller)'), (11, 'Salem (demo guide)'), (12, 'Reem (demo guide)'), (13, 'Faris (demo guide)'), (14, 'Majed (expired licence)'), (15, 'Hani (suspended licence)'),
    (16, 'Lama (application under review)'), (21, 'Owner of Al Dabab demo company'), (22, 'Owner of Al Hajar demo company'), (23, 'Huda (Al Hajar staff)'), (31, 'Compliance officer'), (32, 'Platform admin')) n(i, name)
    on p.id = ('00000000-0000-4000-8000-' || lpad(n.i::text, 12, '0'))::uuid
  where p.is_demo order by p.id
$$;
revoke execute on function demo_accounts() from public;
grant execute on function demo_accounts() to anon, authenticated;
