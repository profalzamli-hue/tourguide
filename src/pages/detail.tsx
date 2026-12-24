import { useEffect, useRef, useState } from 'react';
import { NotFound } from '../app';
import { Avatar, Demo, ExperienceCard, Skeleton, type Exp } from '../components/cards';
import { ExtraIcon, type Extra } from '../components/extras';
import { Photo, PhotoCredit, photoOf } from '../components/photo';
import { Scene } from '../components/scene';
import { isTrail, TrailBar } from '../components/trail';
import { Facts } from '../components/ui';
import { changed, run, session, useRead } from '../db';
import { failure } from '../components/form';
import { Policy, type Tier } from './trips';
import { day, duration, list, money, num, people, time, weekday } from '../i18n';
import { go, href, Link, useApp } from '../router';

const Wait = () => <div className="mx-auto max-w-6xl px-3 py-12"><Skeleton n={1} /></div>;

export function Experience({ slug }: { slug: string }) {
  const { t, locale: l } = useApp();
  const x = t.exp;
  const rows = useRead('experience_page', { p_lang: l, p_slug: slug });
  if (!rows) return <Wait />;
  const e = rows[0];
  if (!e) return <NotFound />;
  return (
    <article>
      <div className="mx-auto grid max-w-6xl gap-3 px-3 py-4 sm:gap-4 sm:py-8 md:grid-cols-[1.5fr_1fr]">
        <div className="panel p-2.5 sm:p-3">
          <div className="relative">{photoOf(e.scene) ? <Photo name={photoOf(e.scene)} eager className="aspect-[400/215] rounded-[1.35rem]" /> : <><Scene kind={e.scene} label={`${x.illustration}: ${e.title}`} className="aspect-[400/215] rounded-[1.35rem]" /><p className="absolute end-3 bottom-3 rounded-full bg-ivory/90 px-3 text-sm">{x.illustration}</p></>}</div>
          <div className="px-3 pt-6 pb-6 sm:px-6">
          <p><Link to={`destinations/${e.place_slug}`} className="link">{e.place}</Link></p>
          <h1 className="mt-1 text-4xl sm:text-5xl">{e.title}</h1>
          <p className="mt-4 text-lg">{e.summary}</p>
          {isTrail(e as Exp) && <div className="note mt-7 px-6! py-5!"><TrailBar e={e as Exp} /></div>}
          <div className="mt-7"><Facts rows={[[x.duration, duration(e.duration_min, l)], [x.max, people(e.max_group, l)], [x.languages, list(e.languages.map((i: string) => t.languages[i]), l)], [x.effort, x.efforts[e.effort]]]} /></div>
          <div className="mt-9 grid gap-8 sm:grid-cols-2">
            {([[x.includes, e.includes], [x.excludes, e.excludes]] as [string, string[]][]).map(([h, items]) => <section key={h}><h2 className="mb-1 text-xl">{h}</h2><ul className="list-disc ps-5 marker:text-copper">{items.map((i) => <li key={i}>{i}</li>)}</ul></section>)}
          </div>
          {([[x.meeting, e.meeting], [x.safety, e.safety], [x.cancel, e.cancel]] as [string, string][]).map(([h, v]) => <section key={h} className="mt-7"><h2 className="mb-1 text-xl">{h}</h2><p>{v}</p></section>)}
          <section className="mt-9 border-t border-stone/12 pt-5">
            <h2 className="mb-3 text-xl">{x.by}</h2>
            <Link to={`${e.provider_kind === 'guide' ? 'guides' : 'companies'}/${e.provider_slug}`} className="flex items-center gap-4"><Avatar name={e.provider} kind={e.provider_kind} /><span className="grid"><span className="link text-lg"><bdi>{e.provider}</bdi></span>{e.provider_demo && <span className="text-sm text-stone/75">{t.provider.verifiedDemo}</span>}</span></Link>
            {e.lead && <p className="mt-4">{t.work.leads} <Link to={`guides/${e.lead_slug}`} className="link"><bdi>{e.lead}</bdi></Link></p>}
            <p className="mt-5 text-stone/75">{x.noReviews}</p>
          </section>
          {photoOf(e.scene) && <div className="mt-6 text-stone/80"><PhotoCredit name={photoOf(e.scene)} /><p className="text-sm">{t.aseer.notThisTrip}</p></div>}
          </div>
        </div>
        <Booking id={e.id} slug={slug} max={e.max_group} unit={e.price_unit} from={e.price_halalas} />
      </div>
    </article>
  );
}

