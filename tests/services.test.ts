import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { lite, server, type Db } from './db';
const engines: [string, () => Promise<Db>][] = [['in the browser engine', lite]];
if (process.env.TEST_PG) engines.push(['on a PostgreSQL server', () => server(process.env.TEST_PG!)]);
describe.each(engines)('services %s', (_, open) => {
  let db: Db;
  beforeAll(async () => { db = await open(); });
  afterAll(() => db.close());
  const who = async () => (await db.as(null, "select demo_signup('Traveller', 'ar') id"))[0].id as string;
  const slots = async (slug: string) => (await db.owner("select s.id, s.starts_at, seats_left(s.id) n from slots s join experiences e on e.id = s.experience_id where e.slug = $1 and s.starts_at > now() + interval '3 days' order by s.starts_at limit 8", [slug])).map((r) => ({ id: Number(r.id), n: r.n as number }));
  const book = async (u: string, slot: number, units = 1, o: { people?: number; request?: object; kinds?: string[]; key?: string } = {}) =>
    (await db.as(u, 'select book_service($1, $2, $3, $4, $5, null, $6) id', [slot, o.people ?? 2, units, o.key ?? randomUUID(), o.kinds ?? [], JSON.stringify(o.request ?? {})]))[0].id as string;
  const row = async (b: string) => (await db.owner('select * from bookings where id = $1', [b]))[0];
  const cards = async (door: string, party: number | null = null) => (await db.as(null, "select x from experience_cards('ar', null, null, $1, null, null, $2, 'soon', 60) x", [door, party])).map((r) => r.x);

  test('every door of the services page leads to something that can be booked', async () => {
    for (const d of ['outdoors', 'culture', 'table', 'camera', 'transport', 'stays', 'evenings', 'gifts']) { const c = await cards(d); expect(c.length, d).toBeGreaterThan(1); expect(c.every((x) => x.next_at), d).toBe(true); }
    expect((await cards('car')).map((x) => x.category)).toEqual(['car', 'car']);
    expect((await cards('stays', 6)).map((x) => x.slug)).toEqual(['country-house']); // a room for four is not offered to six
  });
  test('a car is charged by the day and taken on every one of those days', async () => {
    const [a, b2, c, d] = await slots('mountain-car'), u = await who(), k = await book(u, a.id, 3, { people: 4 }), r = await row(k);
    expect(r.total_halalas).toBe(38000 * 3); expect(r.seats).toBe(1); expect(+new Date(r.ends_at) - +new Date(r.starts_at)).toBe(3 * 864e5);
    const after = await slots('mountain-car'); expect(after.slice(0, 4).map((s) => s.n)).toEqual([a.n - 1, b2.n - 1, c.n - 1, d.n]);
    await db.as(u, 'select cancel_booking($1, null)', [k]); expect((await slots('mountain-car'))[1].n).toBe(b2.n);
  });
  test('the last house cannot be sold twice over crossing nights', async () => {
    const s = await slots('country-house'); // two houses
    await book(await who(), s[0].id, 3); await book(await who(), s[1].id, 2);
    await expect(book(await who(), s[0].id, 2)).rejects.toThrow('slot_full'); await expect(book(await who(), s[2].id)).rejects.toThrow('slot_full');
    const times = (await db.as(null, "select x from experiences e, open_times(e.id, 2, 2) x where e.slug = 'country-house'")).map((r) => Number(r.x.id)); expect(times).not.toContain(s[0].id); expect(times).toContain(s[3].id);
    if (_.includes('server')) { const five = await Promise.allSettled(Array.from({ length: 5 }, async (__, i) => book(await who(), s[4 + (i % 2)].id, 2))); expect(five.filter((x) => x.status === 'fulfilled').length).toBe(2); }
  });
  test('days are only for things sold by the day, and requests are few and short', async () => {
    const u = await who(), [m] = await slots('village-museum'), [g] = await slots('asir-gift-box');
    await expect(book(u, m.id, 2)).rejects.toThrow('units_range'); await expect(book(u, (await slots('family-car'))[0].id, 15)).rejects.toThrow('units_range');
    await expect(book(u, m.id, 1, { request: { phone: '0500000000' } })).rejects.toThrow('request_invalid'); await expect(book(u, m.id, 1, { request: { diet: 'x'.repeat(81) } })).rejects.toThrow('request_invalid');
    await expect(book(u, g.id)).rejects.toThrow('place_required');
    const key = randomUUID(), b = await book(u, g.id, 1, { request: { place: 'فندق تجريبي' }, key }); expect((await row(b)).request).toEqual({ place: 'فندق تجريبي' }); expect(await book(u, g.id, 1, { request: { place: 'آخر' }, key })).toBe(b); expect((await row(b)).request.place).toBe('فندق تجريبي');
  });
  test('extras still add up, and one provider’s refusal leaves the rest of the day alone', async () => {
    const u = await who(), [hike] = await slots('ridge-hike'), [fire] = await slots('storyteller-evening');
    const a = await book(u, hike.id, 1, { kinds: ['photographer'] }), b = await book(u, fire.id); expect((await row(a)).total_halalas).toBe(85000);
    for (const x of [a, b]) { const p = (await db.as(u, 'select begin_payment($1, true) id', [x]))[0].id; await db.as(u, 'select demo_payment($1, true)', [p]); }
    await db.as('00000000-0000-4000-8000-000000000027', "select cancel_booking($1, 'الراوي مريض')", [b]);
    expect((await row(a)).status).toBe('confirmed'); expect((await row(b)).status).toBe('cancelled'); expect((await db.owner('select amount_halalas a from refunds where booking_id = $1', [b]))[0].a).toBe(22000);
    expect((await db.as(null, "select x from extra_offers('ar', 'photographer') x")).map((r) => r.x.slug)).toContain('ridge-hike');
  });
  test('a day is put together from the server’s own times and prices', async () => {
    const day = (await db.owner("select (today_riyadh() + 7 + (12 - extract(dow from today_riyadh() + 7)::int) % 7)::text d"))[0].d; // a Friday at least a week away
    const o = (await db.as(null, "select x from day_options('ar', $1, 2) x", [day])).map((r) => r.x), at = (s: string) => o.find((x) => x.slug === s)!;
    expect(o.map((x) => x.slug)).toEqual(expect.arrayContaining(['juniper-walk', 'asiri-table', 'storyteller-evening', 'mountain-car']));
    const items = [{ slug: 'storyteller-evening', at: at('storyteller-evening').starts_at }, { slug: 'juniper-walk', at: at('juniper-walk').starts_at, kinds: ['photographer'] }, { slug: 'mountain-car', at: at('mountain-car').starts_at, units: 2 }, { slug: 'village-draft', at: at('juniper-walk').starts_at }, { slug: 'asiri-table', at: '2020-01-01T10:00:00Z' }];
    const l = (await db.as(null, "select x from plan_lines('ar', $1, 2) x", [JSON.stringify(items)])).map((r) => r.x);
    expect(l.map((x) => [x.slug, x.line, x.ok, x.service_halalas])).toEqual([['asiri-table', 4, false, 44000], ['juniper-walk', 1, true, 40000], ['mountain-car', 2, true, 76000], ['storyteller-evening', 0, true, 22000]]);
    expect(l[1].extras).toEqual([{ kind: 'photographer', price_halalas: 35000, on: true }, { kind: 'gift', price_halalas: 15000, on: false }]);
    expect((await db.as(null, "select x from plan_lines('ar', $1, 9) x", [JSON.stringify(items.slice(1, 2))]))[0].x).toMatchObject({ ok: false, too_many: true, service_halalas: null });
  });
});
