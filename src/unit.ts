import { num, type Dict, type Locale } from './i18n';
export const byDay = (unit: string) => unit === 'day' || unit === 'night';
/** "3 days" and "3 nights", with the Arabic forms for one, two, a few and many. */
export function units(n: number, unit: string, t: Dict, l: Locale) {
  const [one, two, few, many] = unit === 'night' ? t.svc.nightWord : t.svc.dayWord;
  return n === 1 ? one : n === 2 ? two : `${num(n)} ${l === 'ar' && n > 10 ? many : few}`;
}
export const doorOf = (c: string) => (['nature', 'hiking', 'cycling'].includes(c) ? 'outdoors' : ['heritage', 'museum', 'market', 'craft'].includes(c) ? 'culture' : c === 'food' ? 'table' : ['photo', 'photographer'].includes(c) ? 'camera' : ['car', 'transfer'].includes(c) ? 'transport' : c === 'stay' ? 'stays' : c === 'stories' ? 'evenings' : 'gifts');
export const kindOf = (c: string) => (c === 'stories' ? 'event' : ['car', 'transfer', 'stay', 'photographer', 'gift'].includes(c) ? 'service' : 'dated');
/** The next given weekday (5 is Friday), at least `after` days from today, as the server writes dates. */
export function nextDay(today: string, weekday: number, after = 1) { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + after); while (d.getUTCDay() !== weekday) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
export const riyadhDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(d);
export const hourOf = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', hourCycle: 'h23' }).format(d)) + d.getUTCMinutes() / 60;
export const perText = (e: { price_unit: string; category: string }, t: Dict) => (e.price_unit === 'group' && t.svc.per[e.category]) || t.svc.unit[e.price_unit];
