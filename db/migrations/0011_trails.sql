-- Hiking and cycling: distance and climb are part of what a traveller must know before booking.
alter table experiences drop constraint experiences_category_check, add constraint experiences_category_check check (category in ('heritage', 'nature', 'food', 'craft', 'photo', 'hiking', 'cycling')),
  add column distance_m int check (distance_m between 200 and 100000), add column climb_m int check (climb_m between 0 and 4000);
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid = 'public.providers'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%specialties%';
  execute format('alter table public.providers drop constraint %I', c);
end $$;
alter table providers add constraint providers_specialties_known check (specialties <@ array['heritage', 'nature', 'food', 'craft', 'photo', 'hiking', 'cycling']);

alter function check_content(uuid, jsonb) rename to check_content_basics;
create function check_content(provider uuid, c jsonb) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.check_content_basics(provider, c);
  if c ->> 'category' in ('hiking', 'cycling') and (c ->> 'distance_m' is null or c ->> 'climb_m' is null) then raise exception 'trail_facts'; end if;
end $$;
create or replace function apply_content(exp uuid, c jsonb) returns void language sql security definer set search_path = '' as $$
  update public.experiences e set (destination, category, scene, title_ar, title_en, summary_ar, summary_en, includes_ar, includes_en, excludes_ar, excludes_en,
      meeting_ar, meeting_en, safety_ar, safety_en, cancel_ar, cancel_en, languages, duration_min, effort, price_halalas, price_unit, max_group, lead_id, distance_m, climb_m)
    = (select n.destination, n.category, n.scene, n.title_ar, n.title_en, n.summary_ar, n.summary_en, n.includes_ar, n.includes_en, n.excludes_ar, n.excludes_en,
      n.meeting_ar, n.meeting_en, n.safety_ar, n.safety_en, n.cancel_ar, n.cancel_en, n.languages, n.duration_min, n.effort, n.price_halalas, n.price_unit, n.max_group, n.lead_id, n.distance_m, n.climb_m
      from jsonb_populate_record(e, c) n)
  where e.id = exp
$$;
revoke execute on function check_content(uuid, jsonb), check_content_basics(uuid, jsonb) from public;
