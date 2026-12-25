import { ExperienceCard, Skeleton, useExperiences, type Exp } from '../components/cards';
import { ExpPhoto } from '../components/photo';
import { plan } from '../day';
import { useRead } from '../db';
import { day, money, time, weekday } from '../i18n';
import { Link, useApp } from '../router';
import { useLines } from './day';
/** "Choose a photographer" lands here, never on a general search: on the visitor's own plan first, then the service by itself, then the trips that can carry it. */
export function Add({ kind }: { kind: 'photographer' | 'gift' }) {
  const { t, locale: l } = useApp(), a = t.add, lines = useLines();
  const alone = useExperiences({ category: kind }), offers = useRead<Exp & { extra_halalas: number }>('extra_offers', { p_lang: l, p_kind: kind });
  const fit = lines?.filter((x) => x.ok && x.extras.some((e) => e.kind === kind)) ?? [];
  return (
    <div className="mx-auto max-w-6xl px-3 py-7 sm:py-12">
      <h1 className="px-2 text-5xl sm:text-6xl">{a[kind].title}</h1><p className="mt-3 max-w-2xl px-2 text-lg">{a[kind].text}</p>
      {!!plan.get().items.length && <section className="panel mt-6 p-5 sm:p-7"><h2 className="text-2xl">{a.plan}</h2>
        {fit.length ? <ul className="mt-2 divide-y divide-stone/12">{fit.map((x) => { const e = x.extras.find((k) => k.kind === kind)!; return <li key={x.item.key} className="flex flex-wrap items-center gap-4 py-3"><span className="size-16 shrink-0 overflow-hidden rounded-2xl"><ExpPhoto scene={x.scene} plain className="h-full" sizes="8rem" /></span><span className="min-w-40 flex-1"><span className="block font-medium">{x.title}</span><span className="text-sm text-stone/80">{weekday(x.starts_at, l)} <bdi>{time(x.starts_at, l)}</bdi></span></span><bdi className="font-semibold">{money(e.price_halalas, l)}</bdi><button aria-pressed={e.on} className={`btn ${e.on ? 'btn-line' : 'btn-lime'}`} onClick={() => plan.set(x.item.key, { kinds: e.on ? x.item.kinds.filter((k) => k !== kind) : [...x.item.kinds, kind] })}>{e.on ? a.off : a.put}<span className="sr-only"> {x.title}</span></button></li>; })}</ul> : <p className="mt-2">{a.planNone}</p>}
        <Link to="day" className="link mt-2 inline-grid min-h-11 content-center">{t.day.openPlan}</Link></section>}
      <section className="mt-9"><h2 className="mb-4 px-2 text-2xl sm:text-3xl">{a.alone}</h2>{alone ? <div className="grid-cards">{alone.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <Skeleton n={2} />}</section>
      <section className="mt-10"><h2 className="mb-4 px-2 text-2xl sm:text-3xl">{a.trips}</h2>{offers ? <ul className="grid gap-3 md:grid-cols-2">{offers.map((e) => <li key={e.id}><Link to={`experiences/${e.slug}`} params={{ add: kind }} className="panel group grid grid-cols-[7rem_1fr] items-center gap-4 p-2.5 hover:bg-white"><ExpPhoto scene={e.scene} plain className="aspect-square rounded-[1.25rem]" sizes="10rem" /><span className="grid gap-0.5 pe-3"><span className="font-display text-lg leading-snug group-hover:underline group-hover:underline-offset-4">{e.title}</span><span className="text-sm text-stone/80">{e.place}{e.next_at && <>{l === 'ar' ? '، ' : ', '}{day(e.next_at, l)}</>}</span><span>{a.plus}: <strong>{money(e.extra_halalas, l)}</strong></span></span></Link></li>)}</ul> : <Skeleton n={4} tall={false} />}</section>
    </div>
  );
}
