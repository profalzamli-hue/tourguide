import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { lite, server, type Db } from './db';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, [salem, reem, admin] = [11, 12, 32].map(id);
const engines: [string, () => Promise<Db>][] = [['in the browser engine', lite]]; if (process.env.TEST_PG) engines.push(['on a PostgreSQL server', () => server(process.env.TEST_PG!)]);
describe.each(engines)('trust, %s', (_, open) => {
  let db: Db, used = 0; beforeAll(async () => { db = await open(); }); afterAll(() => db.close());
  const booked = async () => { const u = (await db.as(null, "select demo_signup('Traveller', 'ar') id"))[0].id as string, s = (await db.owner("select s.id from slots s join experiences e on e.id = s.experience_id where e.slug = 'old-abha-morning' and s.starts_at > now() + interval '3 days' and not closed and not exists (select 1 from bookings b where b.slot_id = s.id) order by starts_at offset $1 limit 1", [used++ % 2]))[0].id, b = (await db.as(u, 'select start_booking($1, 2, $2) id', [s, randomUUID()]))[0].id as string, p = (await db.as(u, 'select begin_payment($1, true) id', [b]))[0].id; await db.as(u, 'select demo_payment($1, true)', [p]); return { u, b }; };
  const done = async () => { const x = await booked(); await db.owner("update bookings set status = 'completed', starts_at = now() - interval '5 hours', ends_at = now() - interval '2 hours', finished_at = now() - interval '2 hours' where id = $1", [x.b]); return x; };
  const exp = async (slug: string) => (await db.owner('select id, provider_id from experiences where slug = $1', [slug]))[0], all = async (who: string | null, q: string, p: unknown[] = []) => (await db.as(who, `select ${q} x`, p)).map((r) => r.x);

  test('one review for each finished trip, by the person who booked it; the provider answers once and removes nothing', async () => {
    const open = await booked(), a = await done(), b = await done(), e = await exp('old-abha-morning'), say = (u: string, bk: string, n: number | null = 2, t = 'تأخرنا نصف ساعة') => db.as(u, 'select leave_review($1, $2, $3)', [bk, n, t]);
    await expect(say(open.u, open.b)).rejects.toThrow('not_now'); await expect(say(b.u, a.b)).rejects.toThrow('not_found'); await expect(say(a.u, a.b, null)).rejects.toThrow('stars_required'); await expect(say(a.u, a.b, 6)).rejects.toThrow('stars_required');
    await say(a.u, a.b); await expect(say(a.u, a.b, 5)).rejects.toThrow('already_reviewed'); await say(b.u, b.b, 5, '');
    const seen = await all(null, 'public_reviews($1, null)', [e.id]); expect(seen.map((r) => r.stars).sort()).toEqual([2, 5]); expect(seen[0]).toMatchObject({ n: 2, mean: 3.5 }); expect(JSON.stringify(seen)).not.toMatch(/author|booking|guest/);
    for (const c of ['author', 'booking_id']) await expect(db.as(null, `select ${c} from reviews`)).rejects.toThrow(); await expect(db.as(a.u, 'update reviews set stars = 5')).rejects.toThrow(); await expect(db.as(salem, 'delete from reviews')).rejects.toThrow();
    const low = seen.find((r) => r.stars === 2).id; await expect(db.as(reem, "select reply_review($1, 'شكرًا')", [low])).rejects.toThrow('not_found'); await db.as(salem, "select reply_review($1, 'نعتذر، وقد غيّرنا نقطة اللقاء')", [low]); await expect(db.as(salem, "select reply_review($1, 'ثانية')", [low])).rejects.toThrow('not_found');
    await expect(db.as(salem, "select hide_review($1, 'لا يعجبني')", [low])).rejects.toThrow('not_authorized'); await expect(db.as(admin, "select hide_review($1, '')", [low])).rejects.toThrow('reason_required'); await db.as(admin, "select hide_review($1, 'رقم جوال شخص آخر')", [low]);
    expect(await all(null, 'public_reviews($1, null)', [e.id])).toHaveLength(1); expect((await all(a.u, 'my_review($1)', [a.b]))[0]).toMatchObject({ hidden: true, why: 'رقم جوال شخص آخر' }); expect((await db.as(admin, "select 1 from audit_log where action = 'review.hidden'"))).toHaveLength(1);
    expect((await all(null, "experience_cards('ar', null, null, null, null, null, null, 'soon', 60)")).find((c) => c.slug === 'old-abha-morning')).toMatchObject({ reviews: 1, stars: 5, fit: ['children', 'elders'] });
    await db.owner('update bookings set user_id = $1 where id = $2', [salem, open.b]); await db.owner("update bookings set status = 'completed' where id = $1", [open.b]); await expect(say(salem, open.b, 5)).rejects.toThrow('own_review');
  });
  test('the exact place reaches only the two sides of a confirmed booking', async () => {
    const { u, b } = await booked(), other = await booked(), e = await exp('old-abha-morning'); expect((await all(u, 'trip_meeting($1)', [b]))[0].lat).toBeCloseTo(18.2164); expect(await all(salem, 'trip_meeting($1)', [b])).toHaveLength(1);
    for (const x of [other.u, reem, admin, null]) if (x) expect(await all(x, 'trip_meeting($1)', [b])).toHaveLength(0); await expect(db.as(null, 'select trip_meeting($1)', [b])).rejects.toThrow(); for (const x of [null, u, salem]) await expect(db.as(x, 'select * from meeting_points')).rejects.toThrow();
    expect(JSON.stringify(await all(null, "experience_page('ar', 'old-abha-morning')"))).not.toContain('42.5053');
    const save = (who: string, lat: number | null, lng: number | null) => db.as(who, "select save_meeting($1, 'عند البوابة', 'At the gate', $2, $3)", [e.id, lat, lng]); await expect(save(reem, 18.2, 42.5)).rejects.toThrow('not_authorized'); await expect(save(salem, 48.8, 2.3)).rejects.toThrow('map_point'); await expect(save(salem, 18.2, null)).rejects.toThrow('map_point');
    await save(salem, 18.21, 42.51); expect((await all(u, 'trip_meeting($1)', [b]))[0].place_en).toBe('At the gate'); await db.as(other.u, 'select cancel_booking($1, null)', [other.b]); expect(await all(other.u, 'trip_meeting($1)', [other.b])).toHaveLength(0);
  });
  test('a question is between the visitor and that provider', async () => {
    const { u } = await booked(), x = await booked(), e = await exp('old-abha-morning'), ask = (t = 'هل تناسب طفلًا في الخامسة؟') => db.as(u, 'select ask_question($1, $2)', [e.id, t]);
    await expect(db.as(null, "select ask_question($1, 'سؤال طويل')", [e.id])).rejects.toThrow(); await expect(ask('ما')).rejects.toThrow('question_length'); await expect(db.as(u, "select ask_question($1, 'سؤال طويل')", [(await exp('expired-walk')).id])).rejects.toThrow('not_found'); await ask();
    expect(await all(x.u, "my_questions('ar')")).toHaveLength(0); expect(await db.as(admin, 'select id from questions')).toHaveLength(0); expect(await all(reem, "office_questions('ar', $1)", [e.provider_id])).toHaveLength(0); const [q] = await all(salem, "office_questions('ar', $1)", [e.provider_id]); expect(q.body).toContain('الخامسة'); expect(JSON.stringify(q)).not.toContain(u);
    await expect(db.as(reem, "select answer_question($1, 'نعم')", [q.id])).rejects.toThrow('not_found'); const n = async (who: string) => (await all(who, 'fresh_notices()'))[0].n, [before, office] = [await n(u), await n(salem)]; await db.as(salem, "select answer_question($1, 'نعم، والمشي قصير')", [q.id]);
    expect([await n(u), await n(salem)]).toEqual([before + 1, office - 1]); expect((await all(u, "my_questions('ar')"))[0]).toMatchObject({ answer: 'نعم، والمشي قصير', fresh: true }); await db.as(u, 'select see_answers()'); expect(await n(u)).toBe(before);
    for (let i = 0; i < 5; i++) await ask(); await expect(ask()).rejects.toThrow('too_many_messages');
  });
  test('a picture needs the person’s agreement and leaves when they say so; steps are counted without a person', async () => {
    const e = await exp('old-abha-morning'), face = 'data:image/webp;base64,UklGRg==', save = (who: string, f: string | null, ok = true) => db.as(who, "select save_person($1, 'أهلًا', 'Hi', 'الحارات', 'The quarters', 2018, $2, $3)", [e.provider_id, f, ok]), page = async () => (await all(null, "provider_page('ar', 'salem', 'guide')"))[0];
    await expect(save(reem, face)).rejects.toThrow('not_authorized'); await expect(save(salem, face, false)).rejects.toThrow('face_agree'); await expect(save(salem, 'data:text/html;base64,AAAA')).rejects.toThrow(); await expect(save(salem, 'https://example.com/a.jpg')).rejects.toThrow(); await save(salem, face); expect(await page()).toMatchObject({ face, quote: 'أهلًا', known: 'الحارات', since_year: 2018 });
    await save(salem, null, false); expect((await page()).face).toBe(face); await save(salem, '', false); expect((await page()).face).toBeNull();
    await db.as(null, "select count_step('open', 'ar')"); await db.as(null, "select count_step('open', 'en')"); await expect(db.as(null, "select count_step('name', 'ar')")).rejects.toThrow(); expect(await all(salem, 'funnel(30)')).toHaveLength(0); expect((await all(admin, 'funnel(30)'))[0]).toMatchObject({ open: 2, english: 1, date: 0 }); await expect(db.as(admin, 'select * from step_counts')).rejects.toThrow();
  });
  test('steps and suitability are part of the reviewed page', async () => {
    const e = (await all(null, "experience_page('en', 'juniper-walk')"))[0]; expect(e.steps).toHaveLength(4); expect(e.drive_min).toBe(30); expect((await db.owner("select content -> 'steps_en' s from experience_versions v join experiences e on e.id = v.experience_id where e.slug = 'juniper-walk' and v.status = 'published'"))[0].s).toHaveLength(4);
  });
});
