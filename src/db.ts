import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';

/** Two homes for the same rules: a PostgreSQL inside the visitor's browser, or the shared server.
 *  The published site lives on the shared server. Someone who wants to try being a guide, a company or the staff steps into a copy of their own:
 *  the same app on the browser's own database, where nothing they do reaches anyone else. So no code has to stand in the way. */
export const hosted = !!import.meta.env.VITE_SERVER_URL;
const TRY = 'tourguide-try';
export const trying = hosted && (() => { try { return localStorage.getItem(TRY) === '1'; } catch { return false; } })();
export const shared = hosted && !trying;
/** Both change the home, so the page starts again. */
export function tryAs(id: string, to: string) { localStorage.setItem(TRY, '1'); localStorage.setItem('tourguide-user', id); location.hash = to; location.reload(); }
export function stopTrying(to: string) { localStorage.removeItem(TRY); localStorage.removeItem('tourguide-user'); location.hash = to; location.reload(); }
export type Args = Record<string, unknown>;
export interface Home {
  /** Calls a database function by name, as the current person. Functions that return rows give an array. */
  call(name: string, args: Args): Promise<unknown>;
  leave(): Promise<void>;
  signIn?(username: string, password: string): Promise<void>;
  signUp?(v: { username: string; password: string; name: string; lang: string }): Promise<void>;
  enterDemo?(account: string, code: string): Promise<void>;
  close?(): Promise<void>;
  erase?(): Promise<void>;
}
export type Row = Record<string, any>;
const home: Promise<Home> = shared ? import('./server').then((m) => m.home) : import('./local').then((m) => m.home);
export const theHome = async () => await home;

const stamp = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?([+-]\d\d:\d\d|Z)$/;
const dates = (r: Row) => { for (const k in r) if (typeof r[k] === 'string' && stamp.test(r[k])) r[k] = new Date(r[k]); return r; };
export async function read<T = Row>(name: string, args: Args = {}): Promise<T[]> { return ((await (await home).call(name, args)) as Row[]).map(dates) as T[]; }
/** For functions that do something. Gives back their single value, if any. */
export async function run<T = unknown>(name: string, args: Args = {}): Promise<T> { return await (await home).call(name, args) as T; }

const listeners = new Set<() => void>();
let revision = 0;
const tag = shared ? 'tourguide-trial' : 'tourguide';
const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel(tag) : undefined;
export const bump = () => { revision++; listeners.forEach((f) => f()); };
if (channel) channel.onmessage = bump;
/** Call after a change, so every open list and tab reloads. */
export const changed = () => { bump(); channel?.postMessage(1); };
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
if (shared) {
  // Others change the same data, so look again now and then, and when the person comes back to the page.
  const look = () => { if (document.visibilityState === 'visible') bump(); };
  setInterval(look, 30_000);
  document.addEventListener('visibilitychange', look);
}

let memory: string | null = null;
/** Who is here. On the shared server this only mirrors the real session; the server never trusts it. */
export const session = {
  get(): string | null { try { return localStorage.getItem(`${tag}-user`); } catch { return memory; } },
  set(id: string | null) { if (id === session.get()) return; memory = id; try { if (id) localStorage.setItem(`${tag}-user`, id); else localStorage.removeItem(`${tag}-user`); } catch { /* memory only */ } changed(); },
};
export async function leave() { await (await home).leave(); session.set(null); }

let down = false;
const setDown = (x: boolean) => { if (x !== down) { down = x; listeners.forEach((f) => f()); } };
/** True while the shared server cannot be reached. */
export const useDown = () => useSyncExternalStore(subscribe, () => down);

/** undefined while loading; keeps the last rows on screen while refreshing. A null name waits; `ok` false means there is nothing to ask for. */
export function useRead<T = Row>(name: string | null, args: Args = {}, ok = true): T[] | undefined {
  const rev = useSyncExternalStore(subscribe, () => revision);
  const key = JSON.stringify([name, args, session.get()]);
  const [state, setState] = useState<{ key: string; rows: T[] }>();
  const [error, setError] = useState<unknown>();
  useEffect(() => {
    if (!name || !ok) return;
    let live = true, again: ReturnType<typeof setTimeout>;
    const ask = () => read<T>(name, args).then((rows) => { setDown(false); if (live) setState({ key, rows }); }, (e) => {
      if ((e as Error).message !== 'offline') { if (live) setError(e); return; }
      setDown(true); if (live) again = setTimeout(ask, 4000);
    });
    ask();
    return () => { live = false; clearTimeout(again); };
  }, [key, rev, ok]);
  if (error) throw error;
  const nothing = useMemo<T[]>(() => [], []);
  if (!ok) return nothing;
  return state && state.key === key ? state.rows : undefined;
}

export type Me = { id: string; full_name: string; locale: 'ar' | 'en'; roles: string[] };
export function useMe(): Me | null | undefined {
  const uid = useSyncExternalStore(subscribe, session.get);
  const rows = useRead<Me>(uid && 'me');
  return uid ? rows && (rows[0] ?? null) : null;
}

/** Sends a partner's request with their confirmation. A server that has not had migration 0020 yet does not know the last parameter, so it gets the request without it.
 *  Remove once the shared server is updated. */
export async function runOwn(fn: string, args: Record<string, unknown>, own: Record<string, boolean>) { try { await run(fn, { ...args, ...own }); } catch (e) { if (!/Could not find the function/.test(String((e as Error)?.message))) throw e; await run(fn, args); } }
