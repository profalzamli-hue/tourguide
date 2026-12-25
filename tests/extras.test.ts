import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { lite, server, type Db } from './db';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [salem, reem, compliance, admin] = [11, 12, 31, 32].map(id);
const engines: [string, () => Promise<Db>][] = [['in the browser engine', lite]];
if (process.env.TEST_PG) engines.push(['on a PostgreSQL server', () => server(process.env.TEST_PG!)]);
describe.each(engines)('%s', (_, open) => {
  let db: Db;
  beforeAll(async () => { db = await open(); });
  afterAll(() => db.close());
  const who = async () => (await db.as(null, "select demo_signup('Traveller', 'ar') id"))[0].id as string;
  const slot = async () => Number((await db.owner("select s.id from slots s join experiences e on e.id = s.experience_id where e.slug = 'old-abha-morning' and s.starts_at > now() + interval '3 days' and seats_left(s.id) >= 4 order by random() limit 1"))[0].id);
  const book = async (u: string, kinds: string[], hotel: string | null, key = randomUUID(), s?: number) => (await db.as(u, 'select book_with_extras($1, 2, $2, $3, $4) id', [s ?? await slot(), key, kinds, hotel]))[0].id as string;
  const total = async (b: string) => (await db.owner('select total_halalas t from bookings where id = $1', [b]))[0].t;

  test('services are priced by the server, kept with the booking, and refunded with it', async () => {
    const u = await who(), key = randomUUID(), s = await slot(), b = await book(u, ['photographer', 'gift'], ' فندق تجريبي ', key, s);
    expect(await total(b)).toBe(36000 + 35000 + 15000); expect(await book(u, ['photographer', 'gift'], 'فندق تجريبي', key, s)).toBe(b); expect(await total(b)).toBe(86000);
    const p = (await db.as(u, 'select begin_payment($1, true) id', [b]))[0].id; expect((await db.as(u, 'select demo_payment($1, true) r', [p]))[0].r).toBe('confirmed');
    await db.as(salem, "select save_extra($1, 'gift', 20000, true)", [id(101)]); const x = (await db.as(salem, 'select v from trip_extras($1) v', [b])).map((r) => r.v); expect(x.map((r) => [r.kind, r.price_halalas, r.hotel])).toEqual([['photographer', 35000, null], ['gift', 15000, 'فندق تجريبي']]);
    expect(await db.as(reem, 'select * from booking_extras where booking_id = $1', [b])).toEqual([]);
    await expect(db.as(reem, 'select finish_extra($1)', [x[1].id])).rejects.toThrow('not_found'); await expect(db.as(u, 'select finish_extra($1)', [x[1].id])).rejects.toThrow('not_found');
    await db.as(salem, 'select finish_extra($1)', [x[1].id]); await db.as(salem, 'select finish_extra($1)', [x[1].id]); expect((await db.as(u, "select kind from notices where booking_id = $1 and kind = 'gift_done'", [b]))).toHaveLength(1);
    expect((await db.as(u, 'select refund_halalas r from cancellation_quote($1)', [b]))[0].r).toBe(86000);
  });
  test('a gift needs a hotel, a stopped service cannot be bought, and nothing is held when that fails', async () => {
    const u = await who(); await expect(book(u, ['gift'], ' ')).rejects.toThrow('hotel_required'); await db.as(salem, "select save_extra($1, 'photographer', 35000, false)", [id(101)]);
    await expect(book(u, ['photographer'], null)).rejects.toThrow('extra_gone'); await expect(book(u, ['drone'], null)).rejects.toThrow('extra_gone'); expect(await db.as(u, 'select 1 from bookings where user_id = $1', [u])).toEqual([]);
    expect(await total(await book(u, [], null))).toBe(36000); await expect(db.as(reem, "select save_extra($1, 'gift', 5000, true)", [id(101)])).rejects.toThrow('not_authorized');
    expect((await db.as(null, 'select v from extra_list($1) v', [id(301)])).map((r) => r.v.kind)).toEqual(['gift']);
  });
  test('investor requests: one at a time, seen by the person and the admin only, and answered in words', async () => {
    const u = await who(), send = (w: string | null, field = 'stay', about = 'نُزل ريفي صغير قرب قرية تراثية') => db.as(w, "select send_invest($1, 'idea', 'abha', $2)", [field, about]);
    await expect(send(null)).rejects.toThrow(); await expect(send(u, 'gold')).rejects.toThrow(); await expect(send(u, 'stay', 'قصير')).rejects.toThrow(); await send(u); await expect(send(u)).rejects.toThrow('already_open');
    for (const w of [salem, compliance]) expect(await db.as(w, 'select * from invest_requests', [])).toEqual([]); const [r] = (await db.as(admin, "select v from invest_queue('ar') v")).map((x) => x.v); expect(r).toMatchObject({ field: 'stay', place: 'أبها' });
    await expect(db.as(compliance, "select answer_invest($1, 'جواب')", [r.id])).rejects.toThrow('not_authorized'); await expect(db.as(u, "select answer_invest($1, 'جواب')", [r.id])).rejects.toThrow('not_authorized'); await expect(db.as(admin, "select answer_invest($1, ' ')", [r.id])).rejects.toThrow('reason_required');
    await db.as(admin, "select answer_invest($1, 'ابدأ بالدليل الرسمي')", [r.id]); await expect(db.as(admin, "select answer_invest($1, 'مرة أخرى')", [r.id])).rejects.toThrow('not_found'); expect((await db.as(u, 'select v from my_invest() v'))[0].v).toMatchObject({ status: 'answered', note: 'ابدأ بالدليل الرسمي' }); await send(u);
    await expect(db.as(u, "update invest_requests set note = 'x'", [])).rejects.toThrow();
  });
  test('job applications: one at a time, seen by the person and the admin only, and answered with a reason', async () => {
    const u = await who(), send = (w: string, o = 'support') => db.as(w, "select send_job($1, 'abha', '{ar}', 'خبرة ثلاث سنوات في خدمة الزوار')", [o]);
    await send(u); await expect(send(u)).rejects.toThrow('already_open'); await expect(send(u, 'none')).rejects.toThrow('job_closed'); await expect(db.as(null, "select send_job('support', 'abha', '{ar}', 'خبرة ثلاث سنوات في خدمة الزوار')")).rejects.toThrow();
    for (const w of [salem, compliance]) expect(await db.as(w, 'select * from job_applications', [])).toEqual([]); const [j] = (await db.as(admin, "select v from job_queue('ar') v")).map((r) => r.v); expect(j.base).toBe('أبها');
    await expect(db.as(compliance, "select decide_job($1, true, 'مناسب')", [j.id])).rejects.toThrow('not_authorized'); await expect(db.as(admin, "select decide_job($1, true, '')", [j.id])).rejects.toThrow('reason_required');
    await db.as(admin, "select decide_job($1, true, 'سنراسلك للمقابلة')", [j.id]); expect((await db.as(u, "select v from my_job('support') v"))[0].v).toMatchObject({ status: 'shortlisted', note: 'سنراسلك للمقابلة' });
    await db.as(admin, "select set_opening('support', false)"); await expect(send(u)).rejects.toThrow('job_closed'); await expect(db.as(u, "select set_opening('support', true)")).rejects.toThrow('not_authorized');
  });
  test('a partner confirms that they provide the service, and the reviewers see it', async () => {
    const u = await who(), apply = (own: string) => db.as(u, `select send_application('guide', 'دليل جديد', 'DEMO-77', 'عام', '2099-01-01', null, '{ar}', 'abha', ''${own})`), job = (own: string) => db.as(u, `select send_job('photographer', 'abha', '{ar}', 'أصوّر في عسير منذ خمس سنوات'${own})`);
    for (const f of [apply, job]) { await expect(f('')).rejects.toThrow('own_service'); await expect(f(', null')).rejects.toThrow('own_service'); await f(', true'); }
    expect((await db.as(compliance, 'select own_service from provider_applications where user_id = $1', [u]))[0].own_service).toBe(true); expect((await db.as(admin, "select v from job_queue('ar') v")).map((r) => r.v).find((r) => r.partner)).toMatchObject({ own_service: true });
  });
});
