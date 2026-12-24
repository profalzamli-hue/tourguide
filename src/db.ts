import { PGliteWorker } from '@electric-sql/pglite/worker';
import { useEffect, useState, useSyncExternalStore } from 'react';

const NAME = 'tourguide-1';
type Row = Record<string, any>;
let opening: Promise<PGliteWorker> | undefined;
/** PostgreSQL in a worker. Tabs share one copy, so two open tabs cannot damage the stored data. */
const open = () => (opening ??= PGliteWorker.create(new Worker(new URL('./db.worker.ts', import.meta.url), { type: 'module', name: 'db' }), { dataDir: `idb://${NAME}` }).then((db) => {
  // When the tab that held the database closes, another takes over; reload whatever was waiting on the old one.
  db.onLeaderChange(() => bump());
  return db;
}));

/** The only door to the data: every statement runs as the visitor or the signed-in user, under row-level security. */
export async function query<T = Row>(sql: string, params: unknown[] = [], as: string | null = session.get()): Promise<T[]> {
  const db = await open();
  return await db.transaction(async (tx) => {
    await tx.exec(`set local role ${as ? 'authenticated' : 'anon'}`);
    await tx.query("select set_config('request.jwt.claims', $1, true)", [as ? JSON.stringify({ sub: as }) : '']);
    return (await tx.query<T>(sql, params as any[])).rows;
  }) as T[];
}

const listeners = new Set<() => void>();
let revision = 0;
const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('tourguide') : undefined;
const bump = () => { revision++; listeners.forEach((f) => f()); };
if (channel) channel.onmessage = bump;
/** Call after a change, so every open list and tab reloads. */
export const changed = () => { bump(); channel?.postMessage(1); };
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

let memory: string | null = null;
export const session = {
  get(): string | null { try { return localStorage.getItem('tourguide-user'); } catch { return memory; } },
  set(id: string | null) { memory = id; try { if (id) localStorage.setItem('tourguide-user', id); else localStorage.removeItem('tourguide-user'); } catch { /* memory only */ } changed(); },
};

/** undefined while loading; keeps the last rows on screen while refreshing. */
export function useQuery<T = Row>(sql: string | null, params: unknown[] = []): T[] | undefined {
  const rev = useSyncExternalStore(subscribe, () => revision);
  const key = JSON.stringify([sql, params]);
  const [state, setState] = useState<{ key: string; rows: T[] }>();
  const [error, setError] = useState<unknown>();
  useEffect(() => {
    if (!sql) return;
    let live = true;
    query<T>(sql, params).then((rows) => live && setState({ key, rows }), (e) => live && setError(e));
    return () => { live = false; };
  }, [key, rev]);
  if (error) throw error;
  return state && state.key === key ? state.rows : undefined;
}

export type Me = { id: string; full_name: string; locale: 'ar' | 'en'; roles: string[] };
export function useMe(): Me | null | undefined {
  const uid = useSyncExternalStore(subscribe, session.get);
  const rows = useQuery<Me>(uid && 'select p.id, full_name, locale, array(select role::text from user_roles r where r.user_id = p.id) as roles from profiles p where p.id = $1', [uid]);
  return uid ? rows && (rows[0] ?? null) : null;
}

export async function erase() {
  session.set(null);
  await (await open()).close().catch(() => {});
  await new Promise<void>((done) => { const r = indexedDB.deleteDatabase(`/pglite/${NAME}`); r.onsuccess = r.onerror = r.onblocked = () => done(); });
  location.hash = ''; location.reload();
}
