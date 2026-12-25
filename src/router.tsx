import { createContext, useContext, useSyncExternalStore, type AnchorHTMLAttributes } from 'react';
import { dict, type Locale } from './i18n';

export type Route = { locale: Locale; parts: string[]; params: URLSearchParams; path: string };
const saved = () => { try { return localStorage.getItem('tourguide-lang'); } catch { return null; } };
const subscribe = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  const [path, qs] = hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  const locale: Locale = parts[0] === 'en' || parts[0] === 'ar' ? (parts.shift() as Locale) : saved() === 'en' ? 'en' : 'ar';
  return { locale, parts, params: new URLSearchParams(qs), path: parts.join('/') };
}
export function rememberLocale(l: Locale) { try { localStorage.setItem('tourguide-lang', l); } catch { /* optional */ } }
export const href = (l: Locale, path = '', params?: Record<string, string | undefined> | URLSearchParams) => {
  const q = params instanceof URLSearchParams ? params : new URLSearchParams(Object.entries(params ?? {}).filter((e): e is [string, string] => !!e[1]));
  return `#/${l}${path ? `/${path}` : ''}${q.size ? `?${q}` : ''}`;
};
/** A page opened anew starts at the top. Going back returns to where the visitor was: an address that was already seen carries a mark in the browser's history. */
const places = new Map<string, number>(), mark = () => { try { history.replaceState({ seen: true }, ''); } catch { /* starts at the top then */ } }; let here = location.hash;
addEventListener('scroll', () => { if (location.hash === here) places.set(here, scrollY); }, { passive: true });
history.scrollRestoration = 'manual';
export function arrive() {
  here = location.hash; const y = history.state?.seen ? places.get(here) ?? 0 : 0; mark(); scrollTo(0, y); let n = 0;
  const again = () => { if (location.hash !== here || Math.abs(scrollY - y) < 4 || n++ > 25) return; scrollTo(0, y); setTimeout(again, 80); }; if (y) again();
}
export const go = (to: string, replace = false) => { if (replace) { location.replace(to); here = location.hash; mark(); } else location.hash = to; };

export const RouteCtx = createContext<Route>(null!);
export function useApp() { const route = useContext(RouteCtx); return { ...route, t: dict(route.locale) }; }
export function Link({ to, params, ...rest }: { to: string; params?: Record<string, string | undefined> } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const { locale } = useContext(RouteCtx);
  return <a href={href(locale, to, params)} {...rest} />;
}
