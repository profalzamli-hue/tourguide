import { useEffect, useState } from 'react';
import { useApp, Link } from '../router';
import { useRead } from '../db';
import { day, duration, list, money, num, people } from '../i18n';
import { Stars } from './trust';
import { ExpPhoto, photoOf, photos } from './photo';
import { byDay, kindOf, perText } from '../unit';
export { perText };
import { RunBy } from './roles';
import { isTrail, TrailBar } from './trail';

export type Exp = { id: string; slug: string; scene: string; title: string; summary: string; category: string; place: string; provider: string; provider_licence: string; duration_min: number; price_halalas: number; price_unit: 'person' | 'group' | 'day' | 'night'; max_group: number; next_at: Date | null; distance_m: number | null; climb_m: number | null; effort: number; languages?: string[]; fit?: string[]; reviews?: number; stars?: number | null };
export type Args = { text?: string; dest?: string; category?: string; lang?: string; date?: string; party?: string; sort?: string };
export function useExperiences(a: Args, limit = 60) {
  const { locale: l } = useApp();
  return useRead<Exp>('experience_cards', { p_lang: l, p_text: a.text || null, p_destination: a.dest || null, p_category: a.category || null, p_language: a.lang || null, p_date: a.date || null, p_party: a.party ? Number(a.party) : null, p_sort: a.sort || 'soon', p_limit: limit });
}
export type Prov = { id: string; slug: string; kind: 'guide' | 'company'; name: string; bio: string; languages: string[]; specialties: string[]; place: string; offers: number; from_halalas: number | null; is_demo: boolean };
export function useProviders(kind: 'guide' | 'company', a: Args = {}) {
  const { locale: l } = useApp();
  return useRead<Prov>('provider_cards', { p_lang: l, p_kind: kind, p_text: a.text || null, p_destination: a.dest || null, p_language: a.lang || null });
}

export function ExperienceCard({ e, onDark, params }: { e: Exp; onDark?: boolean; params?: Record<string, string | undefined> }) {
  const { t, locale: l } = useApp(), comma = l === 'ar' ? '، ' : ', ', kind = kindOf(e.category), party = Math.min(Number(params?.party) || 0, e.max_group), all = party > 1 && e.price_unit === 'person';
  return (
    <Link to={`experiences/${e.slug}`} params={params} className={`card group ${onDark ? 'card-dark' : ''}`}>
      <span className="relative block overflow-hidden rounded-xl max-sm:rounded-xl"><ExpPhoto scene={e.scene} plain className="aspect-[400/250] max-sm:aspect-auto max-sm:h-full max-sm:min-h-34" sizes="(min-width: 64rem) 20rem, (min-width: 40rem) 45vw, 38vw" />{kind !== 'dated' && <span className="absolute start-2 top-2 rounded-full bg-ivory/92 px-2.5 text-xs font-medium text-stone">{t.svc.kinds[kind]}</span>}{photoOf(e.scene) && !photos[photoOf(e.scene)!].place && <span className="absolute end-2 bottom-2 rounded-full bg-black/55 px-2 text-[.75rem] text-white max-sm:hidden">{t.svc.shows}</span>}</span>
      <span className="grid content-start gap-1 pt-3 max-sm:content-center max-sm:gap-0.5 max-sm:py-2 max-sm:ps-3.5">
        <span className="text-lg leading-snug font-semibold group-hover:underline group-hover:underline-offset-4">{e.title}</span>
        <span className="opacity-80 max-sm:text-sm">{[e.place, ...(byDay(e.price_unit) || e.category === 'gift' ? [] : [duration(e.duration_min, l)]), t.categories[e.category]].join(comma)}</span>
        <RunBy e={e} className="text-sm opacity-90" />
        {isTrail(e) && <><span className="my-2 max-sm:hidden"><TrailBar e={e} /></span><span className="text-sm sm:hidden">{num(e.distance_m! / 1000)} {t.exp.km}{comma}{t.exp.climb} {num(e.climb_m!)} {t.home.unit}{comma}{t.exp.efforts[e.effort]}</span></>}
        {!!e.reviews && <span className="flex items-center gap-1.5 text-sm"><Stars n={e.stars ?? 0} /><bdi>{e.stars}</bdi></span>}
        <span><strong className="text-lg">{money(all ? e.price_halalas * party : e.price_halalas, l)}</strong> {all ? `${t.ui.forAll} ${people(party, l)}` : perText(e, t)}</span>
        <span className={`dot mt-2 max-sm:mt-0.5 max-sm:text-sm ${e.next_at ? '' : 'dot-warm'}`}>{e.next_at ? `${t.exp.next}: ${day(e.next_at, l)}` : t.svc.soldOut}</span>
      </span>
    </Link>
  );
}
/** A guide is a person, not a place: neutral initial instead of a photograph we do not have. */
export function ProviderCard({ p }: { p: Prov }) {
  const { t, locale: l } = useApp();
  return (
    <Link to={`${p.kind === 'guide' ? 'guides' : 'companies'}/${p.slug}`} className="group grid grid-cols-[4rem_1fr] gap-4 border-t border-stone/12 py-5 first-of-type:border-0">
      <Avatar name={p.name} kind={p.kind} />
      <span className="grid gap-0.5">
        <span className="flex flex-wrap items-center gap-x-3"><span className="text-lg font-semibold group-hover:underline group-hover:underline-offset-4"><bdi>{p.name}</bdi></span>{p.is_demo && <Demo />}</span>
        <span className="text-stone/80">{p.place}{p.specialties.length > 0 && <>{l === 'ar' ? '، ' : ', '}{list(p.specialties.map((s) => t.categories[s]), l)}</>}</span>
        <span className="text-stone/80">{list(p.languages.map((x) => t.languages[x]), l)}</span>
        {p.from_halalas != null && <span>{t.provider.from} <strong>{money(p.from_halalas, l)}</strong></span>}
      </span>
    </Link>
  );
}
export const Demo = () => <span className="rounded-full bg-[#fdf0d2] px-2.5 text-sm text-stone">{useApp().t.demoTag}</span>;
export const Avatar = ({ name, kind, big }: { name: string; kind: string; big?: boolean }) => (
  <span aria-hidden className={`grid shrink-0 place-items-center bg-linear-to-br from-[#0b4b46] to-[#0a2927] font-display font-medium text-ivory ${'rounded-xl'} ${big ? 'size-24 text-5xl' : 'size-16 text-3xl'}`}>{name.replace(/^(شركة |Al )/, '').replace(/^ال/, '').charAt(0)}</span>
);
export const Skeleton = ({ n = 3, tall = true }: { n?: number; tall?: boolean }) => {
  const { t } = useApp(), [slow, setSlow] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSlow(true), 12_000); return () => clearTimeout(timer); }, []);
  if (slow) return <div role="alert" className="note note-warm flex flex-wrap items-center justify-between gap-4"><p className="text-lg">{t.slow}</p><button className="btn" onClick={() => location.reload()}>{t.again}</button></div>;
  return <div className={tall ? 'grid-cards' : 'grid gap-4'} role="status" aria-label={t.loading}>{Array.from({ length: n }, (_, i) => <div key={i} className={`skeleton ${tall ? 'h-38 sm:h-72' : 'h-24'}`} />)}</div>;
};
