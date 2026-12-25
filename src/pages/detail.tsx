import { RunBy } from '../components/roles';
import { useEffect, useRef, useState } from 'react';
import { NotFound } from '../app';
import { Avatar, Demo, ExperienceCard, Skeleton, type Exp } from '../components/cards';
import { ExtraIcon, type Extra } from '../components/extras';
import { By, ExpPhoto, PhotoCredit, photos, photoOf } from '../components/photo';
import { goodPlace, needsPlace, RequestFields } from '../components/request';
import { plan } from '../day';
import { byDay, kindOf, perText, riyadhDay, units as unitsText } from '../unit';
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
  document.title = `${e.title} | ${t.title}`;
  return (
    <article>
      <div className="mx-auto grid max-w-6xl gap-3 px-3 py-4 sm:gap-4 sm:py-8 md:grid-cols-[1.5fr_1fr] md:grid-rows-[auto_1fr]">
        <div className="panel p-2.5 sm:p-3 md:col-start-1">
          <div className="relative"><ExpPhoto scene={e.scene} eager label={`${x.illustration}: ${e.title}`} className="aspect-[400/235] rounded-[1.35rem]" sizes="(min-width: 48rem) 52rem, 96vw" />{photoOf(e.scene) ? <By name={photoOf(e.scene)!} className="end-3 bottom-3" /> : <p className="absolute end-3 bottom-3 rounded-full bg-ivory/90 px-3 text-sm">{x.illustration}</p>}</div>
          <div className="px-3 pt-6 pb-6 sm:px-6">
          <p><Link to={`destinations/${e.place_slug}`} className="link">{e.place}</Link></p>
          <h1 className="mt-1 text-4xl sm:text-5xl">{e.title}</h1>
          <p className="mt-4 text-lg">{e.summary}</p>
          {isTrail(e as Exp) && <div className="note mt-7 px-6! py-5!"><TrailBar e={e as Exp} /></div>}
          <div className="mt-7"><Facts rows={[...(byDay(e.price_unit) || e.category === 'gift' ? [] : [[x.duration, duration(e.duration_min, l)] as [string, string]]), ...(e.category === 'gift' ? [] : [[x.max, people(e.max_group, l)] as [string, string]]), [x.languages, list(e.languages.map((i: string) => t.languages[i]), l)], ...(kindOf(e.category) === 'dated' ? [[x.effort, x.efforts[e.effort]] as [string, string]] : [])]} /></div>
          </div>
        </div>
        <div className="panel p-2.5 sm:p-3 max-md:order-3 md:col-start-1"><div className="px-3 pt-4 pb-6 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-2">
            {([[x.includes, e.includes], [x.excludes, e.excludes]] as [string, string[]][]).map(([h, items]) => <section key={h}><h2 className="mb-1 text-xl">{h}</h2><ul className="list-disc ps-5 marker:text-copper">{items.map((i) => <li key={i}>{i}</li>)}</ul></section>)}
          </div>
          {([[x.meeting, e.meeting], [x.safety, e.safety], [x.cancel, e.cancel]] as [string, string][]).map(([h, v]) => <section key={h} className="mt-7"><h2 className="mb-1 text-xl">{h}</h2><p>{v}</p></section>)}
          <section className="mt-9 border-t border-stone/12 pt-5">
            <h2 className="mb-3 text-xl">{x.by}</h2>
            <Link to={`${e.provider_kind === 'guide' ? 'guides' : 'companies'}/${e.provider_slug}`} className="flex items-center gap-4"><Avatar name={e.provider} kind={e.provider_kind} /><span className="grid"><span className="link text-lg"><bdi>{e.provider}</bdi></span>{e.provider_licence && <span>{t.mid.licence} <bdi>{e.provider_licence}</bdi></span>}{e.provider_demo && <span className="text-sm text-stone/75">{t.provider.verifiedDemo}</span>}</span></Link><p className="mt-4">{t.mid.line}</p>
            {e.lead && <p className="mt-4">{t.work.leads} <Link to={`guides/${e.lead_slug}`} className="link"><bdi>{e.lead}</bdi></Link></p>}
            <p className="mt-5 text-stone/75">{x.noReviews}</p>
          </section>
          {photoOf(e.scene) && <div className="mt-6 text-stone/80"><PhotoCredit name={photoOf(e.scene)!} />{photos[photoOf(e.scene)!].place && <p className="text-sm">{t.aseer.notThisTrip}</p>}</div>}
          </div>
        </div>
        <Booking id={e.id} slug={slug} max={e.max_group} unit={e.price_unit} from={e.price_halalas} category={e.category} by={e as Exp} />
      </div>
    </article>
  );
}

