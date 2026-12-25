-- The board opens from the Sabr logo with its own code. The code and the pass live in study_locks (slot c), set by hand on the server and never in this repository.
-- study_open checks the code and counts the tries; the pass it hands back opens the aggregates below and nothing else.
create or replace function board_read(p_pass text) returns setof jsonb language sql stable security definer set search_path = '' as $$
  select public.board_data(false) where exists (select 1 from public.study_locks s where s.slot = 'c' and char_length(p_pass) >= 32 and s.key = p_pass) $$;
revoke execute on function board_read(text) from public;
grant execute on function board_read(text) to anon, authenticated;
