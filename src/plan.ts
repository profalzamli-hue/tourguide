import { useSyncExternalStore } from 'react';
import { run, shared } from './db';
/** The project study is not in this code. The site carries it sealed (AES-GCM) with a long random key. The server gives that key only for the right code, and counts the tries.
 *  In the development build there is no server, so there the code itself opens a test file. */
/** `src` marks inside a text are written [n]. `src`, `est` and `check` tag a number: from a source, our estimate, needs checking. */
export type Tag = 'src' | 'est' | 'check';
export type Input = { k: string; g: string; label: string; unit: string; min: number; max: number; step: number; tag: Tag; why: string; v: [number, number, number] };
export type Plan = {
  v: 2; updated: string; start: string; title: string; answer: string; lead: string; ask: string[]; options: { name: string; why: string; pick?: boolean }[];
  reasons: { n: string; title: string; text: string }[]; must: { what: string; how: string; by: string }[]; reviews: { date: string; title: string; look: string }[]; risk: { title: string; text: string; do: string };
  customer: { who: [string, string][]; later: string; steps: { step: string; today: string; snag: string }[]; steps_note: string; route: { name: string; why: string; stops: { t: string; what: string; by: string }[]; suppliers: string }; rivals: { name: string; who: string; best: string; gap: string; us: string }[]; rivals_note: string; diff: string };
  demand: { lead: string; season: { q: string; hotel: number | null; flat: number | null; rate: number | null; src: string }[]; season_note: string; cap: { guides: number; days: number; weeks: number; seats: number; party: number; target: number }; cap_note: string; chain: { hotels: number; rooms: number; occ: number; stay: number; days: number }; chain_note: string; log: { n: string; what: string; date: string; scope: string; tag: Tag; src: string }[]; missing: string[] };
  model: { lead: string; scenarios: { id: string; name: string; story: string }[]; inputs: Input[]; levers: { name: string; patch: Record<string, number> }[]; reading: string; levers_note: string; platforms: { name: string; lo: number; hi: number; tag: string; us?: boolean }[]; fixed: [string, number][]; fixed_note: string; notes: string[] };
  path: { lead: string; asof: string; stages: { name: string; now: string; sim: string; need: string; who: string }[]; stages_note: string; cases: { when: string; pays: string; do: string; basis: string }[]; licences: { name: string; need: string; by: string; ask: string; tag: Tag }[]; questions: string[] };
  test: { lead: string; ramadan: { from: string; to: string }; ramadan_note: string; phases: { days: number; name: string; goal: string; steps: [string, string, string][]; gate: string }[]; measures: { name: string; how: string; go: string; fix: string; stop: string; why: string }[]; measures_note: string; rule: [string, string][]; budget: [string, number][]; budget_note: string; risks: { name: string; sign: string; do: string; who: string }[]; after: [string, string][] };
  open: string[]; method: string; sources: { n: number; title: string; url: string; date: string; note: string }[];
};
let plan: Plan | undefined; const listeners = new Set<() => void>();
export const usePlan = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => plan);
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export async function openPlan(code: string): Promise<'ok' | 'wrong' | 'offline' | 'wait'> {
  let box: { salt: string; iv: string; turns: number; data: string };
  try { const r = await fetch('plan.sealed.json', { cache: 'no-cache' }); if (!r.ok) return 'offline'; box = await r.json(); } catch { return 'offline'; }
  let secret = code;
  if (shared) { try { secret = await run<string>('study_key', { p_code: code }); } catch { return 'offline'; } if (secret === 'wrong' || secret === 'wait') return secret; }
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(box.salt), iterations: box.turns }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  try { plan = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(box.iv) }, key, bytes(box.data)))); } catch { return 'wrong'; }
  listeners.forEach((f) => f()); return 'ok';
}
export function closePlan() { plan = undefined; listeners.forEach((f) => f()); }