function Booking({ id, slug, max, unit, from }: { id: string; slug: string; max: number; unit: 'person' | 'group'; from: number }) {
  const { t, locale: l, params } = useApp();
  const x = t.exp, b = t.book;
  const [party, setParty] = useState(Math.min(Math.max(Number(params.get('party')) || 2, 1), max));
  const [slot, setSlot] = useState<number | undefined>(Number(params.get('slot')) || undefined);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID()); // repeating a tap repeats the request, not the booking
  const box = useRef<HTMLElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setAway(!e.isIntersecting)); o.observe(box.current!); return () => o.disconnect(); }, []);
  const slots = useRead<{ id: number; starts_at: Date; n: number }>('open_times', { p_experience: id, p_party: party });
  const price = useRead<{ unit_halalas: number; quantity: number; total_halalas: number }>('price_quote', { experience: id, party })?.[0];
  const policy = useRead<{ tiers: Tier[]; approved: boolean }>('current_policy')?.[0];
  const extras = useRead<Extra>('extra_list', { p_experience: id });
  const [kinds, setKinds] = useState<string[]>([]);
  const [hotel, setHotel] = useState('');
  const added = extras?.filter((e) => kinds.includes(e.kind)).reduce((n, e) => n + e.price_halalas, 0) ?? 0;
  const chosen = slots?.find((s) => s.id === slot);
  const pick = (n?: number, s?: number) => { if (n) setParty(n); if (s) setSlot(s); setError(undefined); key.current = crypto.randomUUID(); };
  const book = async () => {
    if (!chosen) return setError(b.pickFirst);
    if (!session.get()) return go(href(l, 'login', { exp: slug, slot: String(chosen.id), party: String(party) }));
    if (kinds.includes('gift') && (hotel.trim().length < 2 || hotel.trim().length > 80)) return setError(t.errors.hotel_required);
    setBusy(true);
    try { const booking = await run<string>('book_with_extras', { slot: chosen.id, people: party, key: key.current, kinds, hotel: kinds.includes('gift') ? hotel : null }); changed(); go(href(l, `checkout/${booking}`)); }
    catch (e) { const f = failure(e, {}, t.errors); setError(t.errors[f.error!]); changed(); } finally { setBusy(false); }
  };
  return (
    <>
      <aside ref={box} className="panel scroll-mt-20 content-start p-5 sm:p-7 md:sticky md:top-20 md:self-start" aria-label={b.checkout}>
        <div className="flex items-center justify-between gap-4">
          <span id="party" className="font-medium">{x.party}</span>
          <span className="flex items-center gap-1" role="group" aria-labelledby="party">
            <button className="step" aria-label={x.less} disabled={party <= 1} onClick={() => pick(party - 1)}>−</button>
            <output className="w-10 text-center text-lg font-semibold" aria-live="polite">{party}</output>
            <button className="step" aria-label={x.plus} disabled={party >= max} onClick={() => pick(party + 1)}>+</button>
          </span>
        </div>
        <fieldset className="mt-5"><legend className="mb-2 font-medium">{x.pick}</legend>
          {!slots ? <div className="skeleton h-40" /> : slots.length === 0 ? <p>{x.noDates}</p> : (
            <div className="grid gap-2">{slots.map((s) => <label key={s.id} className="slot"><input type="radio" name="slot" className="sr-only" checked={slot === s.id} onChange={() => pick(undefined, s.id)} /><span className="font-medium">{weekday(s.starts_at, l)}{l === 'ar' ? '، ' : ', '}{time(s.starts_at, l)}</span><span className="text-sm opacity-80">{x.seats}: {num(s.n)}</span></label>)}</div>
          )}
        </fieldset>
        {!!extras?.length && <fieldset className="mt-5"><legend className="mb-2 font-medium">{t.extras.add}</legend><div className="grid gap-2">{extras.map((e) => <div key={e.kind}>
          <label className="flex cursor-pointer items-start gap-3 rounded-[1.1rem] border border-[#b9bea9] bg-white p-3 has-checked:border-forest has-checked:bg-[#edf1c4]"><input type="checkbox" className="mt-2.5 size-5 shrink-0 accent-forest" checked={kinds.includes(e.kind)} onChange={(v) => { setKinds(v.target.checked ? [...kinds, e.kind] : kinds.filter((k) => k !== e.kind)); pick(); }} /><ExtraIcon kind={e.kind} /><span className="min-w-0 flex-1"><span className="flex flex-wrap justify-between gap-x-3 font-medium"><span>{t.extras[e.kind].name}</span><bdi>{money(e.price_halalas, l)}</bdi></span><span className="block text-sm">{t.extras[e.kind].text}</span></span></label>
          {e.kind === 'gift' && kinds.includes('gift') && <label className="mt-2 grid gap-1 font-medium">{t.extras.hotel}<input className="input" value={hotel} maxLength={80} autoComplete="off" onChange={(v) => { setHotel(v.target.value); pick(); }} /><span className="text-sm font-normal text-stone/80">{t.extras.hotelHint}</span></label>}</div>)}</div></fieldset>}
        {price && (
          <div className="mt-5 border-t border-stone/20 pt-4">
            {unit === 'person' && <p className="flex justify-between gap-4"><span><bdi>{money(price.unit_halalas, l)}</bdi> × {price.quantity}</span><bdi>{money(price.total_halalas, l)}</bdi></p>}
            {!!added && <p className="flex justify-between gap-4"><span>{t.extras.title}</span><bdi>{money(added, l)}</bdi></p>}
            <p className="flex items-baseline justify-between gap-4 text-xl font-semibold"><span>{x.total}</span><bdi>{money(price.total_halalas + added, l)}</bdi></p>
            {unit === 'group' && <p className="text-sm">{x.group}</p>}
          </div>
        )}
        {error && <p role="alert" className="mt-4 note note-bad text-danger">{error}</p>}
        <button className="btn btn-lime mt-5 w-full" disabled={busy} onClick={book}>{session.get() ? b.hold : b.login}</button>
        <p className="mt-2 text-sm">{b.holdText}</p>
        {policy && <details className="mt-4"><summary className="link min-h-11 cursor-pointer content-center">{b.policy}</summary><Policy tiers={policy.tiers} approved={policy.approved} /></details>}
      </aside>
      {away && <div className="bar book-bar fixed inset-x-3 bottom-[calc(.6rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-4 ps-6 pe-2 py-2 md:hidden"><span><strong className="text-lg">{money(from, l)}</strong> <span className="text-sm">{x[unit]}</span></span><button className="btn whitespace-nowrap" onClick={() => box.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{b.pickFirst}</button></div>}
    </>
  );
}

