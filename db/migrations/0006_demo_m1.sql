-- Demo data for M1. Everyone and everything here is invented.
insert into availability_rules (experience_id, weekday, start_time, capacity) select experience_id, weekday, make_time(hour, 0, 0), capacity from demo_schedule;
drop function refresh_demo_slots();
drop table demo_schedule;

insert into profiles (id, full_name, locale, is_demo) values ('00000000-0000-4000-8000-000000000023', 'هدى (موظفة شركة الحجر)', 'ar', true);
insert into user_roles (user_id, role) values ('00000000-0000-4000-8000-000000000023', 'company_staff');
insert into organization_members (provider_id, user_id, role) values ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000023', 'company_staff');

insert into company_guides (company_id, guide_id, status) values
  ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000101', 'accepted'),
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000103', 'invited');
update experiences set lead_id = '00000000-0000-4000-8000-000000000101' where slug = 'khamis-market';
update experience_versions v set content = experience_content(e) from experiences e where e.id = v.experience_id and e.slug = 'khamis-market';

insert into experience_versions (experience_id, version, content, status)
  select id, 2, experience_content(e) || '{"price_halalas": 65000, "summary_ar": "جولة عائلية بين البيوت متعددة الطوابق، وزيارة لمتحف القرية، مع وقفة لشرب القهوة.", "summary_en": "A family tour among the multi-storey houses, a visit to the village museum and a coffee stop."}', 'in_review'
  from experiences e where slug = 'stone-houses';
insert into license_renewals (provider_id, new_expires_on) values ('00000000-0000-4000-8000-000000000104', today_riyadh() + 365);
select roll_slots();
