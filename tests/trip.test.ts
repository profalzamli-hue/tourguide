import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { lite, server, type Db } from './db';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [salem, reem, compliance, admin] = [11, 12, 31, 32].map(id);
const engines: [string, () => Promise<Db>][] = [['in the browser engine', lite]];
if (process.env.TEST_PG) engines.push(['on a PostgreSQL server', () => server(process.env.TEST_PG!)]);

describe.each(engines)('%s', (_, open) => {
  let db: Db, used = 0;
  beforeAll(async () => { db = await open(); });
  afterAll(() => db.close());
  const booked = async (n = 2, notice = '3 days', exp = 'old-abha-morning') => {
    const u = (await db.as(null, "select demo_signup('Traveller', 'ar') id"))[0].id as string;
    const s = (await db.owner('select s.id from slots s join experiences e on e.id = s.experience_id where e.slug = $1 and s.starts_at > now() + $2::interval and not closed and not exists (select 1 from bookings b where b.slot_id = s.id) order by starts_at offset $3 limit 1', [exp, notice, used++ % 2]))[0].id;
    const b = (await db.as(u, 'select start_booking($1, $2, $3) id', [s, n, randomUUID()]))[0].id as string;
    const p = (await db.as(u, 'select begin_payment($1, true) id', [b]))[0].id; await db.as(u, 'select demo_payment($1, true)', [p]); return { u, b, s };
  };
  const code = async (u: string, b: string) => (await db.as(u, 'select code from trip_codes where booking_id = $1', [b]))[0]?.code as string | undefined;
  const begin = async (who: string, b: string, c: string) => (await db.as(who, 'select start_trip($1, $2) r', [b, c]))[0].r;
  const state = async (b: string) => (await db.owner('select status::text s, changes, refund_cap cap, slot_id::int, seats from bookings where id = $1', [b]))[0];
  const kinds = async (u: string, b: string) => (await db.as(u, 'select kind from notices where booking_id = $1 order by id', [b])).map((r) => r.kind);
  const wrong = (c: string) => (c === '000000' ? '000001' : '000000');

  test('only the traveller sees the start code; the guide starts with it and finishes', async () => {
    const { u, b } = await booked(), c = (await code(u, b))!; expect(c).toMatch(/^\d{6}$/);
    for (const x of [salem, reem, admin, compliance]) expect(await code(x, b)).toBeUndefined();
    await expect(begin(salem, b, c)).rejects.toThrow('too_early'); await db.as(u, 'select demo_trip_day($1)', [b]);
    await expect(begin(reem, b, c)).rejects.toThrow('not_found'); await expect(begin(u, b, c)).rejects.toThrow('not_found');
    await expect(db.as(salem, 'select finish_trip($1)', [b])).rejects.toThrow('not_now');
    expect(await begin(salem, b, wrong(c))).toBe('wrong_start_code'); expect(await begin(salem, b, c)).toBe('started'); expect(await begin(salem, b, c)).toBe('started');
    expect((await state(b)).s).toBe('in_progress'); await expect(db.as(u, 'select cancel_booking($1, null)', [b])).rejects.toThrow('cannot_cancel');
    await db.as(salem, 'select finish_trip($1)', [b]); await db.as(salem, 'select finish_trip($1)', [b]); expect((await state(b)).s).toBe('completed');
    expect(await kinds(u, b)).toEqual(['confirmed', 'started', 'finished']); expect(await kinds(salem, b)).toEqual(['booked']);
    expect((await db.owner("select count(*)::int n from booking_events where booking_id = $1 and event in ('started', 'finished')", [b]))[0].n).toBe(2);
  });
  test('guessing the code is stopped after five tries, even with the right one', async () => {
    const { u, b } = await booked(), c = (await code(u, b))!; await db.as(u, 'select demo_trip_day($1)', [b]);
    for (let i = 0; i < 5; i++) expect(await begin(salem, b, wrong(c))).toBe('wrong_start_code');
    expect(await begin(salem, b, c)).toBe('code_locked'); await db.owner("update trip_codes set locked_until = now() - interval '1 second' where booking_id = $1", [b]); expect(await begin(salem, b, c)).toBe('started');
  });
  test('a guide whose licence was stopped cannot start the trip', async () => {
    const { u, b } = await booked(), c = (await code(u, b))!; await db.as(u, 'select demo_trip_day($1)', [b]);
    await db.as(compliance, "select set_license_status($1, true, 'x test')", [id(101)]);
    await expect(begin(salem, b, c)).rejects.toThrow('licence_stopped'); await db.as(compliance, "select set_license_status($1, false, 'x test')", [id(101)]);
  });
  test('no-show can be marked only after the waiting time', async () => {
    const { u, b } = await booked(); await db.as(u, 'select demo_trip_day($1)', [b]); await expect(db.as(salem, 'select mark_no_show($1)', [b])).rejects.toThrow('not_now');
    await db.owner("update bookings set starts_at = now() - interval '31 minutes' where id = $1", [b]); await expect(db.as(u, 'select mark_no_show($1)', [b])).rejects.toThrow('not_found');
    await db.as(salem, 'select mark_no_show($1)', [b]); expect((await state(b)).s).toBe('no_show'); expect(await kinds(u, b)).toContain('no_show');
  });
  test('moving the date frees the old places, takes the new ones, and keeps a lost refund lost', async () => {
    const { u, b, s } = await booked(3); const before = (await db.owner('select seats_left($1) n', [s]))[0].n;
    await db.owner("update bookings set starts_at = now() + interval '30 hours' where id = $1", [b]); // 50% by then
    const to = (await db.as(u, 'select v from other_times($1) v', [b]))[1].v; expect(to.n).toBeGreaterThanOrEqual(3);
    await expect(db.as(salem, 'select move_booking($1, $2)', [b, to.id])).rejects.toThrow('not_found');
    await db.as(u, 'select move_booking($1, $2)', [b, to.id]); await db.as(u, 'select move_booking($1, $2)', [b, to.id]);
    expect(await state(b)).toMatchObject({ s: 'confirmed', changes: 1, cap: 50, slot_id: Number(to.id) }); expect((await db.owner('select seats_left($1) n', [s]))[0].n).toBe(before + 3); expect((await db.owner('select seats_left($1) n', [to.id]))[0].n).toBe(to.n - 3);
    expect((await db.as(u, 'select percent from cancellation_quote($1)', [b]))[0].percent).toBe(50); expect(await kinds(salem, b)).toEqual(['booked', 'moved']);
    const other = (await db.owner("select s.id from slots s join experiences e on e.id = s.experience_id where e.slug = 'stone-houses' and s.starts_at > now() + interval '5 days' limit 1"))[0].id;
    await expect(db.as(u, 'select move_booking($1, $2)', [b, other])).rejects.toThrow('slot_gone');
    await db.owner("update bookings set starts_at = now() + interval '20 hours' where id = $1", [b]); await expect(db.as(u, 'select move_booking($1, $2)', [b, s])).rejects.toThrow('cannot_move');
  });
  test('two travellers moving to the last places: one succeeds', async () => {
    const [x, y] = [await booked(5), await booked(5)], to = (await db.owner("select s.id, s.capacity from slots s join experiences e on e.id = s.experience_id where e.slug = 'old-abha-morning' and s.starts_at > now() + interval '20 days' and not exists (select 1 from bookings where slot_id = s.id) order by starts_at desc limit 1"))[0];
    expect(to.capacity).toBeLessThan(10);
    const r = await Promise.allSettled([x, y].map((k) => db.as(k.u, 'select move_booking($1, $2)', [k.b, to.id]))); expect(r.filter((k) => k.status === 'fulfilled')).toHaveLength(1);
  });
  test('messages stay between the two sides, with limits, and make one unread notice', async () => {
    const { u, b } = await booked(); const say = (w: string, t: string) => db.as(w, 'select send_message($1, $2)', [b, t]);
    await say(u, 'مرحبا'); await say(u, '  أين نلتقي؟ '); await say(salem, 'عند البيت الطيني');
    expect((await db.as(u, 'select v from trip_messages($1) v', [b])).map((r) => [r.v.body, r.v.mine])).toEqual([['مرحبا', true], ['أين نلتقي؟', true], ['عند البيت الطيني', false]]);
    for (const w of [reem, admin, compliance]) { expect(await db.as(w, 'select * from messages where booking_id = $1', [b])).toEqual([]); await expect(say(w, 'x')).rejects.toThrow('not_found'); }
    expect((await kinds(salem, b)).filter((k) => k === 'message')).toHaveLength(1); await db.as(salem, 'select read_notices($1)', [b]); await say(u, 'شكرًا'); expect((await kinds(salem, b)).filter((k) => k === 'message')).toHaveLength(2);
    await expect(say(u, ' ')).rejects.toThrow('message_length'); await expect(say(u, 'x'.repeat(1001))).rejects.toThrow('message_length'); await expect(db.as(u, "insert into messages (booking_id, sender, sender_id, body) values ($1, 'provider', $2, 'x')", [b, u])).rejects.toThrow('permission denied');
    for (let i = 3; i < 30; i++) await say(u, `m${i}`); await expect(say(u, 'x')).rejects.toThrow('too_many_messages');
    await db.owner("update bookings set status = 'completed', ends_at = now() - interval '8 days' where id = $1", [b]); await expect(say(salem, 'x')).rejects.toThrow('messages_closed');
  });
  test('the clock reminds once, and closes a trip nobody closed', async () => {
    const { u, b } = await booked(); await db.owner("update bookings set starts_at = now() + interval '20 hours', ends_at = now() + interval '23 hours' where id = $1", [b]);
    await db.owner('select tend_trips()'); await db.owner('select tend_trips()'); expect((await kinds(u, b)).filter((k) => k === 'reminder')).toHaveLength(1); expect(await kinds(salem, b)).toContain('reminder');
    await db.owner("update bookings set status = 'in_progress', starts_at = now() - interval '20 hours', ends_at = now() - interval '13 hours' where id = $1", [b]); await db.owner('select tend_trips()'); expect((await state(b)).s).toBe('completed');
    expect(await db.as(reem, 'select * from notices where booking_id = $1', [b])).toEqual([]);
  });
});
