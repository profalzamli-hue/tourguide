import ar from './ar';
import en from './en';

export type Locale = 'ar' | 'en';
export type Dict = typeof ar;
export const dict = (l: Locale): Dict => (l === 'ar' ? ar : en);

// Gregorian dates and Latin digits in both languages, so a licence date reads the same everywhere.
const tag = (l: Locale) => (l === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB');
const fmt = (l: Locale, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag(l), { timeZone: 'Asia/Riyadh', ...o });
const date = (v: string | Date) => (typeof v === 'string' ? new Date(`${v}T12:00:00Z`) : v);
export const day = (v: string | Date, l: Locale) => fmt(l, { day: 'numeric', month: 'long', year: 'numeric' }).format(date(v));
export const weekday = (v: string | Date, l: Locale) => fmt(l, { weekday: 'long', day: 'numeric', month: 'long' }).format(date(v));
export const time = (v: Date, l: Locale) => fmt(l, { hour: 'numeric', minute: '2-digit', hour12: true }).format(v);
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date());
export const num = (n: number) => new Intl.NumberFormat('en-US').format(n);
export const money = (halalas: number, l: Locale) => {
  const v = new Intl.NumberFormat('en-US', { minimumFractionDigits: halalas % 100 ? 2 : 0 }).format(halalas / 100);
  return l === 'ar' ? `${v} ر.س` : `SAR ${v}`;
};
export const list = (items: string[], l: Locale) => new Intl.ListFormat(l).format(items);
export function duration(min: number, l: Locale): string {
  const h = min / 60;
  if (min > 60 && min % 30) { const m = min % 60, w = Math.floor(h); return l === 'ar' ? `${duration(w * 60, l)} و${m} دقيقة` : `${duration(w * 60, l)} ${m} minutes`; }
  if (min < 60) return l === 'ar' ? `${min} دقيقة` : `${min} minutes`;
  if (l === 'en') return `${h} ${h === 1 ? 'hour' : 'hours'}`;
  if (h === 1) return 'ساعة'; if (h === 1.5) return 'ساعة ونصف'; if (h === 2) return 'ساعتان'; if (h === 2.5) return 'ساعتان ونصف';
  return h % 1 ? `${Math.floor(h)} ساعات ونصف` : `${h} ساعات`;
}
export function people(n: number, l: Locale) {
  if (l === 'en') return `${n} ${n === 1 ? 'person' : 'people'}`;
  if (n === 1) return 'شخص واحد'; if (n === 2) return 'شخصان';
  return n <= 10 ? `${n} أشخاص` : `${n} شخصًا`;
}
