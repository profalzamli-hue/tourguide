revoke all on schema public from public;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public revoke execute on functions from public;

create type app_role as enum ('tourist', 'guide', 'company_owner', 'company_staff', 'support_agent',
                              'compliance_officer', 'finance_officer', 'admin', 'super_admin');
create type provider_kind as enum ('guide', 'company');
create type application_status as enum ('submitted', 'approved', 'rejected');
create type license_status as enum ('verified', 'suspended');
create type experience_status as enum ('draft', 'in_review', 'published', 'suspended', 'archived');

create function today_riyadh() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Riyadh')::date
$$;

create table profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 80),
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create table user_roles (
  user_id uuid not null references profiles,
  role app_role not null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table destinations (
  slug text primary key,
  name_ar text not null, name_en text not null,
  summary_ar text not null, summary_en text not null,
  elevation_m int, elevation_source text,
  sort int not null,
  is_active boolean not null default true,
  check ((elevation_m is null) = (elevation_source is null)) -- no figure without its source
);

create table provider_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references profiles,
  kind provider_kind not null,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 80),
  license_number text not null check (license_number ~ '^[0-9A-Z/-]{4,30}$'),
  license_category text not null check (char_length(btrim(license_category)) between 2 and 80),
  license_expires_on date not null,
  registration_number text check (registration_number ~ '^[0-9]{10}$'),
  languages text[] not null default '{}' check (languages <@ array['ar','en','fr','ur','zh','es','de','tr']),
  base_destination text not null references destinations,
  bio text not null default '' check (char_length(bio) <= 600),
  status application_status not null default 'submitted',
  verification_source text, verification_note text,
  decision_reason text,
  decided_by uuid references profiles, decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (kind = 'guide' or registration_number is not null),
  check (cardinality(languages) > 0),
  check (status <> 'approved' or (verification_source is not null and verification_note is not null)),
  check (status <> 'rejected' or decision_reason is not null)
);
create unique index one_open_application on provider_applications (user_id) where status = 'submitted';

create table providers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  kind provider_kind not null,
  owner_id uuid not null references profiles,
  application_id uuid unique references provider_applications,
  name_ar text not null, name_en text not null,
  bio_ar text not null default '', bio_en text not null default '',
  languages text[] not null,
  specialties text[] not null default '{}',
  base_destination text not null references destinations,
  license_number text not null, license_category text not null,
  license_expires_on date not null,
  license_status license_status not null default 'verified',
  status_reason text,
  last_verified_at timestamptz not null default now(),
  is_demo boolean not null default false,
  unique (kind, license_number),
  check (license_status = 'verified' or status_reason is not null)
);
-- Commercial registration and staff are private to the company.
create table organizations (
  provider_id uuid primary key references providers,
  registration_number text not null unique
);
create table organization_members (
  provider_id uuid not null references organizations,
  user_id uuid not null references profiles,
  role app_role not null check (role in ('company_owner', 'company_staff')),
  primary key (provider_id, user_id)
);

create table experiences (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  provider_id uuid not null references providers,
  destination text not null references destinations,
  category text not null check (category in ('heritage', 'nature', 'food', 'craft', 'photo')),
  scene text not null,
  title_ar text not null, title_en text not null,
  summary_ar text not null, summary_en text not null,
  includes_ar text[] not null, includes_en text[] not null,
  excludes_ar text[] not null, excludes_en text[] not null,
  meeting_ar text not null, meeting_en text not null,
  safety_ar text not null, safety_en text not null,
  cancel_ar text not null, cancel_en text not null,
  languages text[] not null,
  duration_min int not null check (duration_min between 30 and 1440),
  effort int not null check (effort between 1 and 3),
  price_halalas int not null check (price_halalas > 0), -- integer minor units, never a float
  price_unit text not null check (price_unit in ('person', 'group')),
  max_group int not null check (max_group between 1 and 50),
  status experience_status not null default 'draft',
  is_demo boolean not null default false
);
create index on experiences (destination, category) where status = 'published';
create table slots (
  id bigint generated always as identity primary key,
  experience_id uuid not null references experiences,
  starts_at timestamptz not null,
  capacity int not null check (capacity >= 0),
  unique (experience_id, starts_at)
);

create table launch_gates (
  key text primary key,
  title_ar text not null, title_en text not null,
  approved_reference text, approved_on date, sort int not null,
  check ((approved_reference is null) = (approved_on is null))
);

create table audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid, action text not null, entity text not null, entity_id text not null,
  details jsonb not null default '{}'
);
create function audit_is_append_only() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'audit_append_only'; end $$;
create trigger audit_no_change before update or delete on audit_log for each row execute function audit_is_append_only();
create trigger audit_no_truncate before truncate on audit_log for each statement execute function audit_is_append_only();

-- Helpers read past row-level security on purpose; each answers one narrow question.
create function has_role(variadic wanted app_role[]) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
                 where r.user_id = auth.uid() and p.is_active and r.role = any (wanted))
$$;
create function is_member(provider uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organization_members m join public.profiles p on p.id = m.user_id
                 where m.provider_id = provider and m.user_id = auth.uid() and p.is_active)
