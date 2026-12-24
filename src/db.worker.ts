import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { worker } from '@electric-sql/pglite/worker';

const files = import.meta.glob('../db/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const api = Object.values(import.meta.glob('../db/api.sql', { query: '?raw', import: 'default', eager: true }))[0] as string;
/** Enough to notice that the file changed; not a security measure. */
const print = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return `api-${h}`; };

async function open(dataDir?: string) {
  const db = await PGlite.create({ dataDir, relaxedDurability: true, extensions: { btree_gist } });
  await db.exec('create schema if not exists migrations; create table if not exists migrations.applied (name text primary key)');
  const done = new Set((await db.query<{ name: string }>('select name from migrations.applied')).rows.map((r) => r.name));
  for (const path of Object.keys(files).sort()) {
    const name = path.split('/').pop()!;
    if (done.has(name)) continue;
    await db.transaction(async (tx) => { await tx.exec(files[path]); await tx.query('insert into migrations.applied values ($1)', [name]); });
  }
  if (!done.has(print(api))) await db.transaction(async (tx) => { await tx.exec(api); await tx.query('insert into migrations.applied values ($1)', [print(api)]); });
  await db.exec('select public.roll_slots(); select public.expire_holds(); select public.tend_trips()');
  setInterval(() => { db.exec('select public.expire_holds(); select public.tend_trips()').catch(() => {}); }, 30_000); // a server would run this as a scheduled job
  return db;
}

worker({
  async init(options) {
    // Private windows may refuse storage; the app then still works, and forgets when closed.
    try { return await open(options.dataDir); } catch (e) { console.warn('storage unavailable, using memory', e); return open(); }
  },
});
