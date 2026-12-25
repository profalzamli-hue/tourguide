/** A small stand-in for the shared server, for tests on one machine: the real database files on a real PostgreSQL,
 *  behind the same addresses (named functions, login). The live server is checked separately after each release. */
import { createHmac, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import pg from 'pg';

const admin = process.env.TEST_PG ?? 'postgres://postgres:localdev@localhost:5432/postgres';
export async function database(name: string) {
  const root = new pg.Client({ connectionString: admin }); await root.connect();
  await root.query(`drop database if exists ${name} with (force)`); await root.query(`create database ${name}`); await root.end();
  const u = new URL(admin); u.pathname = `/${name}`;
  const pool = new pg.Pool({ connectionString: u.href });
  const run = (f: string) => pool.query(readFileSync(f, 'utf8'));
  await run('db/migrations/0001_auth.local.sql');
  // What a new Supabase project looks like: a service role, and everything open to the browser roles.
  await pool.query(`do $$ begin if not exists (select from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if; end $$;
    create schema extensions; create extension pgcrypto with schema extensions; grant usage on schema extensions to public; alter database ${name} set search_path = public, extensions;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`);
  await pool.end();
  const db = new pg.Pool({ connectionString: u.href });
  for (const f of ['db/server/1_before.sql', ...readdirSync('db/migrations').sort().slice(1).map((x) => `db/migrations/${x}`), 'db/server/2_after.sql', 'db/server/4_trial_code.sql', 'db/server/5_after_trip.sql', 'db/server/6_after_extras.sql', 'db/server/7_after_invest.sql', 'db/server/8_after_services.sql', 'db/server/9_studies.sql', 'db/server/10_after_care.sql', 'db/server/11_after_trust.sql', 'db/server/12_board.sql', 'db/api.sql']) await db.query(readFileSync(f, 'utf8'));
  await db.query('select roll_slots()');
  return db;
}

if (process.argv[1]?.endsWith('stand-in.ts')) {
  const db = await database('tourguide_shared'), secret = 'local-test', b64 = (x: object) => Buffer.from(JSON.stringify(x)).toString('base64url');
  const people = new Map<string, { id: string; password: string }>(), once = new Map<string, string>();
  const token = (sub: string) => { const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}`; return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`; };
  const who = (h?: string) => { const [a, b, c] = (h ?? '').replace(/^Bearer /, '').split('.'); return c && createHmac('sha256', secret).update(`${a}.${b}`).digest('base64url') === c ? JSON.parse(Buffer.from(b, 'base64url').toString()).sub as string : null; };
  const open = (id: string) => ({ access_token: token(id), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: id, user: { id, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' } });
  await db.query("insert into trial_code (hash) values (extensions.crypt('local-code', extensions.gen_salt('bf', 4))); insert into study_locks (slot, hash, key) values ('c', extensions.crypt('4826', extensions.gen_salt('bf', 4)), 'a-long-key-for-tests-only-0123456789')");
  createServer(async (req, res) => {
    const say = (code: number, x?: unknown) => { res.writeHead(code, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, content-profile, x-supabase-api-version, prefer, accept-profile', 'access-control-allow-methods': '*', 'content-type': 'application/json' }); res.end(x === undefined ? '' : JSON.stringify(x)); };
    if (req.method === 'OPTIONS') return say(200);
    let raw = ''; for await (const c of req) raw += c;
    const v = raw ? JSON.parse(raw) : {}, u = new URL(req.url!, 'http://x'), me = who(req.headers.authorization);
    try {
      const fn = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(u.pathname)?.[1];
      if (fn) {
        const c = await db.connect();
        try {
          await c.query('begin'); await c.query(`set local role ${me ? 'authenticated' : 'anon'}`); await c.query("select set_config('request.jwt.claims', $1, true)", [me ? JSON.stringify({ sub: me }) : '']);
          const f = (await c.query('select proretset, proargnames, proargtypes::regtype[]::text[] as types from pg_proc where proname = $1 and pronamespace = $2::regnamespace', [fn, 'public'])).rows[0], keys = Object.keys(v);
          const args = keys.map((k) => { const t = f.types[f.proargnames.indexOf(k)]; return t === 'jsonb' ? JSON.stringify(v[k]) : v[k]; });
          const r = (await c.query(`select to_jsonb(r) v from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, args)).rows.map((x) => x.v);
          await c.query('commit'); return say(200, f.proretset ? r : r[0]);
        } catch (e) { await c.query('rollback'); return say(400, { message: (e as Error).message }); } finally { c.release(); }
      }
      if (u.pathname === '/auth/v1/token') {
        if (u.searchParams.get('grant_type') === 'refresh_token') return say(200, open(v.refresh_token));
        const p = people.get(v.email); return p && p.password === v.password ? say(200, open(p.id)) : say(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      if (u.pathname === '/auth/v1/verify') { const id = once.get(v.token_hash); once.delete(v.token_hash); return id ? say(200, open(id)) : say(403, { msg: 'expired' }); }
      if (u.pathname === '/auth/v1/logout') return say(204);
      if (u.pathname === '/functions/v1/account') {
        if (v.action === 'signup') { const mail = `${v.username.toLowerCase()}@trial.invalid`; if (people.has(mail)) return say(400, { error: 'username_taken' }); const id = randomUUID(); await db.query('select open_account($1, $2, $3)', [id, v.name, v.lang]); people.set(mail, { id, password: v.password }); return say(200, { ok: true }); }
        if (v.action === 'demo') { const a = (await db.query('select check_trial_code($1) a', [v.code])).rows[0].a; if (a !== 'ok') return say(400, { error: a }); const h = randomUUID(); once.set(h, v.id); return say(200, { token_hash: h }); }
        if (v.action === 'close') { try { await db.query('select close_account($1)', [me]); } catch (e) { return say(400, { error: (e as Error).message }); } for (const [k, p] of people) if (p.id === me) people.delete(k); return say(200, { ok: true }); }
      }
      if (u.pathname === '/health') return say(200, {});
      say(404, { message: 'not found' });
    } catch (e) { console.error(e); say(500, { message: 'unexpected' }); }
  }).listen(54321, () => console.log('stand-in ready'));
}
