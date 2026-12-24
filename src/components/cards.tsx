import { useApp, Link } from '../router';
import { useQuery } from '../db';
import { day, duration, list, money } from '../i18n';
import { Scene } from './scene';

export type Exp = { id: string; slug: string; scene: string; title: string; summary: string; category: string; place: string; provider: string; duration_min: number; price_halalas: number; price_unit: 'person' | 'group'; max_group: number; next_at: Date | null };
export type Args = { text?: string; dest?: string; category?: string; lang?: string; date?: string; party?: string; sort?: string };
export function useExperiences(a: Args, limit = 60) {
  const { locale: l } = useApp();
  return useQuery<Exp>(`select e.id, e.slug, e.scene, e.title_${l} title, e.summary_${l} summary, e.category, d.name_${l} place, p.name_${l} provider,
      e.duration_min, e.price_halalas, e.price_unit, e.max_group, s.next_at
    from search_experiences($1, $2, $3, $4, $5, $6, $7) with ordinality s(id, next_at, seats, n)
    join experiences e on e.id = s.id join destinations d on d.slug = e.destination join providers p on p.id = e.provider_id order by s.n limit ${limit}`,
  [a.text || null, a.dest || null, a.category || null, a.lang || null, a.date || null, a.party ? Number(a.party) : null, a.sort || 'soon']);
}
export type Prov = { id: string; slug: string; kind: 'guide' | 'company'; name: string; bio: string; languages: string[]; specialties: string[]; place: string; offers: number; from_halalas: number | null; is_demo: boolean };
export function useProviders(kind: 'guide' | 'company', a: Args = {}) {
  const { locale: l } = useApp();
  return useQuery<Prov>(`select p.id, p.slug, p.kind, p.name_${l} name, p.bio_${l} bio, p.languages, p.specialties, d.name_${l} place, s.offers, s.from_halalas, p.is_demo
    from search_providers($1, $2, $3, $4) with ordinality s(id, offers, from_halalas, n) join providers p on p.id = s.id join destinations d on d.slug = p.base_destination order by s.n`,
  [kind, a.text || null, a.dest || null, a.lang || null]);
}

export function ExperienceCard({ e, onDark }: { e: Exp; onDark?: boolean }) {
  const { t, locale: l } = useApp();
  return (
    <Link to={`experiences/${e.slug}`} className={`card group ${onDark ? 'card-dark' : ''}`}>
      <Scene kind={e.scene} className="aspect-[400/230]" />
      <span className="grid gap-1 pt-3">
        <span className="font-display text-xl leading-snug font-semibold group-hover:underline group-hover:underline-offset-4">{e.title}</span>
        <span className="opacity-80">{[e.place, duration(e.duration_min, l), t.categories[e.category]].join(l === 'ar' ? '، ' : ', ')}</span>
        <span><strong className="text-lg">{money(e.price_halalas, l)}</strong> {t.exp[e.price_unit]}</span>
        <span className="text-sm opacity-80">{e.next_at ? `${t.exp.next}: ${day(e.next_at, l)}` : t.exp.noDates}</span>
      </span>
    </Link>
  );
}
/** A guide is a person, not a place: neutral initial instead of a photograph we do not have. */
export function ProviderCard({ p }: { p: Prov }) {
  const { t, locale: l } = useApp();
  return (
    <Link to={`${p.kind === 'guide' ? 'guides' : 'companies'}/${p.slug}`} className="group grid grid-cols-[4rem_1fr] gap-4 border-t border-sand py-5">
      <Avatar name={p.name} kind={p.kind} />
      <span className="grid gap-0.5">
        <span className="flex flex-wrap items-center gap-x-3"><span className="font-display text-xl font-semibold text-forest group-hover:underline group-hover:underline-offset-4"><bdi>{p.name}</bdi></span>{p.is_demo && <Demo />}</span>
        <span className="text-stone/80">{p.place}{p.specialties.length > 0 && <>{l === 'ar' ? '، ' : ', '}{list(p.specialties.map((s) => t.categories[s]), l)}</>}</span>
        <span className="text-stone/80">{list(p.languages.map((x) => t.languages[x]), l)}</span>
        {p.from_halalas != null && <span>{t.provider.from} <strong>{money(p.from_halalas, l)}</strong></span>}
      </span>
    </Link>
  );
}
export const Demo = () => <span className="rounded-sm bg-sand px-1.5 text-sm text-stone">{useApp().t.demoTag}</span>;
export const Avatar = ({ name, kind, big }: { name: string; kind: string; big?: boolean }) => (
  <span aria-hidden className={`grid shrink-0 place-items-center bg-forest font-display font-semibold text-sand ${kind === 'guide' ? 'rounded-full' : 'rounded-sm'} ${big ? 'size-24 text-5xl' : 'size-16 text-3xl'}`}>{name.replace(/^(شركة |Al )/, '').replace(/^ال/, '').charAt(0)}</span>
);
export const Skeleton = ({ n = 3, tall = true }: { n?: number; tall?: boolean }) => {
  const { t } = useApp();
  return <div className={tall ? 'grid-cards' : 'grid gap-4'} role="status" aria-label={t.loading}>{Array.from({ length: n }, (_, i) => <div key={i} className={`skeleton ${tall ? 'h-72' : 'h-24'}`} />)}</div>;
};