$$;
create function manages(provider uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.providers where id = provider and owner_id = auth.uid()) or public.is_member(provider)
$$;
create function is_live(provider uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.providers where id = provider and license_status = 'verified'
                 and license_expires_on >= public.today_riyadh())
$$;
create function can_apply() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_active)
     and not exists (select 1 from public.user_roles where user_id = auth.uid() and role <> 'tourist')
$$;

do $$ declare t text; begin
  foreach t in array array['profiles','user_roles','destinations','provider_applications','providers','organizations',
                           'organization_members','experiences','slots','launch_gates','audit_log'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;

grant select on profiles, user_roles, provider_applications, organizations, organization_members, launch_gates, audit_log to authenticated;
grant select on destinations, providers, experiences, slots to anon, authenticated;
grant update (full_name, locale) on profiles to authenticated;
-- Column grant: an applicant cannot set the status, decision or verification fields.
grant insert (kind, display_name, license_number, license_category, license_expires_on, registration_number,
              languages, base_destination, bio) on provider_applications to authenticated;

create policy own on profiles for select to authenticated
  using (id = (select auth.uid()) or (select has_role('compliance_officer', 'admin', 'super_admin')));
create policy own_update on profiles for update to authenticated
  using (id = (select auth.uid()) and is_active) with check (id = (select auth.uid()));
create policy own on user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select has_role('admin', 'super_admin')));
create policy active on destinations for select to anon, authenticated using (is_active);

create policy own on provider_applications for select to authenticated
  using (user_id = (select auth.uid()) or (select has_role('compliance_officer', 'admin', 'super_admin')));
create policy apply on provider_applications for insert to authenticated
  with check (user_id = (select auth.uid()) and (select can_apply()) and license_expires_on >= today_riyadh());

-- An expired or suspended licence hides the provider and everything they offer at once; no job has to run.
create policy live on providers for select to anon, authenticated
  using (license_status = 'verified' and license_expires_on >= today_riyadh());
create policy own on providers for select to authenticated
  using (manages(id) or (select has_role('compliance_officer', 'admin', 'super_admin')));
create policy member on organizations for select to authenticated
  using (is_member(provider_id) or (select has_role('compliance_officer')));
create policy member on organization_members for select to authenticated using (is_member(provider_id));
create policy published on experiences for select to anon, authenticated using (status = 'published' and is_live(provider_id));
create policy own on experiences for select to authenticated using (manages(provider_id));
create policy visible on slots for select to anon, authenticated
  using (exists (select 1 from experiences e where e.id = experience_id));
create policy staff on launch_gates for select to authenticated
  using ((select has_role('compliance_officer', 'finance_officer', 'admin', 'super_admin')));
create policy staff on audit_log for select to authenticated
  using ((select has_role('compliance_officer', 'admin', 'super_admin')));

create function log_application() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (actor, action, entity, entity_id, details)
  values (new.user_id, 'application.submitted', 'provider_application', new.id::text, jsonb_build_object('kind', new.kind));
  return new;
end $$;
create trigger application_logged after insert on provider_applications for each row execute function log_application();

-- The only path to a provider role. Decision, public record, role and audit entry succeed or fail together.
create function decide_application(app_id uuid, approve boolean, source text, note text, reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.provider_applications; pid uuid := gen_random_uuid(); me uuid := auth.uid();
begin
  if not public.has_role('compliance_officer') then raise exception 'not_authorized'; end if;
  select * into a from public.provider_applications where id = app_id for update;
  if not found then raise exception 'not_found'; end if;
  if a.status <> 'submitted' then raise exception 'already_decided'; end if;
  if a.user_id = me then raise exception 'own_application'; end if;
  if not approve then
    if coalesce(btrim(reason), '') = '' then raise exception 'reason_required'; end if;
    update public.provider_applications set status = 'rejected', decision_reason = btrim(reason), decided_by = me, decided_at = now() where id = app_id;
  else
    if coalesce(source, '') not in ('ministry_inquiry', 'ministry_letter', 'demo') or coalesce(btrim(note), '') = '' then
      raise exception 'verification_required';
    end if;
    if a.license_expires_on < public.today_riyadh() then raise exception 'license_expired'; end if;
    if exists (select 1 from public.providers p where p.kind = a.kind and p.license_number = a.license_number)
       or exists (select 1 from public.organizations o where o.registration_number = a.registration_number) then
      raise exception 'license_in_use';
    end if;
    update public.provider_applications set status = 'approved', verification_source = source, verification_note = btrim(note),
      decided_by = me, decided_at = now() where id = app_id;
    insert into public.providers (id, slug, kind, owner_id, application_id, name_ar, name_en, bio_ar, bio_en, languages,
      base_destination, license_number, license_category, license_expires_on, is_demo)
    values (pid, 'p-' || left(pid::text, 8), a.kind, a.user_id, a.id, a.display_name, a.display_name, a.bio, a.bio, a.languages,
      a.base_destination, a.license_number, a.license_category, a.license_expires_on, source = 'demo');
    if a.kind = 'company' then
      insert into public.organizations values (pid, a.registration_number);
      insert into public.organization_members values (pid, a.user_id, 'company_owner');
    end if;
    insert into public.user_roles (user_id, role) values (a.user_id, case a.kind when 'guide' then 'guide'::public.app_role else 'company_owner' end)
      on conflict do nothing;
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, details)
  values (me, case when approve then 'application.approved' else 'application.rejected' end, 'provider_application', app_id::text,
          jsonb_strip_nulls(jsonb_build_object('source', source, 'note', note, 'reason', reason)));
