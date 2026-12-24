import { useSyncExternalStore } from 'react';
/** The visitor's plan. It lives on this device, holds names of services and times only, and is priced and checked by the server each time it is shown. */
export type Item = { slug: string; at: string; units: number; kinds: string[]; request: Record<string, string>; hotel: string; key: string; why?: string };
export type Plan = { party: number; items: Item[] };
const KEY = 'tourguide-day', none: Plan = { party: 2, items: [] };
const load = (): Plan => { try { const p = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return p && Array.isArray(p.items) ? { party: Number(p.party) || 2, items: p.items.filter((i: Item) => typeof i?.slug === 'string' && !Number.isNaN(Date.parse(i.at))).map((i: Partial<Item>) => ({ units: 1, kinds: [], request: {}, hotel: '', key: crypto.randomUUID(), ...i }) as Item) } : none; } catch { return none; } };
let now = load();
const all = new Set<() => void>();
const tell = () => all.forEach((f) => f());
addEventListener('storage', (e) => { if (e.key === KEY) { now = load(); tell(); } });
const keep = (p: Plan) => { now = p; try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* this visit only */ } tell(); };
export const usePlan = () => useSyncExternalStore((f) => { all.add(f); return () => { all.delete(f); }; }, () => now);
export const plan = {
  get: () => now,
  party: (party: number) => keep({ party, items: now.items.map((i) => ({ ...i, key: crypto.randomUUID(), why: undefined })) }),
  /** The same service at the same time is one line, whatever is added to it. */
  add(i: Partial<Item> & { slug: string; at: string }) {
    const old = now.items.find((x) => x.slug === i.slug && x.at === i.at);
    if (old) return plan.set(old.key, { ...i, kinds: [...new Set([...old.kinds, ...(i.kinds ?? [])])] });
    keep({ ...now, items: [...now.items, { units: 1, kinds: [], request: {}, hotel: '', key: crypto.randomUUID(), ...i }].slice(-20) });
  },
  /** A changed line is a new request, so it gets a new key. */
  set: (key: string, v: Partial<Item>) => keep({ ...now, items: now.items.map((i) => (i.key === key ? { ...i, why: undefined, ...v, key: crypto.randomUUID() } : i)) }),
  note: (key: string, why: string) => keep({ ...now, items: now.items.map((i) => (i.key === key ? { ...i, why } : i)) }),
  drop: (key: string) => keep({ ...now, items: now.items.filter((i) => i.key !== key) }),
  clear: () => keep({ ...now, items: [] }),
};
