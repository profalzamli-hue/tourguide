import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { expect, test } from 'vitest';

test('a visitor who used the first release keeps their account and application', async () => {
  const files = readdirSync('db/migrations').sort(), run = async (db: PGlite, names: string[]) => { for (const f of names) await db.transaction((tx) => tx.exec(readFileSync(`db/migrations/${f}`, 'utf8'))); };
  const old = await PGlite.create(); await run(old, files.slice(0, 4));
  await old.exec(`select demo_signup('زائر قديم', 'ar'); insert into provider_applications (user_id, kind, display_name, license_number, license_category, license_expires_on, languages, base_destination)
    select id, 'guide', 'قديم', 'OLD-1', 'General', '2099-01-01', '{ar}', 'abha' from profiles where full_name = 'زائر قديم'`);
  const data = await old.dumpDataDir('none'); await old.close();
  const db = await PGlite.create({ loadDataDir: data, extensions: { btree_gist } }); await run(db, files.slice(4)); // reopened with the new extension, as the browser does
  expect((await db.query("select a.status from provider_applications a join profiles p on p.id = a.user_id where p.full_name = 'زائر قديم'")).rows).toEqual([{ status: 'submitted' }]);
  expect((await db.query<{ n: number }>('select count(*)::int n from slots')).rows[0].n).toBeGreaterThan(50); await db.close();
});
