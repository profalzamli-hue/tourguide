-- Run first on a Supabase project, instead of migrations/0001_auth.local.sql.
-- A new project lets the browser roles do anything to every new table and function. Here nothing is open unless a migration grants it.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;
create extension if not exists btree_gist with schema extensions;
