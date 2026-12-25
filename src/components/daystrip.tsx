import { useState } from 'react';
import { ExpPhoto, By, photoOf } from './photo';
import { plan } from '../day';
import { money, num, people, time, today, weekday } from '../i18n';
import { Link, useApp } from '../router';
import { byDay, hourOf, nextDay } from '../unit';
import { makersText, useDayOptions, type Option } from '../pages/day';
const first = ['juniper-walk', 'asiri-table', 'storyteller-evening'];
/** The promise, made to work: three stops of one day from three providers. Swapping one moves the times and the cost at once. */
export function DayStrip() {
  const { t, locale: l } = useApp(), d = t.day, date = nextDay(today(), 5, 3), party = 2, rows = useDayOptions(date, party);
  const [pick, setPick] = useState<(string | undefined)[]>([]), [done, setDone] = useState(false);
  const part = (o: Option) => { const h = hourOf(o.starts_at); return h < 11 ? 0 : h < 17 ? 1 : 2; };
  const shelves = [0, 1, 2].map((i) => rows?.filter((o) => !byDay(o.price_unit) && o.category !== 'gift' && o.category !== 'transfer' && part(o) === i) ?? []);
  const chosen = shelves.map((s, i) => s.find((o) => o.slug === (pick[i] ?? first[i])) ?? s[0]) as (Option | undefined)[];
  const turn = (i: number, by: number) => { const s = shelves[i], at = s.indexOf(chosen[i]!); setDone(false); setPick(Object.assign([...pick], { [i]: s[(at + by + s.length) % s.length].slug })); };
  const total = chosen.reduce((n, o) => n + (o?.total_halalas ?? 0), 0), makers = new Set(chosen.map((o) => o?.provider).filter(Boolean)).size;
  const clash = chosen.some((o, i) => o && chosen.some((x, k) => k > i && x && x.starts_at < o.ends_at! && x.ends_at! > o.starts_at));
  const place = (h: number) => `${Math.min(Math.max((h - 6) / 17, 0), 1) * 100}%`;
  return (
    <section className="panel-dark overflow-hidden px-4 py-9 sm:px-10 sm:py-14" aria-labelledby="oneday">
      <h2 id="oneday" className="max-w-4xl text-[2.1rem] font-light sm:text-6xl">{d.big}</h2><p className="mt-4 max-w-3xl text-lg sm:text-xl">{d.text}</p>
      <div className="mt-8 grid gap-3 lg:grid-cols-3 lg:gap-4">{d.parts.map((name, i) => { const o = chosen[i], s = shelves[i]; return (
        <article key={name} className="relative isolate grid min-h-80 overflow-hidden rounded-[1.5rem] lg:min-h-[27rem]" aria-label={name}>
          {o && <ExpPhoto key={o.slug} scene={o.scene} plain className="show-in absolute inset-0 -z-10 h-full" sizes="(min-width: 64rem) 28rem, 94vw" />}<div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-[#0b1007] via-[#0b1007]/45 to-[#0b1007]/15" />
          <p className="m-4 h-fit w-fit rounded-full bg-[#0b1007]/70 px-3.5 py-0.5 font-medium">{name}{o && <>{l === 'ar' ? '، ' : ', '}<bdi>{time(o.starts_at, l)}</bdi></>}</p>
          <div className="grid gap-1 self-end p-4 sm:p-5" aria-live="polite">{!rows ? <p role="status">{t.loading}</p> : !o ? <p>{d.nothing}</p> : <><h3 className="text-2xl"><Link to={`experiences/${o.slug}`} className="hover:underline hover:underline-offset-4">{o.title}</Link></h3><p className="text-ivory/90">{o.place}{l === 'ar' ? '، ' : ', '}<bdi>{o.provider}</bdi></p>
            <div className="mt-2 flex items-center justify-between gap-3"><strong className="text-lg">{money(o.total_halalas, l)}</strong>{s.length > 1 && <span className="flex items-center gap-1.5" role="group" aria-label={`${d.swap}: ${name}`}><button className="round size-11!" aria-label={`${d.swapPrev}: ${name}`} onClick={() => turn(i, -1)}><Chev className="ltr:rotate-180" /></button><span className="text-sm"><bdi>{num(s.indexOf(o) + 1)}</bdi> {d.of} <bdi>{num(s.length)}</bdi></span><button className="round size-11!" aria-label={`${d.swapNext}: ${name}`} onClick={() => turn(i, 1)}><Chev className="rtl:rotate-180" /></button></span>}</div></>}</div>
          {o && photoOf(o.scene) && <By name={photoOf(o.scene)!} className="start-4 top-14" />}
        </article>); })}</div>
      <div aria-hidden className="relative mt-6 h-11"><span className="absolute inset-x-0 top-3 h-px bg-ivory/30" />{chosen.map((o, i) => o && <span key={i} className="dayspan" data-clash={clash || undefined} style={{ insetInlineStart: place(hourOf(o.starts_at)), width: `max(1rem, calc(${place(hourOf(o.ends_at!))} - ${place(hourOf(o.starts_at))}))` }} />)}{[6, 12, 18, 23].map((h) => <span key={h} className="absolute top-6 -translate-x-1/2 text-xs text-ivory/80 rtl:translate-x-1/2" style={{ insetInlineStart: `clamp(1rem, ${place(h)}, calc(100% - 1rem))` }}>{h}:00</span>)}</div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-5"><div aria-live="polite"><p>{d.on} {weekday(date, l)}{l === 'ar' ? '، ' : ', '}{people(party, l)}{l === 'ar' ? '، ' : ', '}{makersText(makers, d)}</p><p className="font-display text-4xl font-light"><span className="me-3 text-lg">{d.forParty}</span><bdi data-day-total>{money(total, l)}</bdi></p>{clash && <p className="note note-warm mt-2 text-stone">{d.status.clash}</p>}</div>
        <div className="flex flex-wrap items-center gap-3">{done ? <Link to="day" params={{ date }} className="btn btn-lime">{d.openPlan}</Link> : <button className="btn btn-lime" disabled={!rows || clash || !chosen.some(Boolean)} onClick={() => { if (!plan.get().items.length) plan.party(party); chosen.forEach((o) => o && plan.add({ slug: o.slug, at: o.starts_at.toISOString() })); setDone(true); }}>{d.addAll}</button>}<Link to="day" params={{ date }} className="btn border border-ivory/60 bg-transparent! hover:bg-white/15!">{d.design}</Link>{done && <span role="status">{d.added}</span>}</div></div>
      <p className="mt-4 text-sm text-ivory/85">{d.lead} {d.road}</p>
    </section>
  );
}
const Chev = ({ className }: { className: string }) => <svg viewBox="0 0 24 24" className={`size-5 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>;
