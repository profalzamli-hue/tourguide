import { useSyncExternalStore } from 'react';
import { run } from './db';
import type { Locale } from './i18n';
/** What a visit tells us, worked out in this browser and forgotten with the visit. The server only hears one word at a time ("torn", "stuck at the date")
 *  and adds one to that day's number: no person, no device, no path, no finger movement, nothing typed.
 *  A signal is never called a feeling: it is something that happened, and it may have other reasons. */
export type Kind = 'stuck' | 'torn' | 'doubt' | 'assure';
type Visit = { seen: string[]; cats: string[]; back: number; searches: number; none: number; price: number; down: boolean; sorted: boolean; secs: string[]; after: string[]; checkouts: number; picked?: string; helped: boolean; sent: string[]; errors: Record<string, number>; shown: string[] };
const KEY = 'tg-visit', OFF = 'tg-nocount', fresh = (): Visit => ({ seen: [], cats: [], back: 0, searches: 0, none: 0, price: 0, down: false, sorted: false, secs: [], after: [], checkouts: 0, helped: false, sent: [], errors: {}, shown: [] });
let v: Visit, lang: Locale = 'ar', offer: Kind | undefined; const ears = new Set<() => void>();
try { v = { ...fresh(), ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') }; } catch { v = fresh(); }
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* this page only */ } };
export const counting = () => { try { return !localStorage.getItem(OFF); } catch { return true; } };
export const setCounting = (on: boolean) => { try { if (on) localStorage.removeItem(OFF); else localStorage.setItem(OFF, '1'); } catch { /* nothing kept */ } };
const has = (code: string) => v.sent.some((s) => s === code || s.startsWith(`${code}:`));
function send(code: string, part = '') { const k = part ? `${code}:${part}` : code; if (v.sent.includes(k) || code !== 'help' && has(code)) return; v.sent.push(k); keep(); if (counting()) run('count_signal', { code, part, lang }).catch(() => { /* a missed count is no loss */ }); }
const suggest = (k: Kind) => { if (v.shown.includes(k)) return; v.shown.push(k); keep(); offer = k; ears.forEach((f) => f()); };
export const useOffer = () => useSyncExternalStore((f) => { ears.add(f); return () => { ears.delete(f); }; }, () => offer);
export const dismiss = () => { offer = undefined; ears.forEach((f) => f()); };
export const helped = (part: 'compare' | 'ask' | 'share' | 'reload' | 'nearest') => { v.helped = true; keep(); send('help', part); dismiss(); };
export const setLang = (l: Locale) => { lang = l; };
/** The experiences opened in this visit, newest last, for the comparison. */
export const opened = () => v.seen.slice(-4);

export function sawExperience(slug: string, cat: string) {
  if (v.seen.at(-1) === slug) return;
  if (v.seen.includes(slug)) v.back++; v.seen = [...v.seen.filter((s) => s !== slug), slug]; if (!v.cats.includes(cat)) v.cats.push(cat); v.searches = 0; keep();
  if (!v.picked && v.back >= 3 && v.seen.length >= 2 && v.seen.length <= 4) { send('torn'); suggest('torn'); }
  if (!v.picked && v.seen.length >= 4 && v.cats.length >= 2) send('explore');
}
export function sawSection(sec: string) {
  if (sec === 'price') { v.price++; priceLook(); }
  if (!v.secs.includes(sec)) v.secs.push(sec); keep();
  if (['licence', 'reviews', 'cancel', 'ask'].filter((s) => v.secs.includes(s)).length >= 3 && !has('booked')) { send('assure'); suggest('assure'); }
}
export function searched(results: number, byPrice: boolean) { v.searches++; if (!results) v.none++; if (byPrice) v.sorted = true; keep(); if (v.none >= 2 || v.searches >= 4) send('nofruit'); priceLook(); }
export function fewer() { v.down = true; keep(); priceLook(); }
const priceLook = () => { if ([v.price >= 2, v.sorted, v.down].filter(Boolean).length >= 2) send('price'); };
/** The visible sum of the visit when a date is chosen, from what came before it: 5, up for clarity and help, down for snags. Three bands, never a verdict on a person. */
export const WEIGHTS = { start: 5, clear: 1, help: 1, stuck: -2, nofruit: -1, torn: -1, price: -1 } as const;
export function pickedDate() {
  if (v.picked) return; const snag = ['stuck', 'nofruit', 'torn', 'doubt', 'price'].some(has);
  if (!snag && ['includes', 'facts', 'arrive', 'price'].filter((s) => v.secs.includes(s)).length >= 2) send('clear');
  const sum = WEIGHTS.start + (has('clear') ? WEIGHTS.clear : 0) + (v.helped ? WEIGHTS.help : 0) + (['stuck', 'nofruit', 'torn', 'price'] as const).reduce((n, k) => n + (has(k) ? WEIGHTS[k] : 0), 0);
  v.picked = sum <= 3 ? 'low' : sum <= 5 ? 'mid' : 'high'; keep(); send('band', v.picked);
}
export function atCheckout() { v.checkouts++; keep(); if (v.checkouts >= 2 && !has('booked')) { send('doubt'); suggest('doubt'); } const slow = setTimeout(() => { if (!has('booked')) { send('doubt'); suggest('doubt'); } }, 180_000); return () => clearTimeout(slow); }
export function bookedNow() { if (v.picked) send('booked', v.picked); dismiss(); }
export function afterBooking(sec: string) { if (!v.after.includes(sec)) v.after.push(sec); keep(); if (v.after.length >= 2) send('ready'); }
export function formError(code: string) { v.errors[code] = (v.errors[code] ?? 0) + 1; keep(); if (v.errors[code] === 2) { send('stuck', code === 'offline' ? 'network' : 'form'); } }
export const felt = (q: 'ease' | 'end', n: number) => send(q, String(n));

/** Three taps on the same thing in two seconds, and nothing on the page answered. */
export function watchTaps() {
  let last: Element | null = null, n = 0, t0 = 0, moved = false; const eye = new MutationObserver(() => { moved = true; });
  const tap = (e: MouseEvent) => {
    const el = (e.target as Element).closest('button, a, label, summary, .card, .slot') ?? e.target as Element; if (el.closest('.step, .round, input, select, textarea, video, dialog')) return;
    if (el !== last || e.timeStamp - t0 > 2000) { last = el; n = 1; t0 = e.timeStamp; moved = false; eye.disconnect(); eye.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); return; }
    if (++n === 3) { setTimeout(() => { eye.disconnect(); if (!moved && scrollY === y) { send('stuck', el.closest('header, nav, .tab-bar') ? 'nav' : el.closest('[role=search], #refine') ? 'search' : el.closest('.card') ? 'card' : el.closest('.slot, fieldset') ? 'date' : el.closest('.ticket, form') ? 'pay' : 'other'); suggest('stuck'); } }, 350); const y = scrollY; }
  };
  addEventListener('click', tap); return () => { removeEventListener('click', tap); eye.disconnect(); };
}
