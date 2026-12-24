import { PGliteWorker } from '@electric-sql/pglite/worker';
import { bump, session, type Args, type Home } from './db';

const NAME = 'tourguide-1';
let opening: Promise<PGliteWorker> | undefined;
/** PostgreSQL in a worker. Tabs share one copy, so two open tabs cannot damage the stored data. */
const open = () => (opening ??= PGliteWorker.create(new Worker(new URL('./db.worker.ts', import.meta.url), { type: 'module', name: 'db' }), { dataDir: `idb://${NAME}` }).then((db) => {
  // When the tab that held the database closes, another takes over; reload whatever was waiting on the old one.
  db.onLeaderChange(() => bump());
  return db;
}));
const several = new Map<string, boolean>();

export const home: Home = {
  async call(name: string, args: Args) {
    const db = await open(), keys = Object.keys(args), as = session.get();
    if (!/^[a-z_]+$/.test(name) || keys.some((k) => !/^[a-z_]+$/.test(k))) throw new Error('unexpected');
    if (!several.has(name)) several.set(name, !!(await db.query<{ x: boolean }>('select proretset x from pg_proc where proname = $1 limit 1', [name])).rows[0]?.x);
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${as ? 'authenticated' : 'anon'}`);
      await tx.query("select set_config('request.jwt.claims', $1, true)", [as ? JSON.stringify({ sub: as }) : '']);
      return (await tx.query<{ v: unknown }>(`select to_jsonb(r) v from public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, Object.values(args))).rows.map((r) => r.v);
    }) as unknown[];
    return several.get(name) ? rows : rows[0];
  },
  async leave() { /* nothing is held elsewhere */ },
  async erase() {
    session.set(null);
    await (await open()).close().catch(() => {});
    await new Promise<void>((done) => { const r = indexedDB.deleteDatabase(`/pglite/${NAME}`); r.onsuccess = r.onerror = r.onblocked = () => done(); });
    location.hash = ''; location.reload();
  },
};
