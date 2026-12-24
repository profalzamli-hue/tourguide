import { num } from '../i18n';
import { useApp } from '../router';
const icon = { hiking: 'M13 4.500a1.500 1.500 0 1 0 0-.010M9 21l2.500-6 -2-3 1-5 3 1 2 3 2.500 1M11.500 15l2.500 2 1 4M18 9v12', cycling: 'M6 19a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM18 19a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM6 15.500l3.500-7h5l3.500 7M9.500 8.500l3 7h-6.500M13 5.500h2.500l1 3' };
type Trail = { category: string; distance_m: number | null; climb_m: number | null; effort: number };
export const isTrail = (e: { category: string; distance_m?: number | null }) => (e.category === 'hiking' || e.category === 'cycling') && !!e.distance_m;
/** Distance, climb and level on one line, from start to end. */
export function TrailBar({ e, dark }: { e: Trail; dark?: boolean }) {
  const { t } = useApp(), x = t.exp;
  const dot = <span className={`size-3 shrink-0 rounded-full border-2 ${dark ? 'border-lime' : 'border-forest'}`} />;
  return (
    <span className="grid gap-1.5">
      <span aria-hidden className="flex items-center">{dot}<span className={`h-0.5 flex-1 ${dark ? 'bg-lime' : 'bg-forest'}`} /><span className="grid size-9 place-items-center rounded-full bg-lime text-stone"><svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round"><path d={icon[e.category as 'hiking']} /></svg></span><span className={`h-0.5 flex-1 ${dark ? 'bg-lime' : 'bg-forest'}`} />{dot}</span>
      <span className="flex justify-between gap-3 text-sm"><span>{x.distance}: <bdi className="font-semibold">{num(e.distance_m! / 1000)} {x.km}</bdi></span><span>{x.climb}: <bdi className="font-semibold">{num(e.climb_m ?? 0)} {t.home.unit}</bdi></span><span className="font-semibold">{x.efforts[e.effort]}</span></span>
    </span>
  );
}
