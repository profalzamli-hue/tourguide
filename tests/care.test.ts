import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { lite, server, type Db } from './db';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, [salem, reem, compliance, admin] = [11, 12, 31, 32].map(id);
const engines: [string, () => Promise<Db>][] = [['in the browser engine', lite]]; if (process.env.TEST_PG) engines.push(['on a PostgreSQL server', () => server(process.env.TEST_PG!)]);
describe.each(engines)('care, %s', (_, open) => {
  let db: Db, used = 0; beforeAll(async () => { db = await open(); }); afterAll(() => db.close());
  const booked = async () => { const u = (await db.as(null, "select demo_signup('Traveller', 'ar') id"))[0].id as string, s = (await db.owner("select s.id from slots s join experiences e on e.id = s.experience_id where e.slug = 'old-abha-morning' and s.starts_at > now() + interval '3 days' and not closed and not exists (select 1 from bookings b where b.slot_id = s.id) order by starts_at offset $1 limit 1", [used++ % 2]))[0].id, b = (await db.as(u, 'select start_booking($1, 2, $2) id', [s, randomUUID()]))[0].id as string, p = (await db.as(u, 'select begin_payment($1, true) id', [b]))[0].id; await db.as(u, 'select demo_payment($1, true)', [p]); return { u, b }; };
  const care = async (who: string, b: string) => (await db.as(who, 'select trip_care($1) x', [b]))[0].x;
  const kinds = async (u: string, b: string) => (await db.as(u, 'select kind from notices where booking_id = $1 order by id', [b])).map((r) => r.kind);
  const yes = (u: string, b: string, items = ['nuts']) => db.as(u, 'select save_care($1, $2, true)', [b, items]);

  test('the health note needs agreement, is read only by who serves, and leaves by itself', async () => {
    const { u, b } = await booked(), other = await booked();
    await expect(db.as(u, 'select save_care($1, $2, false)', [b, ['nuts']])).rejects.toThrow('care_agree'); await expect(yes(u, b, ['diabetes'])).rejects.toThrow(); await expect(yes(other.u, b)).rejects.toThrow('not_found'); await expect(yes(salem, b)).rejects.toThrow('not_found');
    await yes(u, b, ['nuts', 'walking']); expect((await care(u, b)).items).toEqual(['nuts', 'walking']); expect((await care(salem, b)).items).toEqual(['nuts', 'walking']);
    for (const x of [reem, admin, compliance, other.u]) expect((await care(x, b)).items).toBeNull();
    await db.owner("update bookings set starts_at = now() - interval '27 hours', ends_at = now() - interval '25 hours', status = 'completed', finished_at = now() - interval '25 hours' where id = $1", [b]); expect((await care(salem, b)).items).toBeNull();
    await db.owner('select tend_trips()'); expect((await db.owner('select count(*)::int n from care_notes where booking_id = $1', [b]))[0].n).toBe(0);
    await yes(other.u, other.b); await db.as(other.u, "select save_care($1, '{}', false)", [other.b]); expect((await care(salem, other.b)).items).toBeNull();
    await yes(other.u, other.b); await db.as(other.u, 'select cancel_booking($1, null)', [other.b]); expect((await care(salem, other.b)).items).toBeNull();
  });
  test('no picture without permission; permission says where and how long, and can be withdrawn long after', async () => {
    const { u, b } = await booked(), give = (who: string, level: string, places: string[] = [], days: number | null = null) => db.as(who, 'select save_photo($1, $2, $3, $4, true, false)', [b, level, places, days]);
    expect((await care(salem, b)).photo).toBeNull(); await expect(give(salem, 'publish', ['social'], 30)).rejects.toThrow('not_found'); await expect(give(u, 'publish')).rejects.toThrow('photo_where'); await expect(give(u, 'publish', ['tv'], 30)).rejects.toThrow();
    await give(u, 'mine'); expect((await care(salem, b)).photo).toMatchObject({ level: 'mine', places: [], first_name: false, child: false }); await give(u, 'publish', ['social'], 30); expect((await care(salem, b)).photo).toMatchObject({ level: 'publish', places: ['social'], first_name: true, over: false, withdrawn_at: null });
    expect((await care(reem, b)).photo).toBeNull(); await db.owner("update bookings set status = 'completed', starts_at = now() - interval '400 days', ends_at = now() - interval '399 days' where id = $1", [b]);
    await give(u, 'none'); await give(u, 'none'); const p = (await care(salem, b)).photo; expect(+new Date(p.remove_by) - +new Date(p.withdrawn_at)).toBe(48 * 3600e3); expect((await kinds(salem, b)).filter((k) => k === 'photo_no')).toHaveLength(1);
  });
  test('an urgent report reaches the staff, never the other side, and can quiet the provider', async () => {
    const { u, b } = await booked(), send = (who: string, kind = 'harassment', quiet = false) => db.as(who, "select send_report($1, $2, 'مثال', $3)", [b, kind, quiet]);
    await expect(send(reem)).rejects.toThrow('not_found'); await db.as(salem, "select send_message($1, 'أهلًا')", [b]); await send(u, 'harassment', true); await send(salem, 'stopped', true);
    await expect(db.as(salem, "select send_message($1, 'لماذا؟')", [b])).rejects.toThrow('messages_closed'); await db.as(u, "select send_message($1, 'وصلت')", [b]);
    expect((await care(salem, b)).quiet).toBe(false); expect((await care(u, b)).quiet).toBe(true); expect((await db.as(salem, 'select side from urgent_reports')).map((r) => r.side)).toEqual(['provider']); expect((await db.as(u, 'select side from urgent_reports')).map((r) => r.side)).toEqual(['traveller']);
    expect(await db.as(compliance, "select report_queue('ar')")).toHaveLength(0); const q = (await db.as(admin, "select report_queue('ar') x")).map((r) => r.x); expect(q.map((r) => [r.side, r.quiet])).toEqual([['traveller', true], ['provider', true]]); expect(JSON.stringify(q)).not.toContain('guest_name');
    expect(await kinds(salem, b)).not.toContain('report_answered'); await expect(db.as(salem, "select answer_report($1, 'تم', true)", [q[0].id])).rejects.toThrow('not_authorized'); await expect(db.as(admin, 'select answer_report($1, null, true)', [q[0].id])).rejects.toThrow('reason_required');
    await db.as(admin, 'select answer_report($1, null, false)', [q[0].id]); await db.as(admin, "select answer_report($1, 'اتصلنا بك', true)", [q[0].id]); expect((await db.as(u, 'select my_reports($1) x', [b]))[0].x).toMatchObject({ status: 'closed', answer: 'اتصلنا بك' }); expect(await kinds(u, b)).toContain('report_answered');
    for (let i = 0; i < 4; i++) await send(u, 'other'); await expect(send(u, 'other')).rejects.toThrow('too_many_messages');
    for (const t of ['care_notes', 'photo_consents', 'urgent_reports', 'quiet_bookings']) await expect(db.as(u, `delete from ${t}`)).rejects.toThrow();
  });
});
