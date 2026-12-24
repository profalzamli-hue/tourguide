-- The code that opens the ready-made demo roles on the shared trial. Only its bcrypt hash is kept; the code itself is in no file.
-- To change it: update trial_code set hash = '<new bcrypt hash>'. To shut the roles: delete from trial_code.
create table trial_code (only_one boolean primary key default true check (only_one), hash text not null);
alter table trial_code enable row level security; -- no policy: only the edge function, through check_trial_code
create function check_trial_code(p_code text) returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select case when extensions.crypt(left(p_code, 72), hash) = hash then 'ok' else 'wrong_code' end from public.trial_code), 'demo_closed')
$$;
revoke execute on function check_trial_code(text) from public, anon, authenticated;
grant execute on function check_trial_code(text) to service_role;
