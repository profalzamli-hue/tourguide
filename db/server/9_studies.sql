-- More studies, each with its own code and key. The first study keeps its lock (study_lock) and its function (study_key) untouched.
create table if not exists study_locks (slot text primary key check (slot ~ '^[b-z]$'), hash text not null, key text not null);
alter table study_locks enable row level security;
revoke all on study_locks from anon, authenticated;
create or replace function study_open(p_code text) returns text language plpgsql security definer set search_path = '' as $$
declare k record; who text := coalesce(split_part(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ',', 1), '-');
begin
  if not public.may_try('study:' || who, 5, 15) or not public.may_try('study:all', 30, 60) then return 'wait'; end if;
  for k in select 'a' as slot, l.hash, l.key from public.study_lock l union all select s.slot, s.hash, s.key from public.study_locks s order by 1 loop
    if extensions.crypt(left(p_code, 8), k.hash) = k.hash then return k.slot || ':' || k.key; end if;
  end loop;
  return 'wrong';
end $$;
revoke execute on function study_open(text) from public;
grant execute on function study_open(text) to anon, authenticated;
