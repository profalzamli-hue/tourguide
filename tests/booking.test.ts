import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { lite, server, type Db, type Row } from './db';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [salem, reem, ownerB, compliance, admin] = [11, 12, 22, 31, 32].map(id);
const [pSalem, pReem] = [101, 102].map(id);
const engines: [string, () => Promise<Db>][] = [['in the browser engine', lite]];
if (process.env.TEST_PG) engines.push(['on a PostgreSQL server', () => server(process.env.TEST_PG!)]);

describe.each(engines)('%s', (_, open) => {
  let db: Db, used = 0;
  beforeAll(async () => { db = await open(); });
  afterAll(() => db.close());
  const who = async () => (await db.as(null, "select demo_signup('Traveller', 'ar') id"))[0].id as string;
  /** a fresh, unbooked date at least a week away */
  const slot = async (exp: string, notice = '7 days') => (await db.owner(`select s.id, s.capacity from slots s join experiences e on e.id = s.experience_id where e.slug = $1 and s.starts_at > now() + $2::interval and not closed and not exists (select 1 from bookings b where b.slot_id = s.id) order by starts_at offset $3 limit 1`, [exp, notice, used++ % 2]))[0];
  const start = async (u: string, s: Row, n = 2, key = randomUUID()) => (await db.as(u, 'select start_booking($1, $2, $3) id', [s.id, n, key]))[0].id as string;
  const pay = async (u: string, b: string) => (await db.as(u, 'select begin_payment($1, true) id', [b]))[0].id as string;
  const event = async (p: string, type: string, amount: number, ev: string = randomUUID(), cur = 'SAR') => (await db.owner('select receive_payment_event($1, $2, $3, $4, $5, $6) r', ['test', ev, p, type, amount, cur]))[0].r as string;
  const state = async (b: string) => (await db.owner('select status::text, total_halalas total from bookings where id = $1', [b]))[0];
  const refund = async (b: string) => db.owner('select amount_halalas, reason, status::text from refunds where booking_id = $1', [b]);
  const left = async (s: Row) => (await db.as(null, 'select seats_left($1) n', [s.id]))[0].n as number;
  const confirmed = async (exp = 'old-abha-morning', n = 2, notice?: string) => { const u = await who(), s = await slot(exp, notice), b = await start(u, s, n), p = await pay(u, b); expect(await event(p, 'captured', (await state(b)).total)).toBe('confirmed'); return { u, s, b, p }; };

  test('T06 two people taking the last places at the same moment: one succeeds', async () => {
    const [a, b] = [await who(), await who()], s = await slot('old-abha-morning');
    const n = s.capacity - 2;
    const r = await Promise.allSettled([start(a, s, n), start(b, s, n)]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect(String((r.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason.message)).toContain('slot_full'); expect(await left(s)).toBe(2);
  });
  test('ten people race for a group experience: exactly one gets it', async () => {
    const s = await slot('stone-houses'), us = await Promise.all(Array.from({ length: 10 }, who));
    expect((await Promise.allSettled(us.map((u) => start(u, s, 2)))).filter((x) => x.status === 'fulfilled')).toHaveLength(1); expect(await left(s)).toBe(0);
  });
  test('T07 an expired hold frees its places at once, without waiting for the clean-up', async () => {
    const u = await who(), s = await slot('old-abha-morning'), b = await start(u, s, 3); expect(await left(s)).toBe(s.capacity - 3);
    await db.owner("update bookings set hold_expires_at = now() - interval '1 second' where id = $1", [b]); expect(await left(s)).toBe(s.capacity);
    await expect(pay(u, b)).rejects.toThrow('hold_expired'); await db.owner('select expire_holds()'); expect((await state(b)).status).toBe('expired');
  });
  test('T07 payment that arrives after expiry is refunded and never takes the place', async () => {
    const u = await who(), s = await slot('old-abha-morning'), b = await start(u, s, 2), p = await pay(u, b), { total } = await state(b);
    await db.owner("update bookings set hold_expires_at = now() - interval '1 second' where id = $1", [b]);
    expect(await event(p, 'captured', total)).toBe('refund'); expect((await state(b)).status).toBe('expired');
    expect(await refund(b)).toEqual([{ amount_halalas: total, reason: 'paid_after_expiry', status: 'pending' }]); expect(await left(s)).toBe(s.capacity);
  });
  test('T08 repeated and out-of-order payment events change nothing', async () => {
    const u = await who(), b = await start(u, await slot('old-abha-morning')), p = await pay(u, b), { total } = await state(b);
    expect(await event(p, 'captured', total, 'evt-1')).toBe('confirmed'); expect(await event(p, 'captured', total, 'evt-1')).toBe('duplicate');
    expect(await event(p, 'captured', total, 'evt-2')).toBe('ignored'); expect(await event(p, 'failed', total, 'evt-3')).toBe('ignored');
    expect((await state(b)).status).toBe('confirmed'); expect(await refund(b)).toEqual([]);
    const same = await Promise.all([event(p, 'captured', total, 'evt-4'), event(p, 'captured', total, 'evt-4')]); expect(same.sort()).toEqual(['duplicate', 'ignored']);
  });
  test('T09 a wrong amount or currency never confirms', async () => {
    const u = await who(), b = await start(u, await slot('old-abha-morning')), p = await pay(u, b), { total } = await state(b);
    expect(await event(p, 'captured', total - 1)).toBe('mismatch'); expect((await state(b)).status).toBe('pending_payment'); expect(await event(p, 'captured', total)).toBe('ignored');
    const p2 = await pay(u, b); expect(await event(p2, 'captured', total, randomUUID(), 'USD')).toBe('mismatch');
  });
  test('T10 a failed payment can be retried, and the browser cannot confirm by itself', async () => {
    const u = await who(), b = await start(u, await slot('old-abha-morning')), p = await pay(u, b), { total } = await state(b);
    expect(await pay(u, b)).toBe(p); expect(await event(p, 'failed', total)).toBe('failed'); expect((await state(b)).status).toBe('pending_payment');
    const p2 = await pay(u, b); expect(p2).not.toBe(p);
    await expect(db.as(u, "select receive_payment_event('x', 'y', $1, 'captured', $2, 'SAR')", [p2, total])).rejects.toThrow(/permission denied/);
    await expect(db.as(u, "update bookings set status = 'confirmed'")).rejects.toThrow(/permission denied/);
    await expect(db.as(u, 'insert into payments (booking_id, amount_halalas, currency) values ($1, 1, $2)', [b, 'SAR'])).rejects.toThrow(/permission denied/);
    await event(p2, 'captured', total); expect((await state(b)).status).toBe('confirmed');
  });
  test('T23 sending the same request twice makes one booking; terms must be accepted', async () => {
    const u = await who(), s = await slot('old-abha-morning'), key = randomUUID();
    const [a, b] = await Promise.all([start(u, s, 2, key), start(u, s, 2, key)]); expect(a).toBe(b); expect(await left(s)).toBe(s.capacity - 2);
    await expect(db.as(u, 'select begin_payment($1, false)', [a])).rejects.toThrow('terms_required');
  });
  test('T26 price, content and policy stay as booked', async () => {
    const { u, b } = await confirmed('qatt-workshop');
    const exp = (await db.owner("select id from experiences where slug = 'qatt-workshop'"))[0].id;
    await db.as(reem, 'select save_experience($1, null, $2)', [exp, JSON.stringify({ price_halalas: 99900, title_en: 'Renamed workshop' })]); await db.as(reem, 'select submit_experience($1)', [exp]);
    const [v] = await db.owner("select id from experience_versions where experience_id = $1 and status = 'in_review'", [exp]); await db.as(admin, 'select decide_experience($1, true, null)', [v.id]);
    await db.owner("update cancellation_policies set is_current = false; "); await db.owner("insert into cancellation_policies values ('t2', '[{\"hours\": 0, \"percent\": 0}]', null, true)");
    const [r] = await db.as(u, "select total_halalas, snapshot -> 'experience' ->> 'title_en' t, snapshot -> 'policy' ->> 'id' p from bookings where id = $1", [b]);
    expect(r).toEqual({ total_halalas: 30000, t: 'Al-Qatt Al-Asiri workshop', p: 'example-1' }); expect((await db.as(u, 'select percent from cancellation_quote($1)', [b]))[0].percent).toBe(100);
    await db.owner("update cancellation_policies set is_current = false"); await db.owner("update cancellation_policies set is_current = true where id = 'example-1'");
  });
  test('T13 cancelling: full, half or nothing by notice; the provider always refunds in full', async () => {
    for (const [hours, share] of [[72, 1], [30, 0.5], [5, 0]]) {
      const { u, s, b } = await confirmed(); await db.owner(`update bookings set starts_at = now() + interval '${hours} hours' where id = $1`, [b]);
      const { total } = await state(b); expect((await db.as(u, 'select refund_halalas r from cancellation_quote($1)', [b]))[0].r).toBe(total * share);
      await db.as(u, 'select cancel_booking($1, null)', [b]); await db.as(u, 'select cancel_booking($1, null)', [b]);
      expect((await refund(b)).map((r) => r.amount_halalas)).toEqual(share ? [total * share] : []); expect(await left(s)).toBe(s.capacity);
    }
    const { b, p } = await confirmed(); await db.owner("update bookings set starts_at = now() + interval '3 hours' where id = $1", [b]);
    await expect(db.as(salem, "select cancel_booking($1, '')", [b])).rejects.toThrow('reason_required'); await db.as(salem, "select cancel_booking($1, 'ضباب كثيف')", [b]);
    const [r] = await refund(b); expect(r).toMatchObject({ reason: 'provider_cancelled', status: 'pending', amount_halalas: (await state(b)).total });
    expect(await event(p, 'refunded', 1)).toBe('mismatch'); expect((await refund(b))[0].status).toBe('pending'); expect(await event(p, 'refunded', r.amount_halalas)).toBe('refunded'); expect((await refund(b))[0].status).toBe('refunded');
  });
  test('T16 and T22 a booking is visible only to its traveller and its provider', async () => {
    const { u, b } = await confirmed(), other = await who();
    const sees = async (x: string) => (await db.as(x, 'select 1 from bookings where id = $1', [b])).length;
    expect([await sees(u), await sees(salem), await sees(admin), await sees(other), await sees(reem), await sees(ownerB), await sees(compliance)]).toEqual([1, 1, 1, 0, 0, 0, 0]);
    expect(await db.as(salem, 'select 1 from payments where booking_id = $1', [b])).toEqual([]); expect(await db.as(salem, 'select 1 from profiles where id = $1', [u])).toEqual([]);
    for (const x of [other, reem, admin]) await expect(db.as(x, "select cancel_booking($1, 'x')", [b])).rejects.toThrow('not_found');
    await expect(db.as(other, 'select begin_payment($1, true)', [b])).rejects.toThrow('not_found'); await expect(db.as(null, 'select 1 from bookings')).rejects.toThrow(/permission denied/);
    const held = await start(other, await slot('old-abha-morning')); expect(await db.as(salem, 'select 1 from bookings where id = $1', [held])).toEqual([]);
  });
  test('T20 a suspended guide takes no new bookings and keeps the existing one', async () => {
    const { b } = await confirmed(), s = await slot('old-abha-morning'), u = await who(); const set = (x: boolean) => db.as(compliance, "select set_license_status($1, $2, 'test')", [pSalem, x]);
    await set(true); await expect(start(u, s)).rejects.toThrow('slot_gone'); expect((await state(b)).status).toBe('confirmed'); expect(await refund(b)).toEqual([]); await set(false);
  });
  test('schedule changes never drop a traveller', async () => {
    const { b, s } = await confirmed('stone-houses'); const at = (await db.owner("select to_char(starts_at at time zone 'Asia/Riyadh', 'YYYY-MM-DD') d, extract(dow from starts_at at time zone 'Asia/Riyadh')::int w, experience_id e from slots where id = $1", [s.id]))[0];
    await expect(db.as(reem, "select add_day_off($1, $2, $2, '')", [pReem, at.d])).rejects.toThrow('booked_days');
    const [r] = await db.owner('select id from availability_rules where experience_id = $1 and weekday = $2', [at.e, at.w]); await db.as(reem, 'select remove_rule($1)', [r.id]);
    expect((await db.owner('select slot_id, status::text from bookings where id = $1', [b]))[0]).toEqual({ slot_id: s.id, status: 'confirmed' }); expect((await db.owner('select closed from slots where id = $1', [s.id]))[0].closed).toBe(true);
    await db.as(reem, "select cancel_booking($1, 'x')", [b]); await expect(start(await who(), s)).rejects.toThrow('slot_gone');
    await db.as(reem, "select add_rules($1, $2, '09:00', 7)", [at.e, [at.w]]); await db.as(reem, "select add_day_off($1, $2, $2, '')", [pReem, at.d]);
  });
  test('limits: own experience, group size, open holds, short notice', async () => {
    const s = await slot('old-abha-morning'), u = await who();
    await expect(start(salem, s)).rejects.toThrow('own_booking'); await expect(start(u, s, 9)).rejects.toThrow('party_size'); await expect(start(u, s, 0)).rejects.toThrow('party_size');
    for (let i = 0; i < 6; i++) await start(u, await slot('qatt-workshop'), 1); await expect(start(u, s, 1)).rejects.toThrow('too_many_holds');
    await db.owner("update slots set starts_at = now() + interval '1 hour' where id = $1", [s.id]); expect(await left(s)).toBe(0); await expect(start(await who(), s)).rejects.toThrow('slot_full');
  });
  test('search skips dates without enough places', async () => {
    const [s] = await db.owner("select s.id, s.capacity, to_char(starts_at at time zone 'Asia/Riyadh', 'YYYY-MM-DD') d from slots s join experiences e on e.id = s.experience_id where e.slug = 'khamis-market' and starts_at > now() + interval '3 days' order by starts_at limit 1");
    const find = async (n: number) => (await db.as(null, "select 1 from search_experiences(null, 'khamis-mushait', null, null, $1, $2, 'soon')", [s.d, n])).length;
    expect(await find(4)).toBe(1); await start(await who(), s, s.capacity - 3); expect(await find(4)).toBe(0); expect(await find(3)).toBe(1);
  });
  test('booking history cannot be rewritten', async () => {
    const { b, u } = await confirmed(); expect((await db.as(u, 'select event from booking_events where booking_id = $1 order by id', [b])).map((e) => e.event)).toEqual(['held', 'confirmed']);
    await expect(db.owner('delete from booking_events')).rejects.toThrow('audit_append_only');
  });
});
