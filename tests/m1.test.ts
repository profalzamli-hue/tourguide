import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { lite, server, type Db, type Row } from './db';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [guide, reem, majed, ownerA, ownerB, staffB, compliance, admin] = [11, 12, 14, 21, 22, 23, 31, 32].map(id);
const [pSalem, pReem, pFaris, pMajed, compA, compB] = [101, 102, 103, 104, 201, 202].map(id);
const content = (o: Row = {}) => ({ destination: 'abha', category: 'nature', scene: 'juniper', title_ar: 'تجربة اختبار', title_en: 'Test experience', summary_ar: 'وصف كافٍ', summary_en: 'Enough text',
  includes_ar: ['ماء'], includes_en: ['Water'], excludes_ar: [], excludes_en: [], meeting_ar: 'أبها', meeting_en: 'Abha', safety_ar: 'لا قيود', safety_en: 'None',
  languages: ['ar'], duration_min: 120, effort: 1, price_halalas: 10000, price_unit: 'person', max_group: 6, ...o });
const engines: [string, () => Promise<Db>][] = [['in the browser engine', lite]];
if (process.env.TEST_PG) engines.push(['on a PostgreSQL server', () => server(process.env.TEST_PG!)]);

describe.each(engines)('%s', (_, open) => {
  let db: Db;
  beforeAll(async () => { db = await open(); });
  afterAll(() => db.close());
  const save = async (uid: string, exp: string | null, provider: string | null, c: Row) => (await db.as(uid, 'select save_experience($1, $2, $3) id', [exp, provider, JSON.stringify(c)]))[0].id as string;
  const rules = (uid: string, exp: string, days: number[], at: string, n = 4) => db.as(uid, 'select add_rules($1, $2, $3, $4)', [exp, days, at, n]);
  const submit = (uid: string, exp: string) => db.as(uid, 'select submit_experience($1)', [exp]);
  const decide = async (uid: string, exp: string, ok = true, why: string | null = null) => {
    const [v] = await db.owner("select id from experience_versions where experience_id = $1 order by version desc limit 1", [exp]);
    return db.as(uid, 'select decide_experience($1, $2, $3)', [v.id, ok, why]);
  };
  const shown = async (exp: string) => (await db.as(null, 'select title_en, price_halalas from experiences where id = $1', [exp]))[0];
  const bySlug = async (s: string) => (await db.owner('select id from experiences where slug = $1', [s]))[0].id as string;
  const slotCount = async (exp: string) => (await db.owner('select count(*)::int n from slots where experience_id = $1 and starts_at > now()', [exp]))[0].n as number;

  test('T05 a guide cannot be scheduled in two places, and travel time counts', async () => {
    const e = await save(guide, null, pSalem, content());
    // old-abha-morning runs Sunday 08:00 for 180 minutes, then 30 minutes of travel
    await expect(rules(guide, e, [0], '10:00')).rejects.toThrow('schedule_conflict|صباح في أبها القديمة|A morning in old Abha');
    await expect(rules(guide, e, [0], '11:15')).rejects.toThrow('schedule_conflict');
    expect(await db.owner('select 1 from availability_rules where experience_id = $1', [e])).toEqual([]);
    await rules(guide, e, [0], '11:30'); expect(await slotCount(e)).toBeGreaterThan(7);
    await expect(rules(guide, e, [0], '11:30')).rejects.toThrow('duplicate_rule');
    await expect(rules(guide, e, [0], '12:00')).rejects.toThrow('schedule_conflict');
    await expect(rules(guide, e, [1], '20:00', 7)).rejects.toThrow('capacity_limit');
  });
  test('T05 the clash is also caught across companies that share a guide', async () => {
    const e = await save(ownerB, null, compB, content({ lead_id: pSalem }));
    await expect(rules(ownerB, e, [2], '09:00')).rejects.toThrow('schedule_conflict');
    await rules(ownerB, e, [3], '09:00'); expect(await slotCount(e)).toBeGreaterThan(7);
  });
  test('a day off removes that day everywhere the guide works, and returns when cancelled', async () => {
    const market = await bySlug('khamis-market'), before = await slotCount(market);
    await db.as(guide, 'select add_day_off($1, today_riyadh() + 7, today_riyadh() + 13, $2)', [pSalem, 'سفر']);
    expect(await slotCount(market)).toBe(before - 3);
    const [x] = await db.as(guide, 'select id from availability_exceptions');
    expect(await db.as(ownerB, 'select 1 from availability_exceptions')).toEqual([]);
    await expect(db.as(ownerB, 'select remove_day_off($1)', [x.id])).rejects.toThrow('not_authorized');
    await db.as(guide, 'select remove_day_off($1)', [x.id]); expect(await slotCount(market)).toBe(before);
    await expect(db.as(guide, "select add_day_off($1, '2030-01-02', '2030-01-01', '')", [pSalem])).rejects.toThrow('date_range');
  });
  test('no slots after the licence expires, and a longer travel time is checked', async () => {
    expect((await db.owner("select bool_and((starts_at at time zone 'Asia/Riyadh')::date <= p.license_expires_on) ok from slots s join experiences e on e.id = s.experience_id join providers p on p.id = e.provider_id"))[0].ok).toBe(true);
    await expect(db.as(guide, 'select set_buffer($1, 60)', [pSalem])).rejects.toThrow('schedule_conflict');
    await expect(db.as(ownerB, 'select set_buffer($1, 0)', [pSalem])).rejects.toThrow('not_authorized');
  });
  test('hiking and cycling need distance and climb, and visitors see them once approved', async () => {
    await expect(save(guide, null, pSalem, content({ category: 'hiking' }))).rejects.toThrow('trail_facts');
    await expect(save(guide, null, pSalem, content({ category: 'cycling', distance_m: 50, climb_m: 0 }))).rejects.toThrow();
    const e = await save(guide, null, pSalem, content({ category: 'hiking', distance_m: 5200, climb_m: 240, effort: 2 })); await submit(guide, e); await decide(admin, e);
    expect((await db.as(null, 'select category, distance_m, climb_m from experiences where id = $1', [e]))[0]).toEqual({ category: 'hiking', distance_m: 5200, climb_m: 240 });
  });
  test('visitors keep the published version until an admin approves the new one', async () => {
    const e = await bySlug('qatt-workshop');
    await save(reem, e, null, { price_halalas: 19900 }); expect((await shown(e)).price_halalas).toBe(15000);
    await submit(reem, e); await expect(save(reem, e, null, { price_halalas: 1 })).rejects.toThrow('in_review');
    for (const u of [reem, compliance, ownerA]) await expect(decide(u, e)).rejects.toThrow('not_authorized');
    await expect(decide(admin, e, false, '')).rejects.toThrow('reason_required');
    await decide(admin, e, false, 'أوضح السعر'); expect((await shown(e)).price_halalas).toBe(15000);
    await submit(reem, e); await decide(admin, e); expect((await shown(e)).price_halalas).toBe(19900);
    expect((await db.as(reem, 'select version, status from experience_versions where experience_id = $1 order by version', [e]))).toEqual([{ version: 1, status: 'superseded' }, { version: 2, status: 'published' }]);
    await expect(decide(admin, e)).rejects.toThrow('already_decided');
  });
  test('a new experience is hidden until approved, then can be paused', async () => {
    const e = await save(reem, null, pReem, content({ status: 'published', provider_id: compA }));
    expect((await db.owner('select status::text, provider_id from experiences where id = $1', [e]))[0]).toEqual({ status: 'draft', provider_id: pReem });
    expect(await shown(e)).toBeUndefined(); await submit(reem, e); expect(await shown(e)).toBeUndefined();
    await decide(admin, e); expect((await shown(e)).title_en).toBe('Test experience');
    await db.as(reem, 'select pause_experience($1, true)', [e]); expect(await shown(e)).toBeUndefined();
    await db.as(reem, 'select pause_experience($1, false)', [e]); expect(await shown(e)).toBeDefined();
  });
  test('content is checked by the database', async () => {
    await expect(save(guide, null, pSalem, content({ title_en: '' }))).rejects.toThrow('content_invalid');
    await expect(save(guide, null, pSalem, content({ languages: ['zh'] }))).rejects.toThrow('language_not_licensed');
    await expect(save(guide, null, pSalem, content({ price_halalas: 0 }))).rejects.toThrow(/check constraint/);
    await expect(save(guide, null, pSalem, content({ lead_id: pReem }))).rejects.toThrow('guide_not_linked');
    await expect(save(ownerA, null, compA, content({ lead_id: pReem }))).rejects.toThrow('guide_not_linked');
  });
  test('T03 an expired guide cannot submit; a company needs a licensed lead', async () => {
    const e = await save(majed, null, pMajed, content()); await expect(submit(majed, e)).rejects.toThrow('license_not_live');
    const c = await save(ownerA, null, compA, content()); await expect(submit(ownerA, c)).rejects.toThrow('lead_required');
  });
  test('T20 suspending a guide also hides the company experience they lead', async () => {
    const market = await bySlug('khamis-market');
    const set = (off: boolean) => db.as(compliance, 'select set_license_status($1, $2, $3)', [pSalem, off, 'test']);
    expect(await shown(market)).toBeDefined(); await set(true);
    expect(await shown(market)).toBeUndefined();
    expect(await db.as(null, "select 1 from search_experiences(null,'khamis-mushait',null,null,null,null,'soon')")).toEqual([]);
    await set(false); expect(await shown(market)).toBeDefined();
  });
  test('T16 and T22 other tenants cannot read or change drafts, rules or teams', async () => {
    const market = await bySlug('khamis-market');
    for (const t of ['availability_rules', 'experience_versions']) expect(await db.as(ownerA, `select 1 from ${t} where experience_id = $1`, [market])).toEqual([]);
    expect(await db.as(ownerA, 'select * from team($1)', [compB])).toEqual([]);
    await expect(save(ownerA, market, null, { price_halalas: 1 })).rejects.toThrow('not_authorized');
    await expect(save(ownerA, null, compB, content())).rejects.toThrow('not_authorized');
    await expect(rules(ownerA, market, [1], '08:00')).rejects.toThrow('not_authorized');
    await expect(db.as(ownerA, 'select create_invite($1, true)', [compB])).rejects.toThrow('not_authorized');
    await expect(db.as(ownerA, 'select rebuild_slots($1)', [market])).rejects.toThrow(/permission denied/);
    await expect(db.as(ownerA, "update experiences set status = 'published'")).rejects.toThrow(/permission denied/);
    await expect(db.as(null, 'select resource_id from slots')).rejects.toThrow(/permission denied/);
    expect(await db.as(ownerA, "update providers set bio_en = 'x' where id = $1 returning id", [compB])).toEqual([]);
    await expect(db.as(guide, "update providers set license_expires_on = '2099-01-01'")).rejects.toThrow(/permission denied/);
  });
  test('staff: view-only cannot edit, invites work once, removal is immediate', async () => {
    const market = await bySlug('khamis-market');
    expect(await db.as(staffB, 'select 1 from availability_rules where experience_id = $1', [market])).toHaveLength(3);
    await expect(rules(staffB, market, [1], '08:00')).rejects.toThrow('not_authorized');
    const [{ code }] = await db.as(ownerB, 'select create_invite($1, true) code', [compB]);
    const who = async () => (await db.as(null, "select demo_signup('New staff', 'ar') id"))[0].id as string;
    const a = await who(), b = await who();
    await db.as(a, 'select join_company($1)', [code.toLowerCase()]); await expect(db.as(b, 'select join_company($1)', [code])).rejects.toThrow('invite_invalid');
    await expect(db.as(a, 'select create_invite($1, true)', [compB])).rejects.toThrow('not_authorized');
    await rules(a, market, [1], '19:00'); await db.as(ownerB, 'select remove_member($1, $2)', [compB, a]);
    await expect(rules(a, market, [1], '21:30')).rejects.toThrow('not_authorized'); expect(await db.as(a, 'select 1 from organizations')).toEqual([]);
    await expect(db.as(ownerB, 'select remove_member($1, $2)', [compB, ownerB])).rejects.toThrow('not_found');
    await expect(db.as(guide, 'select join_company($1)', ['X'])).rejects.toThrow('cannot_join');
  });
  test('a guide must agree before a company can assign them', async () => {
    const f = id(13);
    await expect(save(ownerA, null, compA, content({ lead_id: pFaris }))).rejects.toThrow('guide_not_linked');
    await expect(db.as(ownerA, 'select answer_company($1, $2, true)', [compA, pFaris])).rejects.toThrow('not_authorized');
    await db.as(f, 'select answer_company($1, $2, true)', [compA, pFaris]);
    const e = await save(ownerA, null, compA, content({ lead_id: pFaris })); await submit(ownerA, e); await decide(admin, e); expect(await shown(e)).toBeDefined();
    await expect(db.as(f, 'select end_link($1, $2)', [compA, pFaris])).rejects.toThrow('guide_assigned');
    await expect(db.as(ownerA, 'select invite_guide($1, $2)', [compA, pMajed])).rejects.toThrow('license_not_live');
  });
  test('renewal needs evidence, then the expired guide and their dates return', async () => {
    const [r] = await db.as(majed, 'select id from license_renewals'), walk = await bySlug('expired-walk');
    expect(await slotCount(walk)).toBe(0);
    await expect(db.as(majed, 'select request_renewal($1, today_riyadh() + 900)', [pMajed])).rejects.toThrow('already_open');
    const go = (u: string, note: string) => db.as(u, "select decide_renewal($1, true, 'demo', $2, null)", [r.id, note]);
    await expect(go(admin, 'x')).rejects.toThrow('not_authorized'); await expect(go(compliance, '')).rejects.toThrow('verification_required');
    await go(compliance, 'ref'); expect(await shown(walk)).toBeDefined(); expect(await slotCount(walk)).toBeGreaterThan(6);
    await expect(db.as(majed, 'select request_renewal($1, today_riyadh() + 5)', [pMajed])).rejects.toThrow('renewal_date');
  });
  test('two simultaneous schedules for the same guide and time produce one', async () => {
    const mk = async () => save(reem, null, pReem, content());
    const [a, b] = [await mk(), await mk()];
    const r = await Promise.allSettled([rules(reem, a, [6], '08:00'), rules(reem, b, [6], '08:00')]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  });
});