end $$;

create function set_license_status(provider uuid, suspend boolean, reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role('compliance_officer') then raise exception 'not_authorized'; end if;
  if coalesce(btrim(reason), '') = '' then raise exception 'reason_required'; end if;
  update public.providers set license_status = case when suspend then 'suspended'::public.license_status else 'verified' end,
    status_reason = btrim(reason) where id = provider
    and license_status = case when suspend then 'verified'::public.license_status else 'suspended' end;
  if not found then raise exception 'not_found'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, details)
  values (auth.uid(), case when suspend then 'license.suspended' else 'license.reinstated' end, 'provider', provider::text,
          jsonb_build_object('reason', reason));
end $$;

-- The total shown to a traveller always comes from here, never from the page.
create function price_quote(experience uuid, party int) returns table (unit_halalas int, quantity int, total_halalas int)
language plpgsql stable set search_path = '' as $$
declare e public.experiences;
begin
  select * into e from public.experiences where id = experience;
  if not found then raise exception 'not_found'; end if;
  if party is null or party < 1 or party > e.max_group then raise exception 'party_size'; end if;
  unit_halalas := e.price_halalas;
  quantity := case e.price_unit when 'person' then party else 1 end;
  total_halalas := unit_halalas * quantity;
  return next;
end $$;

-- Search runs with the caller's own rights, so it can only return what the policies allow.
create function search_experiences(p_text text, p_destination text, p_category text, p_language text, p_date date, p_party int, p_sort text)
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
  where e.status = 'published' and public.is_live(e.provider_id)
    and (p_destination is null or e.destination = p_destination)
    and (p_category is null or e.category = p_category)
    and (p_language is null or p_language = any (e.languages))
    and (p_date is null or s.starts_at is not null)
    and (p_party is null or e.max_group >= p_party)
    and (p_text is null or position(lower(p_text) in lower(concat_ws(' ', e.title_ar, e.title_en, e.summary_ar, e.summary_en, d.name_ar, d.name_en, p.name_ar, p.name_en))) > 0)
  order by case when p_sort = 'price' then e.price_halalas end, s.starts_at nulls last, e.slug
$$;
create function search_providers(p_kind provider_kind, p_text text, p_destination text, p_language text)
returns table (id uuid, offers int, from_halalas int) language sql stable set search_path = '' as $$
  select p.id, count(e.id)::int, min(e.price_halalas)
  from public.providers p
  join public.destinations d on d.slug = p.base_destination
  left join public.experiences e on e.provider_id = p.id and e.status = 'published'
  where p.kind = p_kind and public.is_live(p.id)
    and (p_destination is null or p.base_destination = p_destination or exists
         (select 1 from public.experiences x where x.provider_id = p.id and x.destination = p_destination and x.status = 'published'))
    and (p_language is null or p_language = any (p.languages))
    and (p_text is null or position(lower(p_text) in lower(concat_ws(' ', p.name_ar, p.name_en, p.bio_ar, p.bio_en, d.name_ar, d.name_en))) > 0)
  group by p.id order by count(e.id) desc, p.slug
$$;

revoke execute on all functions in schema public from public;
grant execute on function today_riyadh(), has_role(app_role[]), is_member(uuid), manages(uuid), is_live(uuid), price_quote(uuid, int),
  search_experiences(text, text, text, text, date, int, text), search_providers(provider_kind, text, text, text) to anon, authenticated;
grant execute on function can_apply(), decide_application(uuid, boolean, text, text, text), set_license_status(uuid, boolean, text) to authenticated;

insert into launch_gates (key, title_ar, title_en, sort) values
('license', 'تصنيف نشاط سبر وترخيصه من وزارة السياحة', 'Ministry of Tourism classification and licence for Sabr', 1),
('providers', 'آلية رسمية للتحقق من رخص المرشدين والشركات', 'Official process for checking guide and company licences', 2),
('payments', 'عقد مع مزود دفع مرخص', 'Contract with a licensed payment provider', 3),
('privacy', 'الامتثال لنظام حماية البيانات الشخصية', 'Personal data protection (PDPL) compliance', 4),
('tax', 'المعالجة الضريبية والفوترة', 'Tax treatment and invoicing', 5),
('policies', 'مراجعة الشروط وسياسات الإلغاء نظاميًا', 'Legal review of terms and cancellation policies', 6),
('brand', 'فحص الاسم والعلامة التجارية', 'Name and trademark check', 7),
('safety', 'سلامة الأنشطة وخطة الطوارئ والدعم', 'Activity safety, emergency plan and support', 8),
('security', 'مراجعة أمنية مستقلة ونسخ احتياطي مجرَّب', 'Independent security review and tested backups', 9);