export function Provider({ slug }: { slug: string }) {
  const { t, locale: l, parts } = useApp();
  const v = t.provider;
  const rows = useRead('provider_page', { p_lang: l, p_slug: slug, p_kind: parts[0] === 'guides' ? 'guide' : 'company' });
  const p = rows?.[0];
  const offers = useRead<Exp>(p ? 'provider_offers' : null, { p_lang: l, p_provider: p?.id });
  if (!rows) return <Wait />;
  if (!p || !p.live) return <NotFound />;
  return (
    <div className="mx-auto max-w-6xl px-3 py-5 sm:py-10">
      <div className="panel grid gap-10 p-6 sm:p-10 md:grid-cols-[1.4fr_1fr] md:gap-16">
        <div>
          <Avatar name={p.name} kind={p.kind} big />
          <p className="mt-5 text-stone/75">{v[p.kind as 'guide']}</p>
          <h1 className="flex flex-wrap items-center gap-3 text-4xl sm:text-5xl"><bdi>{p.name}</bdi></h1>
          <p className="mt-4 text-lg break-words" dir="auto">{p.bio}</p>
          <p className="mt-5 text-stone/75">{t.exp.noReviews}</p>
        </div>
        <div>
          <p className="mb-3 flex items-center gap-2 font-medium">{p.is_demo && <Demo />}{p.is_demo ? v.verifiedDemo : v.verified}</p>
          <Facts rows={[[v.licence, p.license_number], [v.category, p.license_category], [v.expires, day(p.expires, l)], [v.checked, day(p.last_verified_at, l)], [v.base, p.base], [v.speaks, list(p.languages.map((x: string) => t.languages[x]), l)], ...(p.specialties.length ? [[v.specialties, list(p.specialties.map((x: string) => t.categories[x]), l)] as [string, string]] : [])]} />
        </div>
      </div>
      <h2 className="mt-10 mb-4 px-2 text-3xl font-light">{v.offers}</h2>
      {offers && (offers.length ? <div className="grid-cards">{offers.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <p>{v.noOffers}</p>)}
    </div>
  );
}
