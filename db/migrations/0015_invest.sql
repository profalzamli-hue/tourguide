-- People who want to invest in tourism in Asir ask here, and the platform's staff answer. No amounts, contact details or documents are taken.
create table invest_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references profiles,
  field text not null check (field in ('stay', 'trails', 'food', 'transport', 'other')),
  stage text not null check (stage in ('idea', 'site', 'running')),
  place text not null references destinations,
  about text not null check (char_length(btrim(about)) between 20 and 800),
  status text not null default 'submitted' check (status in ('submitted', 'answered')),
  note text, answered_by uuid references profiles, answered_at timestamptz,
  created_at timestamptz not null default now(),
  check (status = 'submitted' or (answered_by is not null and char_length(btrim(note)) >= 3))
);
create unique index one_invest_request on invest_requests (user_id) where status = 'submitted';
alter table invest_requests enable row level security;
revoke all on invest_requests from anon, authenticated;
grant select on invest_requests to authenticated;
create policy own on invest_requests for select to authenticated using (user_id = (select auth.uid()) or (select has_role('admin', 'super_admin')));

create function send_invest(field text, stage text, place text, about text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_active) then raise exception 'not_authorized'; end if;
  if exists (select 1 from public.invest_requests r where r.user_id = auth.uid() and r.status = 'submitted') then raise exception 'already_open'; end if;
  insert into public.invest_requests (field, stage, place, about) values (send_invest.field, send_invest.stage, send_invest.place, btrim(send_invest.about));
end $$;
create function answer_invest(request uuid, note text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role('admin', 'super_admin') then raise exception 'not_authorized'; end if;
  if char_length(btrim(coalesce(answer_invest.note, ''))) < 3 then raise exception 'reason_required'; end if;
  update public.invest_requests r set status = 'answered', note = btrim(answer_invest.note), answered_by = auth.uid(), answered_at = now() where r.id = request and r.status = 'submitted';
  if not found then raise exception 'not_found'; end if;
  perform public.log_event('invest.answered', 'invest_request', request);
end $$;
revoke execute on function send_invest(text, text, text, text), answer_invest(uuid, text) from public, anon;
grant execute on function send_invest(text, text, text, text), answer_invest(uuid, text) to authenticated;
