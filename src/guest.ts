import { run, session, shared, theHome } from './db';
import type { Locale } from './i18n';
/** A guest's account is made from one code of 16 signs. The code stays on this phone and is shown to the guest; the server only ever sees what is derived from it, so whoever has the code can open the trips on another phone. */
const KEY = 'tg-guest-code', SIGNS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const guestCode = () => { try { return shared ? localStorage.getItem(KEY) : null; } catch { return null; } };
export const forgetGuest = () => { try { localStorage.removeItem(KEY); for (const k of Object.keys(localStorage)) if (k.startsWith('tg-trip-')) localStorage.removeItem(k); } catch { /* nothing kept */ } };
const keep = (code: string) => { try { localStorage.setItem(KEY, code); } catch { /* this visit only */ } };
const hash = async (text: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const plain = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
const parts = async (code: string) => ({ username: `guest-${(await hash(`tourguide name ${plain(code)}`)).slice(0, 20)}`, password: (await hash(`tourguide key ${plain(code)}`)).slice(0, 48) });
export async function asGuest(name: string, lang: Locale) {
  if (session.get()) return;
  if (!shared) { session.set(await run<string>('demo_signup', { name, lang })); return; }
  // Signs are drawn without a lean towards the first ones of the list.
  let code = ''; while (code.length < 16) { const [n] = crypto.getRandomValues(new Uint8Array(1)); if (n < 240) code += SIGNS[n % 30]; }
  code = code.match(/.{4}/g)!.join('-');
  await (await theHome()).signUp!({ ...await parts(code), name, lang }); keep(code);
}
export async function backAsGuest(code: string) { if (plain(code).length !== 16) throw new Error('guest_code'); await (await theHome()).signIn!(...Object.values(await parts(code)) as [string, string]); keep(plain(code).match(/.{4}/g)!.join('-')); }

/** How far visitors get, as bare numbers: a step, a language and a day. No name, no device, once per visit. */
const told = new Set<string>();
export function tell(step: 'open' | 'date' | 'checkout', lang: Locale) {
  try { if (told.has(step) || sessionStorage.getItem(`tg-step-${step}`)) return; sessionStorage.setItem(`tg-step-${step}`, '1'); } catch { /* counted once per page then */ }
  told.add(step); run('count_step', { step, lang }).catch(() => { /* a missed count is no loss */ });
}
