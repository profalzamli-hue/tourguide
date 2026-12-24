import { PGlite } from '@electric-sql/pglite';
import { worker } from '@electric-sql/pglite/worker';

const files = import.meta.glob('../db/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

async function open(dataDir?: string) {
  const db = await PGlite.create({ dataDir, relaxedDurability: true });
  await db.exec('create schema if not exists migrations; create table if not exists migrations.applied (name text primary key)');
  const done = new Set((await db.query<{ name: string }>('select name from migrations.applied')).rows.map((r) => r.name));
  for (const path of Object.keys(files).sort()) {
    const name = path.split('/').pop()!;
    if (done.has(name)) continue;
    await db.transaction(async (tx) => { await tx.exec(files[path]); await tx.query('insert into migrations.applied values ($1)', [name]); });
  }
  await db.exec('select public.refresh_demo_slots()');
  return db;
}

worker({
  async init(options) {
    // Private windows may refuse storage; the app then still works, and forgets when closed.
    try { return await open(options.dataDir); } catch (e) { console.warn('storage unavailable, using memory', e); return open(); }
  },
});
