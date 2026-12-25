import { afterAll, beforeAll, expect, test } from 'vitest';
import type pg from 'pg';
import { database } from './stand-in';

const on = !!process.env.TEST_PG;
let db: pg.Pool;
beforeAll(async () => { if (on) db = await database('tourguide_shared_rules'); }, 60_000);
afterAll(() => db?.end());

test.runIf(on)('nothing is open to the browser roles beyond what the migrations grant', async () => {
  const names = (await db.query("select proname from pg_proc p where pronamespace = 'public'::regnamespace and prokind = 'f' and has_function_privilege('anon', oid, 'execute') and not exists (select from pg_depend where objid = p.oid and deptype = 'e') order by 1")).rows.map((r) => r.proname);
  expect(names).toMatchInlineSnapshot(`
    [
      "also_called",
      "board_read",
      "by_day",
      "can_edit",
      "count_signal",
      "count_step",
      "current_policy",
      "day_options",
      "days_free",
      "demo_accounts",
      "demo_list",
      "destination_list",
      "door",
      "experience_cards",
      "experience_page",
      "extra_list",
      "extra_offers",
      "full_times",
      "has_role",
      "is_live",
      "is_member",
      "is_owner",
      "manages",
      "me",
      "open_times",
      "opening_list",
      "places_needed",
      "plain",
      "plan_lines",
      "price_quote",
      "provider_cards",
      "provider_offers",
      "provider_page",
      "provider_wall",
      "public_reviews",
      "search_experiences",
      "search_providers",
      "seats_left",
      "service_quote",
      "study_key",
      "study_open",
      "today_riyadh",
      "tr",
      "tr",
    ]
  `);
  const danger = (await db.query("select proname from pg_proc where pronamespace = 'public'::regnamespace and proname in ('receive_payment_event', 'open_account', 'check_trial_code', 'close_account', 'may_try', 'demo_signup', 'roll_slots', 'expire_holds', 'rebuild_slots', 'log_event', 'log_booking', 'apply_content', 'setting', 'runs', 'booking_i_run', 'notify_person', 'notify_office', 'tend_trips', 'on_booking_event') and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'))")).rows;
  expect(danger).toEqual([]);
  expect((await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and (not relrowsecurity or has_table_privilege('anon', oid, 'insert') or has_table_privilege('anon', oid, 'update') or has_table_privilege('anon', oid, 'delete') or has_table_privilege('authenticated', oid, 'delete') or has_table_privilege('authenticated', oid, 'truncate'))")).rows).toEqual([]);
});
test.runIf(on)('attempts are counted and refused past the limit', async () => {
  const got = await Promise.all(Array.from({ length: 8 }, () => db.query("select may_try('x', 5, 60) ok").then((r) => r.rows[0].ok)));
  expect(got.filter(Boolean)).toHaveLength(5);
});
test.runIf(on)('closing an account removes the name, and waits for coming bookings', async () => {
  const id = '11111111-0000-4000-8000-000000000001';
  await db.query("select open_account($1, 'زائر', 'ar')", [id]);
  const c = await db.connect(); await c.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: id })]);
  const slot = (await c.query("select s.id from slots s join experiences e on e.id = s.experience_id where e.slug = 'old-abha-morning' and seats_left(s.id) > 0 order by starts_at limit 1")).rows[0].id;
  const b = (await c.query('select start_booking($1, 1, gen_random_uuid()) id', [slot])).rows[0].id;
  await expect(c.query('select close_account($1)', [id])).rejects.toThrow('has_bookings');
  const p = (await c.query('select begin_payment($1, true) id', [b])).rows[0].id; await c.query('select demo_payment($1, true)', [p]); await c.query("select send_message($1, 'نص خاص')", [b]);
  await c.query('select cancel_booking($1, null)', [b]); await c.query('select close_account($1)', [id]);
  expect((await c.query('select guest_name from bookings where id = $1', [b])).rows[0].guest_name).toBe('—');
  expect((await c.query('select body from messages where booking_id = $1', [b])).rows).toEqual([{ body: '—' }]);
  await expect(c.query('select start_booking($1, 1, gen_random_uuid())', [slot])).rejects.toThrow('not_authorized');
  await expect(c.query("select close_account('00000000-0000-4000-8000-000000000001')")).rejects.toThrow('not_authorized'); // demo people stay
  c.release();
});
test.runIf(on)('the trial code opens only when it is set and right', async () => {
  const ask = async (c: string) => (await db.query('select check_trial_code($1) a', [c])).rows[0].a;
  expect(await ask('')).toBe('demo_closed');
  await db.query("insert into trial_code (hash) values (extensions.crypt('right-code', extensions.gen_salt('bf', 6)))");
  expect([await ask('right-code'), await ask('wrong'), await ask('')]).toEqual(['ok', 'wrong_code', 'wrong_code']);
});
test.runIf(on)('each study’s key leaves the server only for its own code, and guessing runs out of tries', async () => {
  await db.query("insert into study_lock (hash, key) values (extensions.crypt('4821', extensions.gen_salt('bf', 6)), 'first-long-random-key'); insert into study_locks (slot, hash, key) values ('b', extensions.crypt('7350', extensions.gen_salt('bf', 6)), 'second-long-random-key')");
  const ask = async (code: string, from: string, fn = 'study_open') => { const c = await db.connect(); try { await c.query('begin'); await c.query('set local role anon'); await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ 'x-forwarded-for': from })]); const r = (await c.query(`select ${fn}($1) k`, [code])).rows[0].k; await c.query('commit'); return r; } finally { c.release(); } };
  expect([await ask('4821', '1.1.1.1'), await ask('7350', '1.1.1.1'), await ask('0000', '1.1.1.1')]).toEqual(['a:first-long-random-key', 'b:second-long-random-key', 'wrong']);
  expect([await ask('4821', '4.4.4.4', 'study_key'), await ask('7350', '4.4.4.4', 'study_key')]).toEqual(['first-long-random-key', 'wrong']);
  for (let i = 0; i < 5; i++) await ask(`100${i}`, '2.2.2.2'); expect(await ask('4821', '2.2.2.2')).toBe('wait'); expect(await ask('7350', '3.3.3.3')).toBe('b:second-long-random-key');
  await expect((async () => { const c = await db.connect(); try { await c.query('begin'); await c.query('set local role anon'); await c.query('select * from study_lock, study_locks'); } finally { await c.query('rollback'); c.release(); } })()).rejects.toThrow(/permission denied/);
});
