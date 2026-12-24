import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import pg from 'pg';

export type Row = Record<string, any>;
export interface Db { as(uid: string | null, sql: string, params?: unknown[]): Promise<Row[]>; owner(sql: string, params?: unknown[]): Promise<Row[]>; close(): Promise<void> }
const files = [...readdirSync('db/migrations').sort().map((f) => `db/migrations/${f}`), 'db/api.sql'].map((f) => readFileSync(f, 'utf8'));
const claims = (uid: string | null) => (uid ? JSON.stringify({ sub: uid }) : '');

/** The engine that runs in the visitor's browser. */
export async function lite(): Promise<Db> {
  const db = await PGlite.create({ extensions: { btree_gist } });
  for (const f of files) await db.exec(f);
  return {
    as: (uid, sql, params) => db.transaction(async (t) => {
      await t.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
      await t.query("select set_config('request.jwt.claims', $1, true)", [claims(uid)]);
      return (await t.query<Row>(sql, params as any[])).rows;
    }),
    owner: async (sql, params) => (await db.query<Row>(sql, params as any[])).rows,
    close: () => db.close(),
  };
}

/** A PostgreSQL server, to prove the same rules hold there and under real concurrency. Set TEST_PG to an admin URL. */
export async function server(url: string): Promise<Db> {
  const root = new pg.Client({ connectionString: url });
  await root.connect();
  await root.query('drop database if exists tourguide_test with (force)');
  await root.query('create database tourguide_test');
  await root.end();
  const u = new URL(url); u.pathname = '/tourguide_test';
  const pool = new pg.Pool({ connectionString: u.href });
  for (const f of files) await pool.query(f);
  return {
    async as(uid, sql, params) {
      const c = await pool.connect();
      try {
        await c.query('begin');
        await c.query(`set local role ${uid ? 'authenticated' : 'anon'}`);
        await c.query("select set_config('request.jwt.claims', $1, true)", [claims(uid)]);
        const r = await c.query(sql, params); await c.query('commit'); return r.rows;
      } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
    },
    owner: async (sql, params) => (await pool.query(sql, params)).rows,
    close: () => pool.end(),
  };
}