/** Choices that are no secret stay in the address, so they survive a refresh, the other language and signing in. What is typed stays on this device. */
const memo = { get(k: string): Record<string, string> { try { return JSON.parse(sessionStorage.getItem(`tg-${k}`) ?? '{}'); } catch { return {}; } }, set(k: string, v: object) { try { sessionStorage.setItem(`tg-${k}`, JSON.stringify(v)); } catch { /* this page only */ } } };
function Booking({ id, slug, max, unit, from, category, by }: { by: Exp; id: string; slug: string; max: number; unit: 'person' | 'group' | 'day' | 'night'; from: number; category: string }) {
  const { t, locale: l, params } = useApp();
  const x = t.exp, b = t.book, v = t.svc, long = byDay(unit);
  // What is chosen shows at once; the address follows.
  const [own, setOwn] = useState<Record<string, string | undefined>>({}), ask = (k: string) => (k in own ? own[k] : params.get(k)) ?? '';
  const party = Math.min(Math.max(Number(ask('party')) || (plan.get().items.length ? plan.get().party : 2), 1), max), units = long ? Math.min(Math.max(Number(ask('units')) || 1, 1), 14) : 1;
  const slot = Number(ask('slot')) || undefined, kinds = ask('add').split(',').filter((k): k is Extra['kind'] => k === 'photographer' || k === 'gift');
  const [error, setError] = useState<string>(), [busy, setBusy] = useState(false), [more, setMore] = useState(false), [saved, setSaved] = useState(false);
  const [{ hotel = '', ...request }, setNotes] = useState(() => memo.get(slug));
  const note = (n: Record<string, string>) => { setNotes(n); memo.set(slug, n); fresh(); };
  const key = useRef(crypto.randomUUID()); // repeating a tap repeats the request, not the booking
  const box = useRef<HTMLElement>(null), [away, setAway] = useState(false);
  const fresh = () => { setError(undefined); setSaved(false); key.current = crypto.randomUUID(); };
  const put = (n: Record<string, string | undefined>) => { const all = { ...own, ...n }, p = new URLSearchParams(params); setOwn(all); for (const [k, w] of Object.entries(all)) if (w) p.set(k, w); else p.delete(k); fresh(); go(href(l, `experiences/${slug}`, p), true); };
  useEffect(() => { const o = new IntersectionObserver(([e]) => setAway(!e.isIntersecting)); o.observe(box.current!); return () => o.disconnect(); }, []);
  const slots = useRead<{ id: number; starts_at: Date; n: number }>('open_times', { p_experience: id, p_party: party, p_units: units });
  const full = useRead<{ id: number; starts_at: Date }>('full_times', { p_experience: id, p_party: party, p_units: units });
  const price = useRead<{ unit_halalas: number; quantity: number; total_halalas: number }>('service_quote', { experience: id, party, units })?.[0];
  const policy = useRead<{ tiers: Tier[]; approved: boolean }>('current_policy')?.[0];
  const extras = useRead<Extra>('extra_list', { p_experience: id });
  const on = kinds.filter((k) => extras?.some((e) => e.kind === k)), added = extras?.filter((e) => on.includes(e.kind)).reduce((n, e) => n + e.price_halalas, 0) ?? 0;
  const chosen = slots?.find((s) => s.id === slot) ?? (slot || !slots ? undefined : slots.find((s) => riyadhDay(s.starts_at) === params.get('date'))), lost = !!slot && !!slots && !chosen, wanted = ask('add') && !on.length && extras;
  const clashes = useRead<{ id: string; title: string }>('slot_clashes', { p_lang: l, p_slot: chosen?.id }, !!chosen && !!session.get());
  const shown = slots && (more ? slots : slots.filter((s, i) => i < (long ? 8 : 6) || s.id === chosen?.id));
  const check = () => (!chosen ? b.pickFirst : needsPlace(category) && !goodPlace(request.place) ? t.errors.place_required : on.includes('gift') && !goodPlace(hotel) ? t.errors.hotel_required : undefined);
  const book = async () => {
    if (!chosen) return setError(b.pickFirst);
    if (!session.get()) return go(href(l, 'login', { exp: slug, party: String(party), units: long ? String(units) : undefined, slot: String(chosen.id), add: kinds.join(',') }));
    const wrong = check(); if (wrong) return setError(wrong);
    setBusy(true);
    try { const booking = await run<string>('book_service', { slot: chosen.id, people: party, units, key: key.current, kinds: on, hotel: on.includes('gift') ? hotel : null, request }); changed(); go(href(l, `checkout/${booking}`)); }
    catch (e) { const f = failure(e, {}, t.errors); setError(t.errors[f.error!]); changed(); } finally { setBusy(false); }
  };
  const keep = () => { if (!chosen) return setError(b.pickFirst); if (category !== 'gift') plan.party(party); plan.add({ slug, at: chosen.starts_at.toISOString(), units, kinds: on, request, hotel }); setError(undefined); setSaved(true); };
  const stepper = (name: string, value: number, text: string, least: string, most: string, top: number, set: (n: number) => void) => <div className="flex items-center justify-between gap-4 not-first:mt-3"><span className="font-medium">{name}</span><span className="flex items-center gap-1" role="group" aria-label={name}><button className="step" aria-label={least} disabled={value <= 1} onClick={() => set(value - 1)}>−</button><output className={`${text.length > 3 ? 'min-w-20' : 'w-10'} text-center text-lg font-semibold`} aria-live="polite">{text}</output><button className="step" aria-label={most} disabled={value >= top} onClick={() => set(value + 1)}>+</button></span></div>;
  return (
    <>
      <aside ref={box} className="panel content-start p-5 sm:p-7 md:sticky md:top-[calc(var(--roof)+1rem)] md:col-start-2 md:row-span-2 md:row-start-1 md:self-start" aria-label={b.checkout}>
        {category !== 'gift' && stepper(category === 'stay' ? v.guests : category === 'car' || category === 'transfer' ? v.riders : x.party, party, num(party), x.less, x.plus, max, (n) => put({ party: String(n) }))}
        {long && stepper(unit === 'night' ? v.nights : v.days, units, unitsText(units, unit, t, l), v.lessDay, v.moreDay, 14, (n) => put({ units: String(n) }))}
        <fieldset className="mt-5"><legend className="mb-2 font-medium">{unit === 'day' ? v.pickup : unit === 'night' ? v.checkin : x.pick}</legend>
          {lost && <div role="status" className="note note-warm mb-2"><p>{v.lost}</p>{slots[0] && <p className="mt-1">{v.nearest} <button className="link min-h-11" onClick={() => put({ slot: String(slots[0].id) })}>{weekday(slots[0].starts_at, l)}{!long && <>{l === 'ar' ? '، ' : ', '}{time(slots[0].starts_at, l)}</>}</button></p>}</div>}
          {!shown ? <div className="skeleton h-40" /> : slots.length === 0 ? <><p className="note note-warm">{v.soldOut}</p>{full?.slice(0, 3).map((s) => <p key={s.id} className="slot slot-full mt-2"><span className="font-medium">{weekday(s.starts_at, l)}</span><span className="text-sm">{v.full}</span></p>)}</> : <>
            <div className={`grid gap-2 ${long ? 'grid-cols-2' : ''}`}>{shown.map((s) => <label key={s.id} className="slot"><input type="radio" name="slot" className="sr-only" checked={chosen?.id === s.id} onChange={() => put({ slot: String(s.id) })} /><span className="font-medium">{weekday(s.starts_at, l)}{!long && <>{l === 'ar' ? '، ' : ', '}{time(s.starts_at, l)}</>}</span><span className="text-sm opacity-80">{unit === 'group' ? v.wholeGroup : `${long ? v.left[category] ?? x.seats : x.seats}: ${num(s.n)}`}</span></label>)}{full?.filter((s) => !shown.some((o) => o.id === s.id) && (s.id === slot || s.starts_at < (shown.at(-1)?.starts_at ?? 0))).slice(0, 4).map((s) => <p key={s.id} className="slot slot-full"><span className="font-medium">{weekday(s.starts_at, l)}{!long && <>{l === 'ar' ? '، ' : ', '}{time(s.starts_at, l)}</>}</span><span className="text-sm">{v.full}</span></p>)}</div>
            {!more && slots.length > shown.length && <button className="link min-h-11" onClick={() => setMore(true)}>{v.moreTimes}</button>}
            {long && chosen && <p className="note mt-2">{unit === 'night' ? v.checkout : v.returnBy}: {weekday(new Date(+chosen.starts_at + units * 864e5), l)}</p>}</>}
        </fieldset>
        {!!extras?.length && <fieldset className="mt-5"><legend className="mb-2 font-medium">{t.extras.add}</legend><div className="grid gap-2">{extras.map((e) => <div key={e.kind}>
          <label className="flex cursor-pointer items-start gap-3 rounded-[1.1rem] border border-[#b9bea9] bg-white p-3 has-checked:border-forest has-checked:bg-[#edf1c4]"><input type="checkbox" className="mt-2.5 size-5 shrink-0 accent-forest" checked={on.includes(e.kind)} onChange={(c) => put({ add: (c.target.checked ? [...on, e.kind] : on.filter((k) => k !== e.kind)).join(',') })} /><ExtraIcon kind={e.kind} /><span className="min-w-0 flex-1"><span className="flex flex-wrap justify-between gap-x-3 font-medium"><span>{t.extras[e.kind].name}</span><bdi>{money(e.price_halalas, l)}</bdi></span><span className="block text-sm">{t.extras[e.kind].text}</span></span></label>
          {e.kind === 'gift' && on.includes('gift') && <label className="mt-2 grid gap-1 font-medium">{t.extras.hotel}<input className="input" value={hotel} maxLength={80} autoComplete="off" onChange={(c) => note({ ...request, hotel: c.target.value })} /><span className="text-sm font-normal text-stone/80">{t.extras.hotelHint}</span></label>}</div>)}</div></fieldset>}
        {wanted && <p className="note note-warm mt-4">{t.add.planNone} <Link to={`add/${ask('add').split(',')[0]}`} className="link">{t.add[ask('add').startsWith('gift') ? 'gift' : 'photographer'].title}</Link></p>}
        <details className="mt-4" open={needsPlace(category) || undefined}><summary className="link min-h-11 cursor-pointer content-center">{t.req.title}</summary><div className="pt-1"><RequestFields category={category} value={request} onChange={(r) => note({ ...r, ...(hotel && { hotel }) })} /></div></details>
        {price && (
          <div className="mt-5 border-t border-stone/20 pt-4">
            {(unit === 'person' || long) && <p className="flex justify-between gap-4"><span><bdi>{money(price.unit_halalas, l)}</bdi> × {price.quantity}</span><bdi>{money(price.total_halalas, l)}</bdi></p>}
            {!!added && <p className="flex justify-between gap-4"><span>{t.extras.title}</span><bdi>{money(added, l)}</bdi></p>}
            <p className="flex items-baseline justify-between gap-4 text-xl font-semibold"><span>{x.total}</span><bdi data-total>{money(price.total_halalas + added, l)}</bdi></p>
            {unit === 'group' && <p className="text-sm">{perText({ price_unit: unit, category }, t)}</p>}
          </div>
        )}
        <p className="mt-4 rounded-2xl bg-[#edf1c4] px-4 py-3"><RunBy e={by} className="block font-medium" /><span className="text-sm">{t.mid.via} {t.mid.us}</span></p>
        {!!clashes?.length && <p role="status" className="note note-warm mt-4">{v.clashes} {clashes.map((c) => c.title).join(l === 'ar' ? '، ' : ', ')}.</p>}
        {error && <p role="alert" className="mt-4 note note-bad text-danger">{error}</p>}
        <button className="btn btn-lime mt-5 w-full" disabled={busy || !slots} onClick={book}>{session.get() ? clashes?.length ? v.anyway : (long || kindOf(category) === 'service' ? b.holdDay : b.hold) : b.login}</button>
        {saved ? <p role="status" className="note mt-2 flex flex-wrap items-center justify-between gap-x-4">{t.day.added}<Link to="day" params={{ date: chosen && riyadhDay(chosen.starts_at) }} className="link inline-grid min-h-11 content-center">{t.day.openPlan}</Link></p> : <button className="btn btn-line mt-2 w-full" onClick={keep}>{t.day.addAll}</button>}
        <p className="mt-2 text-sm">{b.holdText} {t.trialNote}</p>
        {policy && <details className="mt-2"><summary className="link min-h-11 cursor-pointer content-center">{b.policy}</summary><Policy tiers={policy.tiers} approved={policy.approved} /></details>}
      </aside>
      {away && <div className="bar book-bar fixed inset-x-3 bottom-[calc(.6rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-4 ps-6 pe-2 py-2 md:hidden"><span><strong className="text-lg">{money(from, l)}</strong> <span className="text-sm">{perText({ price_unit: unit, category }, t)}</span></span><button className="btn whitespace-nowrap" onClick={() => box.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{b.pickFirst}</button></div>}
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
  document.title = `${p.name} | ${t.title}`;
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
