-- M1: availability, versioned experiences, licence renewal, company team and guides.
create extension if not exists btree_gist;

create table settings (key text primary key, value jsonb not null);
insert into settings values ('license_reminder_days', '[60, 30, 7]'), ('slot_horizon_days', '60');

alter table providers add column buffer_min int not null default 30 check (buffer_min between 0 and 240);
alter table organization_members add column can_edit boolean not null default false;
update organization_members set can_edit = true where role = 'company_owner';
alter table experiences add column lead_id uuid references providers; -- the licensed guide who leads a company's experience

create table company_guides (
  company_id uuid not null references organizations,
  guide_id uuid not null references providers,
  status text not null default 'invited' check (status in ('invited', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (company_id, guide_id)
);
create table organization_invites (
  code text primary key,
  provider_id uuid not null references organizations,
  can_edit boolean not null,
  expires_at timestamptz not null default now() + interval '7 days'
);

create table availability_rules (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid not null references experiences,
  weekday int not null check (weekday between 0 and 6), -- 0 = Sunday
  start_time time not null,
  capacity int not null check (capacity between 1 and 50),
  unique (experience_id, weekday, start_time)
);
create table availability_exceptions (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references providers,
  starts_on date not null, ends_on date not null,
  reason text not null default '' check (char_length(reason) <= 200),
  check (ends_on >= starts_on)
);

-- A person cannot be in two places: one resource, no overlapping time, including travel time between tours.
-- The constraint holds across companies and under simultaneous requests.
delete from slots;
alter table slots add column resource_id uuid not null, add column span tstzrange not null,
  add constraint slots_no_overlap exclude using gist (resource_id with =, span with &&);
revoke select on slots from anon, authenticated;
grant select (id, experience_id, starts_at, capacity) on slots to anon, authenticated;

create table experience_versions (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid not null references experiences,
  version int not null,
  content jsonb not null,
  status text not null default 'draft' check (status in ('draft', 'in_review', 'published', 'rejected', 'superseded')),
  reason text,
  updated_at timestamptz not null default now(),
  unique (experience_id, version),
  check (status <> 'rejected' or reason is not null)
);
create unique index one_open_version on experience_versions (experience_id) where status in ('draft', 'in_review', 'rejected');
create unique index one_published_version on experience_versions (experience_id) where status = 'published';

create table license_renewals (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references providers,
  new_expires_on date not null,
  status application_status not null default 'submitted',
  verification_source text, verification_note text, decision_reason text,
  decided_by uuid references profiles, decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'approved' or (verification_source is not null and verification_note is not null)),
  check (status <> 'rejected' or decision_reason is not null)
);
create unique index one_open_renewal on license_renewals (provider_id) where status = 'submitted';

create function can_edit(provider uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_active) and (
    exists (select 1 from public.providers where id = provider and owner_id = auth.uid())
    or exists (select 1 from public.organization_members where provider_id = provider and user_id = auth.uid() and can_edit))
$$;
create function is_owner(provider uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.providers p join public.profiles u on u.id = p.owner_id where p.id = provider and p.owner_id = auth.uid() and u.is_active)
$$;
create function log_event(action text, entity text, entity_id uuid, details jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor, action, entity, entity_id, details) values (auth.uid(), action, entity, entity_id::text, details)
$$;

-- What an experience currently shows, in the same shape an edit is stored in.
create function experience_content(e experiences) returns jsonb language sql stable set search_path = '' as $$
  select to_jsonb(e) - array['id', 'slug', 'provider_id', 'status', 'is_demo']
$$;
insert into experience_versions (experience_id, version, content, status)
  select e.id, 1, experience_content(e), case when e.status = 'published' then 'published' else 'draft' end from experiences e;

do $$ declare t text; begin
  foreach t in array array['settings', 'company_guides', 'organization_invites', 'availability_rules', 'availability_exceptions',
                           'experience_versions', 'license_renewals'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
  end loop;
end $$;
create policy everyone on settings for select to authenticated using (true);
create policy both_sides on company_guides for select to authenticated using (manages(company_id) or manages(guide_id));
create policy owner on organization_invites for select to authenticated using (is_owner(provider_id));
create policy own on availability_rules for select to authenticated
  using (exists (select 1 from experiences e where e.id = experience_id and manages(e.provider_id)));
create policy own on availability_exceptions for select to authenticated using (manages(provider_id));
create policy own on experience_versions for select to authenticated
  using (exists (select 1 from experiences e where e.id = experience_id and manages(e.provider_id)) or (select has_role('admin', 'super_admin')));
create policy own on license_renewals for select to authenticated
  using (manages(provider_id) or (select has_role('compliance_officer', 'admin', 'super_admin')));

-- An experience also needs its leading guide's licence to be valid. Admins see everything they must review.
drop policy published on experiences;
create policy published on experiences for select to anon, authenticated
  using (status = 'published' and is_live(provider_id) and (lead_id is null or is_live(lead_id)));
create policy leads on experiences for select to authenticated using (lead_id is not null and manages(lead_id));
create policy review on experiences for select to authenticated using ((select has_role('admin', 'super_admin')));

grant update (bio_ar, bio_en, specialties, buffer_min) on providers to authenticated;
alter table providers add check (char_length(bio_ar) <= 600 and char_length(bio_en) <= 600),
  add check (specialties <@ array['heritage', 'nature', 'food', 'craft', 'photo']);
create policy edit on providers for update to authenticated using (can_edit(id)) with check (can_edit(id));

-- Dates an experience should run on: its weekly rules, minus days off, within the licences and the horizon.
create function planned_slots(exp uuid) returns table (experience_id uuid, starts_at timestamptz, capacity int, resource_id uuid, span tstzrange)
language sql stable security definer set search_path = '' as $$
  select e.id, t.at, least(r.capacity, e.max_group), coalesce(e.lead_id, case p.kind when 'guide' then p.id else e.id end),
         tstzrange(t.at, t.at + make_interval(mins => e.duration_min + coalesce(g.buffer_min, p.buffer_min)))
  from public.experiences e
  join public.providers p on p.id = e.provider_id
  left join public.providers g on g.id = e.lead_id
  join public.availability_rules r on r.experience_id = e.id
  cross join lateral generate_series(public.today_riyadh()::timestamp,
    least(public.today_riyadh() + (select value::text::int from public.settings where key = 'slot_horizon_days'), p.license_expires_on, g.license_expires_on)::timestamp, interval '1 day') d
  cross join lateral (select (d + r.start_time) at time zone 'Asia/Riyadh' as at) t
  where e.id = exp and e.status <> 'archived' and extract(dow from d) = r.weekday and t.at > now()
    and not exists (select 1 from public.availability_exceptions x
                    where x.provider_id in (e.provider_id, e.lead_id) and d::date between x.starts_on and x.ends_on)
$$;
-- No bookings exist yet, so future slots can be replaced. M2 must keep the ones that are held or booked.
create function rebuild_slots(exp uuid) returns void language plpgsql security definer set search_path = '' as $$
declare hit record;
begin
  delete from public.slots where experience_id = exp and starts_at > now();
  select e.title_ar, e.title_en into hit from public.planned_slots(exp) n
    join public.slots s on s.resource_id = n.resource_id and s.span && n.span join public.experiences e on e.id = s.experience_id limit 1;
  if found then raise exception 'schedule_conflict|%|%', hit.title_ar, hit.title_en; end if;
  begin
    insert into public.slots (experience_id, starts_at, capacity, resource_id, span) select * from public.planned_slots(exp);
  exception when exclusion_violation then -- two of its own times overlap, or another request got there first
    select title_ar, title_en into hit from public.experiences where id = exp;
    raise exception 'schedule_conflict|%|%', hit.title_ar, hit.title_en;
  end;
end $$;
-- Adds newly reachable days. Run daily by the server's owner; the demo runs it at start.
create function roll_slots() returns void language sql security definer set search_path = '' as $$
  insert into public.slots (experience_id, starts_at, capacity, resource_id, span)
  select n.* from public.experiences e cross join lateral public.planned_slots(e.id) n on conflict do nothing
$$;

create function editable_experience(exp uuid) returns experiences language plpgsql stable security definer set search_path = '' as $$
declare e public.experiences;
begin
  select * into e from public.experiences where id = exp;
  if not found or not public.can_edit(e.provider_id) then raise exception 'not_authorized'; end if;
  return e;
end $$;

create function add_rules(exp uuid, weekdays int[], at time, places int) returns void language plpgsql security definer set search_path = '' as $$
declare e public.experiences := public.editable_experience(exp);
begin
  if cardinality(weekdays) = 0 then raise exception 'weekday_required'; end if;
  if places is null or places < 1 or places > e.max_group then raise exception 'capacity_limit'; end if;
  begin
    insert into public.availability_rules (experience_id, weekday, start_time, capacity) select exp, unnest(weekdays), at, places;
  exception when unique_violation then raise exception 'duplicate_rule'; end;
  perform public.rebuild_slots(exp);
  perform public.log_event('availability.changed', 'experience', exp);
end $$;
create function remove_rule(rule uuid) returns void language plpgsql security definer set search_path = '' as $$
declare exp uuid;
begin
  select experience_id into exp from public.availability_rules where id = rule;
  perform public.editable_experience(exp);
  delete from public.availability_rules where id = rule;
  perform public.rebuild_slots(exp);
  perform public.log_event('availability.changed', 'experience', exp);
end $$;
create function add_day_off(provider uuid, first date, last date, why text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_edit(provider) then raise exception 'not_authorized'; end if;
  if first is null or last is null or last < first or last < public.today_riyadh() then raise exception 'date_range'; end if;
  insert into public.availability_exceptions (provider_id, starts_on, ends_on, reason) values (provider, first, last, coalesce(btrim(why), ''));
  delete from public.slots s using public.experiences e where e.id = s.experience_id and provider in (e.provider_id, e.lead_id) and s.starts_at > now()
    and (s.starts_at at time zone 'Asia/Riyadh')::date between first and last;
  perform public.log_event('availability.changed', 'provider', provider);
end $$;
create function remove_day_off(day_off uuid) returns void language plpgsql security definer set search_path = '' as $$
declare p uuid;
begin
  select provider_id into p from public.availability_exceptions where id = day_off;
  if p is null or not public.can_edit(p) then raise exception 'not_authorized'; end if;
  delete from public.availability_exceptions where id = day_off;
  perform public.roll_slots();
  perform public.log_event('availability.changed', 'provider', p);
end $$;
create function set_buffer(provider uuid, minutes int) returns void language plpgsql security definer set search_path = '' as $$
declare e uuid;
begin
  if not public.can_edit(provider) then raise exception 'not_authorized'; end if;
  update public.providers set buffer_min = minutes where id = provider;
  delete from public.slots s using public.experiences x where x.id = s.experience_id and coalesce(x.lead_id, x.provider_id) = provider and s.starts_at > now();
  for e in select id from public.experiences where coalesce(lead_id, provider_id) = provider loop perform public.rebuild_slots(e); end loop;
end $$;
revoke update (buffer_min) on providers from authenticated;

create function check_content(provider uuid, c jsonb) returns void language plpgsql stable security definer set search_path = '' as $$
declare k text; lead uuid := (c ->> 'lead_id')::uuid; p public.providers;
begin
  select * into p from public.providers where id = provider;
  foreach k in array array['title_ar', 'title_en'] loop
    if char_length(btrim(coalesce(c ->> k, ''))) not between 3 and 80 then raise exception 'content_invalid'; end if;
  end loop;
  foreach k in array array['summary_ar', 'summary_en', 'meeting_ar', 'meeting_en', 'safety_ar', 'safety_en'] loop
    if char_length(btrim(coalesce(c ->> k, ''))) not between 3 and 600 then raise exception 'content_invalid'; end if;
  end loop;
  foreach k in array array['includes_ar', 'includes_en', 'excludes_ar', 'excludes_en'] loop
    if jsonb_typeof(c -> k) is distinct from 'array' or jsonb_array_length(c -> k) > 12 then raise exception 'content_invalid'; end if;
  end loop;
  if jsonb_array_length(c -> 'languages') = 0 or not (c -> 'languages') <@ to_jsonb(coalesce((select languages from public.providers where id = lead), p.languages)) then
    raise exception 'language_not_licensed';
  end if;
  if lead is not null and (p.kind <> 'company' or not exists (select 1 from public.company_guides where company_id = provider and guide_id = lead and status = 'accepted')) then
    raise exception 'guide_not_linked';
  end if;
end $$;
create function apply_content(exp uuid, c jsonb) returns void language sql security definer set search_path = '' as $$
  update public.experiences e set (destination, category, scene, title_ar, title_en, summary_ar, summary_en, includes_ar, includes_en, excludes_ar, excludes_en,
      meeting_ar, meeting_en, safety_ar, safety_en, cancel_ar, cancel_en, languages, duration_min, effort, price_halalas, price_unit, max_group, lead_id)
    = (select n.destination, n.category, n.scene, n.title_ar, n.title_en, n.summary_ar, n.summary_en, n.includes_ar, n.includes_en, n.excludes_ar, n.excludes_en,
      n.meeting_ar, n.meeting_en, n.safety_ar, n.safety_en, n.cancel_ar, n.cancel_en, n.languages, n.duration_min, n.effort, n.price_halalas, n.price_unit, n.max_group, n.lead_id
      from jsonb_populate_record(e, c) n)
  where e.id = exp
$$;

-- Saving never touches what visitors see: it writes a draft version. A brand-new experience starts hidden.
create function save_experience(exp uuid, provider uuid, c jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare e public.experiences; v public.experience_versions; id uuid := exp;
begin
  -- The cancellation text is a platform policy awaiting legal review, not the provider's to write.
  c := (c - array['id', 'slug', 'provider_id', 'status', 'is_demo'])
    || jsonb_build_object('cancel_ar', 'تُعرض هنا سياسة الإلغاء المعتمدة بعد مراجعتها نظاميًا.', 'cancel_en', 'The approved cancellation policy will appear here after legal review.');
  if exp is null then
    if not public.can_edit(provider) then raise exception 'not_authorized'; end if;
    perform public.check_content(provider, c);
    id := gen_random_uuid();
    e := jsonb_populate_record(null::public.experiences, c || jsonb_build_object('id', id, 'slug', 'e-' || left(id::text, 8), 'provider_id', provider,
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
create function submit_experience(exp uuid) returns void language plpgsql security definer set search_path = '' as $$
declare e public.experiences := public.editable_experience(exp); c jsonb;
begin
  if not public.is_live(e.provider_id) then raise exception 'license_not_live'; end if;
  select content into c from public.experience_versions where experience_id = exp and status in ('draft', 'rejected') for update;
  if c is null then raise exception 'nothing_to_submit'; end if;
  if (select kind from public.providers where id = e.provider_id) = 'company' and c ->> 'lead_id' is null then raise exception 'lead_required'; end if;
  perform public.check_content(e.provider_id, c);
  update public.experience_versions set status = 'in_review', reason = null, updated_at = now() where experience_id = exp and status in ('draft', 'rejected');
  if e.status = 'draft' then update public.experiences set status = 'in_review' where id = exp; end if;
  perform public.log_event('experience.submitted', 'experience', exp);
end $$;
create function decide_experience(version_id uuid, approve boolean, why text) returns void language plpgsql security definer set search_path = '' as $$
declare v public.experience_versions; e public.experiences;
begin
  if not public.has_role('admin', 'super_admin') then raise exception 'not_authorized'; end if;
  select * into v from public.experience_versions where id = version_id for update;
  if v.id is null then raise exception 'not_found'; end if;
  if v.status <> 'in_review' then raise exception 'already_decided'; end if;
  select * into e from public.experiences where id = v.experience_id;
  if public.manages(e.provider_id) then raise exception 'own_application'; end if;
  if approve then
    if not public.is_live(e.provider_id) or not public.is_live(coalesce((v.content ->> 'lead_id')::uuid, e.provider_id)) then raise exception 'license_not_live'; end if;
    perform public.check_content(e.provider_id, v.content);
    update public.experience_versions set status = 'superseded' where experience_id = e.id and status = 'published';
    update public.experience_versions set status = 'published', updated_at = now() where id = v.id;
    perform public.apply_content(e.id, v.content);
    update public.experiences set status = 'published' where id = e.id and status in ('draft', 'in_review');
    perform public.rebuild_slots(e.id);
  else
    if coalesce(btrim(why), '') = '' then raise exception 'reason_required'; end if;
    update public.experience_versions set status = 'rejected', reason = btrim(why), updated_at = now() where id = v.id;
    update public.experiences set status = 'draft' where id = e.id and status = 'in_review';
  end if;
  perform public.log_event(case when approve then 'experience.published' else 'experience.returned' end, 'experience', e.id, jsonb_build_object('version', v.version, 'reason', why));
end $$;
create function pause_experience(exp uuid, pause boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.editable_experience(exp);
  update public.experiences set status = case when pause then 'suspended'::public.experience_status else 'published' end
    where id = exp and status = case when pause then 'published'::public.experience_status else 'suspended' end;
  if not found then raise exception 'not_found'; end if;
  perform public.log_event(case when pause then 'experience.paused' else 'experience.resumed' end, 'experience', exp);
end $$;

create function request_renewal(provider uuid, new_date date) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner(provider) then raise exception 'not_authorized'; end if;
  if new_date is null or new_date <= greatest(public.today_riyadh(), (select license_expires_on from public.providers where id = provider)) then raise exception 'renewal_date'; end if;
  begin insert into public.license_renewals (provider_id, new_expires_on) values (provider, new_date);
  exception when unique_violation then raise exception 'already_open'; end;
  perform public.log_event('renewal.submitted', 'provider', provider);
end $$;
create function decide_renewal(renewal uuid, approve boolean, source text, note text, why text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.license_renewals;
begin
  if not public.has_role('compliance_officer') then raise exception 'not_authorized'; end if;
  select * into r from public.license_renewals where id = renewal for update;
  if r.id is null then raise exception 'not_found'; end if;
  if r.status <> 'submitted' then raise exception 'already_decided'; end if;
  if public.manages(r.provider_id) then raise exception 'own_application'; end if;
  if approve then
    if coalesce(source, '') not in ('ministry_inquiry', 'ministry_letter', 'demo') or coalesce(btrim(note), '') = '' then raise exception 'verification_required'; end if;
    if r.new_expires_on < public.today_riyadh() then raise exception 'license_expired'; end if;
    update public.license_renewals set status = 'approved', verification_source = source, verification_note = btrim(note), decided_by = auth.uid(), decided_at = now() where id = renewal;
    update public.providers set license_expires_on = r.new_expires_on, last_verified_at = now() where id = r.provider_id;
    perform public.roll_slots();
  else
    if coalesce(btrim(why), '') = '' then raise exception 'reason_required'; end if;
    update public.license_renewals set status = 'rejected', decision_reason = btrim(why), decided_by = auth.uid(), decided_at = now() where id = renewal;
  end if;
  perform public.log_event(case when approve then 'renewal.approved' else 'renewal.rejected' end, 'provider', r.provider_id, jsonb_strip_nulls(jsonb_build_object('source', source, 'note', note, 'reason', why)));
end $$;

create function create_invite(provider uuid, editor boolean) returns text language plpgsql security definer set search_path = '' as $$
declare c text := upper(left(replace(gen_random_uuid()::text, '-', ''), 10));
begin
  if not public.is_owner(provider) then raise exception 'not_authorized'; end if;
  insert into public.organization_invites (code, provider_id, can_edit) values (c, provider, editor);
  perform public.log_event('team.invited', 'provider', provider);
  return c;
end $$;
create function join_company(invite text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.organization_invites;
begin
  if not public.can_apply() or exists (select 1 from public.provider_applications where user_id = auth.uid() and status = 'submitted') then raise exception 'cannot_join'; end if;
  delete from public.organization_invites where code = upper(btrim(invite)) and expires_at > now() returning * into i; -- single use
  if i.code is null then raise exception 'invite_invalid'; end if;
  insert into public.organization_members (provider_id, user_id, role, can_edit) values (i.provider_id, auth.uid(), 'company_staff', i.can_edit);
  insert into public.user_roles (user_id, role) values (auth.uid(), 'company_staff');
  perform public.log_event('team.joined', 'provider', i.provider_id);
end $$;
create function remove_member(provider uuid, member uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner(provider) then raise exception 'not_authorized'; end if;
  delete from public.organization_members where provider_id = provider and user_id = member and role = 'company_staff';
  if not found then raise exception 'not_found'; end if;
  delete from public.user_roles where user_id = member and role = 'company_staff';
  perform public.log_event('team.removed', 'provider', provider, jsonb_build_object('member', member));
end $$;
create function team(provider uuid) returns table (user_id uuid, full_name text, role app_role, can_edit boolean) language sql stable security definer set search_path = '' as $$
  select m.user_id, p.full_name, m.role, m.can_edit from public.organization_members m join public.profiles p on p.id = m.user_id
  where m.provider_id = provider and public.is_member(provider) order by m.role, p.full_name
$$;

create function invite_guide(company uuid, guide uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_edit(company) then raise exception 'not_authorized'; end if;
  if not public.is_live(guide) or (select kind from public.providers where id = guide) <> 'guide' then raise exception 'license_not_live'; end if;
  insert into public.company_guides (company_id, guide_id) values (company, guide) on conflict do nothing;
  perform public.log_event('guide.invited', 'provider', guide);
end $$;
create function answer_company(company uuid, guide uuid, accept boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner(guide) then raise exception 'not_authorized'; end if;
  if accept then update public.company_guides set status = 'accepted' where company_id = company and guide_id = guide;
  else perform public.end_link(company, guide); return; end if;
  if not found then raise exception 'not_found'; end if;
  perform public.log_event('guide.accepted', 'provider', guide);
end $$;
create function end_link(company uuid, guide uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.is_owner(guide) or public.can_edit(company)) then raise exception 'not_authorized'; end if;
  if exists (select 1 from public.experiences e where e.provider_id = company and e.lead_id = guide and e.status <> 'archived')
     or exists (select 1 from public.experience_versions v join public.experiences e on e.id = v.experience_id
                where e.provider_id = company and v.status in ('draft', 'in_review') and v.content ->> 'lead_id' = guide::text) then raise exception 'guide_assigned'; end if;
  delete from public.company_guides where company_id = company and guide_id = guide;
  if not found then raise exception 'not_found'; end if;
  perform public.log_event('guide.unlinked', 'provider', guide);
end $$;

create or replace function search_experiences(p_text text, p_destination text, p_category text, p_language text, p_date date, p_party int, p_sort text)
returns table (id uuid, next_at timestamptz, seats int) language sql stable set search_path = '' as $$
  select e.id, s.starts_at, s.capacity
  from public.experiences e
  join public.destinations d on d.slug = e.destination
  join public.providers p on p.id = e.provider_id
  left join lateral (
    select starts_at, capacity from public.slots
    where experience_id = e.id and starts_at > now() and capacity >= greatest(coalesce(p_party, 1), 1)
      and (p_date is null or (starts_at at time zone 'Asia/Riyadh')::date = p_date)
    order by starts_at limit 1) s on true
  where e.status = 'published' and public.is_live(e.provider_id) and (e.lead_id is null or public.is_live(e.lead_id))
    and (p_destination is null or e.destination = p_destination)
    and (p_category is null or e.category = p_category)
    and (p_language is null or p_language = any (e.languages))
    and (p_date is null or s.starts_at is not null)
    and (p_party is null or e.max_group >= p_party)
    and (p_text is null or position(lower(p_text) in lower(concat_ws(' ', e.title_ar, e.title_en, e.summary_ar, e.summary_en, d.name_ar, d.name_en, p.name_ar, p.name_en))) > 0)
  order by case when p_sort = 'price' then e.price_halalas end, s.starts_at nulls last, e.slug
$$;

-- Internal functions stay closed; only these are callable.
revoke execute on all functions in schema public from public;
grant execute on function can_edit(uuid), is_owner(uuid) to anon, authenticated;
grant execute on function add_rules(uuid, int[], time, int), remove_rule(uuid), add_day_off(uuid, date, date, text), remove_day_off(uuid), set_buffer(uuid, int),
  save_experience(uuid, uuid, jsonb), submit_experience(uuid), decide_experience(uuid, boolean, text), pause_experience(uuid, boolean),
  request_renewal(uuid, date), decide_renewal(uuid, boolean, text, text, text), create_invite(uuid, boolean), join_company(text), remove_member(uuid, uuid), team(uuid),
  invite_guide(uuid, uuid), answer_company(uuid, uuid, boolean), end_link(uuid, uuid) to authenticated;
grant execute on function experience_content(experiences) to authenticated;
