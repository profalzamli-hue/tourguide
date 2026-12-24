import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { lite, server, type Db, type Row } from './db';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [tourist, guideA, companyA, companyB, compliance, admin] = [id(1), id(11), id(21), id(22), id(31), id(32)];
const engines: [string, () => Promise<Db>][] = [['in the browser engine', lite]];
if (process.env.TEST_PG) engines.push(['on a PostgreSQL server', () => server(process.env.TEST_PG!)]);

describe.each(engines)('%s', (_, open) => {
  let db: Db, n = 1000;
  beforeAll(async () => { db = await open(); });
  afterAll(() => db.close());
  const signup = async () => (await db.as(null, "select demo_signup('Test user', 'ar') as id"))[0].id as string;
  const apply = async (uid: string, o: Row = {}) => {
    const a = { kind: 'guide', lic: `LIC-${++n}`, exp: '2099-01-01', cr: null, ...o };
    await db.as(uid, `insert into provider_applications (kind, display_name, license_number, license_category, license_expires_on, registration_number, languages, base_destination)
      values ($1, 'Name', $2, 'General', $3, $4, '{ar}', 'abha')`, [a.kind, a.lic, a.exp, a.cr]);
    return (await db.as(uid, "select id from provider_applications where status = 'submitted'"))[0].id as string;
  };
  const decide = (who: string, app: string, ok = true, source: string | null = 'demo', note: string | null = 'ref', reason: string | null = null) =>
    db.as(who, 'select decide_application($1, $2, $3, $4, $5)', [app, ok, source, note, reason]);
  const slugs = async (uid: string | null, args = "null,null,null,null,null,null,'soon'") =>
    (await db.as(uid, `select e.slug from search_experiences(${args}) s join experiences e using (id)`)).map((r) => r.slug).sort();

  test('T22 roles, status and other accounts cannot be changed by the user', async () => {
    const a = await signup();
    await expect(db.as(a, "insert into user_roles values ($1, 'admin')", [a])).rejects.toThrow(/permission denied/);
    await expect(db.as(a, 'update profiles set is_active = true')).rejects.toThrow(/permission denied/);
    await expect(db.as(a, "update providers set license_status = 'verified'")).rejects.toThrow(/permission denied/);
    expect(await db.as(a, "update profiles set full_name = 'Hacked' where id = $1 returning id", [tourist])).toEqual([]);
    expect((await db.as(a, 'select id from profiles')).map((r) => r.id)).toEqual([a]);
  });
  test('visitors cannot read private tables', async () => {
    for (const t of ['profiles', 'user_roles', 'provider_applications', 'organizations', 'organization_members', 'audit_log', 'launch_gates', 'experience_versions', 'availability_rules', 'license_renewals', 'organization_invites'])
      await expect(db.as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/);
  });
  test('T03 expired, suspended and draft offers never reach visitors', async () => {
    const seen = await slugs(null);
    expect(seen).toHaveLength(27);
    expect(seen).not.toContain('expired-walk'); expect(seen).not.toContain('village-draft');
    expect((await db.as(null, 'select slug from providers')).map((r) => r.slug).sort()).toEqual(['al-dabab', 'al-hajar', 'asir-lens', 'doroob', 'faris', 'majlis-alrawi', 'reem', 'salem', 'sarawat-stays']);
    expect(await db.as(null, "select 1 from experiences where slug in ('expired-walk', 'village-draft')")).toEqual([]);
    expect((await db.as(null, 'select count(distinct experience_id)::int n from slots'))[0].n).toBe(27);
  });
  test('T01 search filters by destination, category, language, group, text and date', async () => {
    expect(await slugs(null, "null,'abha','table',null,null,null,'soon'")).toEqual(['asiri-dinner', 'asiri-table']);
    expect(await slugs(null, "null,null,'craft',null,null,null,'soon'")).toEqual(['qatt-workshop']);
    expect(await slugs(null, "null,null,null,'fr',null,null,'soon'")).toEqual(['qatt-workshop', 'stone-houses']);
    expect(await slugs(null, "null,null,null,null,null,13,'soon'")).toEqual(['storyteller-evening', 'two-summits']);
    expect(await slugs(null, "'JUNIPER',null,null,null,null,null,'soon'")).toEqual(['juniper-walk']);
    expect(await slugs(null, "'%',null,null,null,null,null,'soon'")).toEqual([]);
    expect(await slugs(null, "null,null,null,null,'2001-01-01',null,'soon'")).toEqual([]);
    const [{ d }] = await db.as(null, "select to_char(min(starts_at) at time zone 'Asia/Riyadh', 'YYYY-MM-DD') d from slots s join experiences e on e.id = s.experience_id where e.slug = 'khamis-market' and starts_at > now()");
    expect(await slugs(null, `null,null,null,null,'${d}',null,'soon'`)).toContain('khamis-market');
  });
  test('T09 the total is computed by the database in whole halalas', async () => {
    const q = async (slug: string, party: number) => (await db.as(null, 'select q.* from experiences e, price_quote(e.id, $2) q where slug = $1', [slug, party]))[0];
    expect(await q('old-abha-morning', 3)).toEqual({ unit_halalas: 18000, quantity: 3, total_halalas: 54000 });
    expect(await q('stone-houses', 5)).toEqual({ unit_halalas: 60000, quantity: 1, total_halalas: 60000 });
    await expect(q('stone-houses', 8)).rejects.toThrow('party_size'); await expect(q('stone-houses', 0)).rejects.toThrow('party_size');
  });
  test('T04 only the compliance officer decides, with evidence, and it is logged', async () => {
    const a = await signup(), app = await apply(a);
    for (const who of [a, tourist, guideA, admin]) await expect(decide(who, app)).rejects.toThrow('not_authorized');
    await expect(decide(compliance, app, true, 'demo', ' ')).rejects.toThrow('verification_required');
    await expect(decide(compliance, app, true, 'trust me', 'x')).rejects.toThrow('verification_required');
    await expect(decide(compliance, app, false, null, null, '')).rejects.toThrow('reason_required');
    await decide(compliance, app);
    expect(await db.as(null, 'select is_demo from providers where owner_id = $1', [a])).toEqual([{ is_demo: true }]);
    expect((await db.as(a, 'select role::text from user_roles order by 1')).map((r) => r.role)).toEqual(['guide', 'tourist']);
    expect((await db.as(compliance, 'select action, actor from audit_log where entity_id = $1 order by id', [app]))).toEqual([
      { action: 'application.submitted', actor: a }, { action: 'application.approved', actor: compliance }]);
    await expect(decide(compliance, app)).rejects.toThrow('already_decided');
    await expect(apply(a)).rejects.toThrow(/row-level security/);
  });
  test('an applicant cannot pre-approve, apply twice or use an expired or taken licence', async () => {
    const a = await signup();
    await expect(db.as(a, "insert into provider_applications (kind, display_name, license_number, license_category, license_expires_on, languages, base_destination, status) values ('guide','Name','LIC-X','General','2099-01-01','{ar}','abha','approved')")).rejects.toThrow(/permission denied/);
    await expect(apply(a, { exp: '2020-01-01' })).rejects.toThrow(/row-level security/);
    const app = await apply(a, { lic: 'DEMO-101' });
    await expect(apply(a)).rejects.toThrow(/one_open_application/);
    await expect(decide(compliance, app)).rejects.toThrow('license_in_use');
    await decide(compliance, app, false, null, null, 'Already registered');
    await apply(a);
  });
  test('applications are private', async () => {
    const a = await signup(), app = await apply(a);
    expect(await db.as(tourist, 'select 1 from provider_applications where id = $1', [app])).toEqual([]);
    expect(await db.as(compliance, 'select 1 from provider_applications where id = $1', [app])).toHaveLength(1);
  });
  test('T16 companies cannot see each other', async () => {
    expect((await db.as(companyA, 'select registration_number r from organizations')).map((x) => x.r)).toEqual(['0000000201']);
    expect((await db.as(companyA, 'select user_id u from organization_members')).map((x) => x.u)).toEqual([companyA]);
    expect(await db.as(companyA, "select 1 from experiences where slug = 'village-draft'")).toEqual([]);
    expect(await db.as(companyB, "select 1 from experiences where slug = 'village-draft'")).toHaveLength(1);
  });
  test('T20 suspension hides the provider and offers at once; reinstating restores them', async () => {
    const set = (who: string, off: boolean, why = 'test') => db.as(who, 'select set_license_status($1, $2, $3)', [id(103), off, why]);
    await expect(set(admin, true)).rejects.toThrow('not_authorized'); await expect(set(compliance, true, '')).rejects.toThrow('reason_required');
    await set(compliance, true);
    expect(await slugs(null)).not.toContain('juniper-walk'); expect(await db.as(null, "select 1 from providers where slug = 'faris'")).toEqual([]);
    expect(await db.as(id(13), "select 1 from providers where slug = 'faris'")).toHaveLength(1);
    await set(compliance, false);
    expect(await slugs(null)).toContain('juniper-walk');
  });
  test('the audit log cannot be altered, even by the owner of the database', async () => {
    await expect(db.as(admin, 'delete from audit_log')).rejects.toThrow(/permission denied/);
    await expect(db.owner("update audit_log set action = 'x'")).rejects.toThrow('audit_append_only');
    await expect(db.owner('truncate audit_log')).rejects.toThrow('audit_append_only');
  });
  test('two simultaneous approvals produce one', async () => {
    const app = await apply(await signup());
    const r = await Promise.allSettled([decide(compliance, app), decide(compliance, app)]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  });
});
