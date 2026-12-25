import { useLines } from '../pages/day';
import { usePlan } from '../day';
import { money } from '../i18n';
import { Link, useApp } from '../router';
import { levelOf, productOf, shopText, useBag } from '../shop';
export type Part = 'stay' | 'ride' | 'joy';
export const doorOf: Record<Part, string> = { stay: 'stays', ride: 'transport', joy: 'outdoors' };
/** Is the plan a whole trip? A stay, a way around and something to do, all still bookable. */
export function useWhole() {
  const lines = useLines(), empty = !usePlan().items.length, ok = lines?.filter((x) => x.ok) ?? [];
  const has: Record<Part, boolean> = { stay: ok.some((x) => x.category === 'stay'), ride: ok.some((x) => x.category === 'car' || x.category === 'transfer'), joy: ok.some((x) => !['stay', 'car', 'transfer', 'gift'].includes(x.category)) };
  const missing = (Object.keys(has) as Part[]).filter((k) => !has[k]);
  return { ready: empty || !!lines, has, missing, whole: !missing.length, total: ok.reduce((n, x) => n + x.cost, 0) / 100 };
}
/** In the day plan: what the trip has earned, or what it still needs. */
export function TripGift() {
  const { locale: l } = useApp(), s = shopText(l), { ready, missing, whole, total } = useWhole(), chosen = productOf(useBag().gift), level = whole ? levelOf(total) : undefined;
  if (!ready) return null;
  const fits = chosen && level && chosen.price <= level.gift;
  return <section className="mt-5 grid grid-cols-[5rem_1fr] items-center gap-4 rounded-[1.35rem] bg-[#edf1c4] p-3" aria-label={s.day}>
    <img src={`shop/s/${fits ? chosen.id : 'box'}.webp`} alt="" width="480" height="480" loading="lazy" className="aspect-square rounded-2xl object-cover" />
    <div><p className="font-display text-lg">{fits ? `${s.gift}: ${chosen.name[l]}` : s.day}</p>
      <p>{!whole ? <>{s.dayMissing} {missing.map((k, i) => <span key={k}>{i > 0 && s.and}<Link to="search" params={{ category: doorOf[k] }} className="link">{s.parts[k]}</Link></span>)}</> : level ? <>{s.dayFull} <bdi>{money(level.gift * 100, l)}</bdi></> : s.dayLow}</p>
      <Link to="shop" className="link inline-grid min-h-11 content-center">{fits ? s.change : s.dayPick}</Link></div>
  </section>;
}
