import { useSyncExternalStore } from 'react';
/** The project plan is not in this code. The site carries it sealed (AES-GCM, key stretched from the code), and it is opened here, in the visitor's browser.
 *  A four-digit code keeps passers-by out; it does not stop someone determined, so nothing truly secret belongs in the plan. */
export type Phase = { name: string; short: string; weeks: number; goal: string; deliver: string[]; people: [string, number][]; tech: string[]; legal: string[]; budget: [string, string][]; kpis: [string, string][]; gate: string[]; risks: [string, string][]; first: string[] };
export type Plan = {
  title: string; lead: string; updated: string; start: string; thesis: string; gaps: string; scale: string; method: string;
  insights: { n: string; title: string; text: string; do: string; src: number[] }[]; flow: Record<'money' | 'trust' | 'info', [string, string, string]>;
  phases: Phase[]; critical: string[]; economics: { price: number; take: number; fee: number; trips: number; fixed: number; note: string };
  platforms: { name: string; lo: number; hi: number; tag: string; payout: string; cancel: string; lesson: string; src: number[]; us?: boolean }[];
  needs: { need: string; answer: string; state: 'done' | 'part' | 'todo' }[]; market: [string, string, number][];
  risks: { name: string; p: number; i: number; do: string; who: string }[]; raci: { roles: string[]; rows: string[][] }; stakeholders: [string, string, number, number][];
  rules: { name: string; who: string; need: string; src: number[] }[]; questions: string[]; open: string[]; sources: { n: number; title: string; url: string; date: string }[];
};
let plan: Plan | undefined; const listeners = new Set<() => void>();
export const usePlan = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => plan);
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export async function openPlan(code: string): Promise<'ok' | 'wrong' | 'offline'> {
  let box: { salt: string; iv: string; turns: number; data: string };
  try { const r = await fetch('plan.sealed.json', { cache: 'no-cache' }); if (!r.ok) return 'offline'; box = await r.json(); } catch { return 'offline'; }
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(box.salt), iterations: box.turns }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  try { plan = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(box.iv) }, key, bytes(box.data)))); } catch { return 'wrong'; }
  listeners.forEach((f) => f()); return 'ok';
}
export function closePlan() { plan = undefined; listeners.forEach((f) => f()); }
