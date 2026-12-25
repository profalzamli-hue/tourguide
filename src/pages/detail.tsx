import { asGuest, tell } from '../guest';
import { fewer, pickedDate, sawExperience, sawSection } from '../signals';
import { PublicWall } from '../components/wall';
import { Ask, Reviews } from '../components/trust';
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
  const look = useLooks(rows?.[0]?.slug, rows?.[0]?.category);
  if (!rows) return <Wait />;
  const e = rows[0];
  if (!e) return <NotFound />;
  document.title = `${e.title} | ${t.title}`;
  const st = t.steps, scene = photoOf(e.scene), h = 'mb-1 text-2xl';
  return (
    <article ref={look} className="mx-auto grid max-w-6xl gap-x-12 gap-y-8 px-4.5 py-5 sm:px-8 sm:py-10 md:grid-cols-[1.5fr_1fr] md:grid-rows-[auto_1fr]">
      <div className="md:col-start-1">
        <div className="relative max-sm:-mx-4.5"><ExpPhoto scene={e.scene} eager label={`${x.illustration}: ${e.title}`} className="aspect-[400/235] sm:rounded-xl" sizes="(min-width: 48rem) 52rem, 100vw" />{scene ? <By name={scene} className="end-3 bottom-3" /> : <p className="absolute end-3 bottom-3 rounded-xl bg-ivory/90 px-3 text-sm">{x.illustration}</p>}</div>
        <h1 className="mt-6 text-3xl sm:text-5xl">{e.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-2"><Link to={`destinations/${e.place_slug}`} className="link">{e.place}</Link><span aria-hidden>|</span><RunBy e={e as Exp} /></p>
        <p className="mt-4 text-lg">{e.summary}</p>
        {isTrail(e as Exp) && <div className="note mt-6 px-6! py-5!"><TrailBar e={e as Exp} /></div>}
        <div className="mt-6" data-sec="facts"><Facts rows={[...(byDay(e.price_unit) || e.category === 'gift' ? [] : [[x.duration, duration(e.duration_min, l)] as [string, string]]), ...(e.category === 'gift' ? [] : [[x.max, people(e.max_group, l)] as [string, string]]), [x.languages, list(e.languages.map((i: string) => t.languages[i]), l)], ...(kindOf(e.category) === 'dated' ? [[x.effort, x.efforts[e.effort]] as [string, string]] : []), ...(e.fit?.length ? [[st.fit, list(e.fit.map((f: string) => st.fits[f]), l)] as [string, string]] : [])]} /></div>
      </div>
      <Booking id={e.id} slug={slug} max={e.max_group} unit={e.price_unit} from={e.price_halalas} category={e.category} by={e as Exp} />
      <div className="grid content-start gap-10 md:col-start-1">
        {!!e.steps?.length && <section aria-labelledby="steps"><h2 id="steps" className={h}>{st.title}</h2><ol className="course">{e.steps.map((s: string, i: number) => <li key={i}>{s}</li>)}</ol></section>}
        <div className="grid gap-8 sm:grid-cols-2" data-sec="includes">{([[x.includes, e.includes], [x.excludes, e.excludes]] as [string, string[]][]).map(([name, items]) => <section key={name}><h2 className={h}>{name}</h2><ul className="list-disc ps-5 marker:text-copper">{items.map((i) => <li key={i}>{i}</li>)}</ul></section>)}</div>
        <section data-sec="arrive"><h2 className={h}>{st.arrive}</h2><p>{e.meeting}</p>{e.drive_min > 0 && <p>{duration(e.drive_min, l)} {st.drive}</p>}<p className="text-sm">{st.meetLater}</p></section>
        <section><h2 className={h}>{x.safety}</h2><p>{e.safety}</p>{e.prayer && <p className="mt-2"><strong className="font-semibold">{st.prayer}:</strong> {e.prayer}</p>}</section>
        <div data-sec="cancel"><Cancel /></div>
        <div data-sec="licence"><Host e={e} /></div>
        <div data-sec="reviews"><Reviews experience={e.id} /></div>
        <div data-sec="ask"><Ask experience={e.id} provider={e.provider} /></div>
        {scene && <div className="border-t border-stone/15 pt-4 text-stone/80"><PhotoCredit name={scene} />{photos[scene].place && <p className="text-sm">{t.aseer.notThisTrip}</p>}</div>}
      </div>
    </article>
  );
}
/** Which parts of the page were really looked at: three seconds on the screen, counted once. */
function useLooks(slug?: string, cat?: string) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => { if (!slug) return; const t0 = setTimeout(() => sawExperience(slug, cat!), 2000), wait = new Map<Element, ReturnType<typeof setTimeout>>(), eye = new IntersectionObserver((es) => es.forEach((x) => { clearTimeout(wait.get(x.target)); if (x.isIntersecting) wait.set(x.target, setTimeout(() => sawSection((x.target as HTMLElement).dataset.sec!), 3000)); }), { threshold: .6 });
    box.current?.querySelectorAll('[data-sec]').forEach((x) => eye.observe(x)); return () => { clearTimeout(t0); wait.forEach((x) => clearTimeout(x)); eye.disconnect(); }; }, [slug]);
  return box;
}
/** One text for cancelling, the same everywhere, marked as a sample until the owner approves it. */
function Cancel() {
  const { t } = useApp(), p = useRead<{ tiers: Tier[]; approved: boolean }>('current_policy')?.[0];
  return <section><h2 className="mb-1 text-2xl">{t.exp.cancel}</h2>{p && <Policy tiers={p.tiers} approved={p.approved} />}</section>;
}
/** The person the visitor is about to spend a day with. */
function Host({ e }: { e: Record<string, any> }) {
  const { t, locale: l } = useApp(), v = t.provider, q = t.person2;
  return <section aria-labelledby="host" className="border-y border-stone/15 py-7"><h2 id="host" className="mb-4 text-2xl">{t.exp.by}</h2>
    <Link to={`${e.provider_kind === 'guide' ? 'guides' : 'companies'}/${e.provider_slug}`} className="flex items-center gap-4"><Face face={e.provider_face} name={e.provider} kind={e.provider_kind} /><span className="grid"><span className="link text-xl"><bdi>{e.provider}</bdi></span>{e.provider_known && <span>{e.provider_known}</span>}{e.provider_since && <span className="text-sm">{q.since} <bdi>{e.provider_since}</bdi></span>}</span></Link>
    {e.provider_quote && <blockquote className="mt-4 border-s-3 border-copper ps-4 text-lg">{e.provider_quote}</blockquote>}
    <p className="mt-4">{e.provider_demo && <><Demo /> </>}{t.mid.licence} <bdi>{e.provider_licence}</bdi>{l === 'ar' ? '، ' : ', '}{e.provider_category}{l === 'ar' ? '، ' : ', '}{v.expires} {day(e.provider_expires, l)}</p>
    {e.lead && <p className="mt-3">{t.work.leads} <Link to={`guides/${e.lead_slug}`} className="link"><bdi>{e.lead}</bdi></Link></p>}
    <p className="mt-3 text-sm">{t.mid.line}</p></section>;
}
const Face = ({ face, name, kind, big }: { face?: string | null; name: string; kind: string; big?: boolean }) => (face ? <img src={face} alt={name} width="480" height="480" className={`shrink-0 rounded-xl object-cover ${big ? 'size-40' : 'size-20'}`} /> : <Avatar name={name} kind={kind} big={big} />);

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
  const dates = useRef<HTMLFieldSetElement>(null), press = useRef<HTMLButtonElement>(null), [away, setAway] = useState(false);
  const calm = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' as const : 'smooth' as const), toDates = () => { dates.current?.scrollIntoView({ behavior: calm() }); dates.current?.querySelector('input')?.focus({ preventScroll: true }); };
  const fresh = () => { setError(undefined); setSaved(false); key.current = crypto.randomUUID(); };
  const put = (n: Record<string, string | undefined>) => { const all = { ...own, ...n }, p = new URLSearchParams(params); setOwn(all); for (const [k, w] of Object.entries(all)) if (w) p.set(k, w); else p.delete(k); fresh(); go(href(l, `experiences/${slug}`, p), true); };
  useEffect(() => { const o = new IntersectionObserver(([e]) => setAway(!e.isIntersecting)); o.observe(press.current!); return () => o.disconnect(); }, []);
  const slots = useRead<{ id: number; starts_at: Date; n: number }>('open_times', { p_experience: id, p_party: party, p_units: units });
  const full = useRead<{ id: number; starts_at: Date }>('full_times', { p_experience: id, p_party: party, p_units: units });
  const price = useRead<{ unit_halalas: number; quantity: number; total_halalas: number }>('service_quote', { experience: id, party, units })?.[0];
  const extras = useRead<Extra>('extra_list', { p_experience: id });
  const on = kinds.filter((k) => extras?.some((e) => e.kind === k)), added = extras?.filter((e) => on.includes(e.kind)).reduce((n, e) => n + e.price_halalas, 0) ?? 0;
  const chosen = slots?.find((s) => s.id === slot) ?? (slot || !slots ? undefined : slots.find((s) => riyadhDay(s.starts_at) === params.get('date'))), lost = !!slot && !!slots && !chosen, wanted = ask('add') && !on.length && extras;
  const clashes = useRead<{ id: string; title: string }>('slot_clashes', { p_lang: l, p_slot: chosen?.id }, !!chosen && !!session.get());
  const shown = slots && (more ? slots : slots.filter((s, i) => i < (long ? 8 : 6) || s.id === chosen?.id));
  const check = () => (!chosen ? b.pickFirst : needsPlace(category) && !goodPlace(request.place) ? t.errors.place_required : on.includes('gift') && !goodPlace(hotel) ? t.errors.hotel_required : undefined);
  const book = async () => {
    if (!chosen) { setError(b.pickFirst); return toDates(); }
    const wrong = check(); if (wrong) return setError(wrong);
    setBusy(true);
    try { await asGuest(t.auth.guestName, l); const booking = await run<string>('book_service', { slot: chosen.id, people: party, units, key: key.current, kinds: on, hotel: on.includes('gift') ? hotel : null, request }); changed(); go(href(l, `checkout/${booking}`)); }
    catch (e) { const f = failure(e, {}, t.errors); setError(t.errors[f.error!]); changed(); } finally { setBusy(false); }
  };
  const signIn = () => go(href(l, 'login', { exp: slug, party: String(party), units: long ? String(units) : undefined, slot: slot || chosen ? String(slot ?? chosen!.id) : undefined, add: kinds.join(',') || undefined }));
  const keep = () => { if (!chosen) { setError(b.pickFirst); return toDates(); } if (category !== 'gift') plan.party(party); plan.add({ slug, at: chosen.starts_at.toISOString(), units, kinds: on, request, hotel }); setError(undefined); setSaved(true); };
  const stepper = (name: string, value: number, text: string, least: string, most: string, top: number, set: (n: number) => void) => <div className="flex items-center justify-between gap-4 not-first:mt-3"><span className="font-medium">{name}</span><span className="flex items-center gap-1" role="group" aria-label={name}><button className="step" aria-label={least} disabled={value <= 1} onClick={() => set(value - 1)}>−</button><output className={`${text.length > 3 ? 'min-w-20' : 'w-10'} text-center text-lg font-semibold`} aria-live="polite">{text}</output><button className="step" aria-label={most} disabled={value >= top} onClick={() => set(value + 1)}>+</button></span></div>;
  return (
    <>
      <aside className="ticket content-start md:sticky md:top-[calc(var(--roof)+1rem)] md:col-start-2 md:row-span-2 md:row-start-1 md:self-start" aria-label={b.checkout}>
        {category !== 'gift' && stepper(category === 'stay' ? v.guests : category === 'car' || category === 'transfer' ? v.riders : x.party, party, num(party), x.less, x.plus, max, (n) => { if (n < party) fewer(); put({ party: String(n) }); })}
        {long && stepper(unit === 'night' ? v.nights : v.days, units, unitsText(units, unit, t, l), v.lessDay, v.moreDay, 14, (n) => put({ units: String(n) }))}
        <fieldset ref={dates} className="mt-5 scroll-mt-24"><legend className="mb-2 font-medium">{unit === 'day' ? v.pickup : unit === 'night' ? v.checkin : x.pick}</legend>
          {lost && <div role="status" className="note note-warm mb-2"><p>{v.lost}</p>{slots[0] && <p className="mt-1">{v.nearest} <button className="link min-h-11" onClick={() => put({ slot: String(slots[0].id) })}>{weekday(slots[0].starts_at, l)}{!long && <>{l === 'ar' ? '، ' : ', '}{time(slots[0].starts_at, l)}</>}</button></p>}</div>}
          {!shown ? <div className="skeleton h-40" /> : slots.length === 0 ? <><p className="note note-warm">{v.soldOut}</p>{full?.slice(0, 3).map((s) => <p key={s.id} className="slot slot-full mt-2"><span className="font-medium">{weekday(s.starts_at, l)}</span><span>{v.full}</span></p>)}</> : <>
            <div className={`grid gap-2 ${long ? 'grid-cols-2' : ''}`}>{shown.map((s) => <label key={s.id} className="slot"><input type="radio" name="slot" className="sr-only" checked={chosen?.id === s.id} onChange={() => { put({ slot: String(s.id) }); tell('date', l); pickedDate(); }} /><span className="font-medium">{weekday(s.starts_at, l)}{!long && <>{l === 'ar' ? '، ' : ', '}{time(s.starts_at, l)}</>}</span><span className="opacity-85">{unit === 'group' ? v.wholeGroup : `${long ? v.left[category] ?? x.seats : x.seats}: ${num(s.n)}`}</span></label>)}{full?.filter((s) => !shown.some((o) => o.id === s.id) && (s.id === slot || s.starts_at < (shown.at(-1)?.starts_at ?? 0))).slice(0, 4).map((s) => <p key={s.id} className="slot slot-full"><span className="font-medium">{weekday(s.starts_at, l)}{!long && <>{l === 'ar' ? '، ' : ', '}{time(s.starts_at, l)}</>}</span><span>{v.full}</span></p>)}</div>
            {!more && slots.length > shown.length && <button className="link min-h-11" onClick={() => setMore(true)}>{v.moreTimes}</button>}
            {long && chosen && <p className="note mt-2">{unit === 'night' ? v.checkout : v.returnBy}: {weekday(new Date(+chosen.starts_at + units * 864e5), l)}</p>}</>}
        </fieldset>
        {!!extras?.length && <fieldset className="mt-5"><legend className="mb-2 font-medium">{t.extras.add}</legend><div className="grid gap-2">{extras.map((e) => <div key={e.kind}>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#b3c1be] bg-white p-3 has-checked:border-forest has-checked:bg-[#e4efed]"><input type="checkbox" className="mt-2.5 size-5 shrink-0 accent-forest" checked={on.includes(e.kind)} onChange={(c) => put({ add: (c.target.checked ? [...on, e.kind] : on.filter((k) => k !== e.kind)).join(',') })} /><ExtraIcon kind={e.kind} /><span className="min-w-0 flex-1"><span className="flex flex-wrap justify-between gap-x-3 font-medium"><span>{t.extras[e.kind].name}</span><bdi>{money(e.price_halalas, l)}</bdi></span><span className="block text-sm">{t.extras[e.kind].text}</span></span></label>
          {e.kind === 'gift' && on.includes('gift') && <label className="mt-2 grid gap-1 font-medium">{t.extras.hotel}<input className="input" value={hotel} maxLength={80} autoComplete="off" onChange={(c) => note({ ...request, hotel: c.target.value })} /><span className="text-sm font-normal text-stone/80">{t.extras.hotelHint}</span></label>}</div>)}</div></fieldset>}
        {wanted && <p className="note note-warm mt-4">{t.add.planNone} <Link to={`add/${ask('add').split(',')[0]}`} className="link">{t.add[ask('add').startsWith('gift') ? 'gift' : 'photographer'].title}</Link></p>}
        <details className="mt-4" open={needsPlace(category) || undefined}><summary className="link min-h-11 cursor-pointer content-center">{t.req.title}</summary><div className="pt-1"><RequestFields category={category} value={request} onChange={(r) => note({ ...r, ...(hotel && { hotel }) })} /></div></details>
        {price && (
          <div className="mt-5 border-t border-stone/20 pt-4">
            {(unit === 'person' || long) && <p className="flex justify-between gap-4"><span><bdi>{money(price.unit_halalas, l)}</bdi> × {price.quantity}</span><bdi>{money(price.total_halalas, l)}</bdi></p>}
            {!!added && <p className="flex justify-between gap-4"><span>{t.extras.title}</span><bdi>{money(added, l)}</bdi></p>}
            <p data-sec="price" className="flex items-baseline justify-between gap-4 text-xl font-semibold"><span>{x.total}</span><bdi data-total>{money(price.total_halalas + added, l)}</bdi></p>
            {unit === 'group' && <p className="text-sm">{perText({ price_unit: unit, category }, t)}</p>}
          </div>
        )}
        <p className="mt-4"><RunBy e={by} className="block font-medium" />{t.mid.via} {t.mid.us}</p>
        {!!clashes?.length && <p role="status" className="note note-warm mt-4">{v.clashes} {clashes.map((c) => c.title).join(l === 'ar' ? '، ' : ', ')}.</p>}
        {error && <p role="alert" className="mt-4 note note-bad text-danger">{error}</p>}
        <button ref={press} className="btn btn-lime mt-5 w-full text-lg" disabled={busy || !slots} onClick={book}>{busy ? t.auth.wait : clashes?.length ? v.anyway : session.get() ? (long || kindOf(category) === 'service' ? b.holdDay : b.hold) : b.guest}</button>
        {!session.get() && <p className="mt-1 flex flex-wrap items-center justify-between gap-x-4 text-sm">{b.guestNote}<button className="link min-h-11 text-base" onClick={signIn}>{b.login}</button></p>}
        {saved ? <p role="status" className="note mt-2 flex flex-wrap items-center justify-between gap-x-4">{t.day.added}<Link to="day" params={{ date: chosen && riyadhDay(chosen.starts_at) }} className="link inline-grid min-h-11 content-center">{t.day.openPlan}</Link></p> : <button className="btn btn-line mt-2 w-full" onClick={keep}>{t.day.addAll}</button>}
        <p className="mt-2 text-sm">{b.holdText} {t.trialNote}</p>
      </aside>
      {away && <div className="bar book-bar fixed inset-x-3 bottom-[calc(.6rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-3 ps-4 pe-2 py-2 md:hidden"><span className="leading-snug">{chosen && price ? <><strong className="text-xl">{money(price.total_halalas + added, l)}</strong><span className="block text-sm">{weekday(chosen.starts_at, l)}</span></> : <><strong className="text-lg">{money(from, l)}</strong> <span className="block text-sm">{perText({ price_unit: unit, category }, t)}</span></>}</span><button className="btn btn-lime px-4! whitespace-nowrap" disabled={busy} onClick={() => (chosen ? press.current?.scrollIntoView({ behavior: calm(), block: 'center' }) : toDates())}>{chosen ? b.toBook : b.pickFirst}</button></div>}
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
  const q = t.person2;
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4.5 py-8 sm:px-8 sm:py-14">
      <div className="grid gap-9 md:grid-cols-[1.4fr_1fr] md:gap-16">
        <div><div className="flex flex-wrap items-center gap-6"><Face face={p.face} name={p.name} kind={p.kind} big /><div><p>{v[p.kind as 'guide']}</p><h1 className="text-3xl sm:text-5xl"><bdi>{p.name}</bdi></h1>{!p.face && p.kind === 'guide' && <p className="mt-1 max-w-64 text-sm">{q.noFace}</p>}</div></div>
          {p.quote && <blockquote className="mt-6 border-s-3 border-copper ps-4 text-xl">{p.quote}</blockquote>}
          <p className="mt-5 text-lg break-words" dir="auto">{p.bio}</p></div>
        <div>
          <p className="mb-2 flex items-center gap-2 font-medium">{p.is_demo && <Demo />}{p.is_demo ? v.verifiedDemo : v.verified}</p>
          <Facts rows={[...(p.known ? [[q.known, p.known] as [string, string]] : []), ...(p.since_year ? [[q.since, String(p.since_year)] as [string, string]] : []), [v.licence, p.license_number], [v.category, p.license_category], [q.status, q.valid], [v.expires, day(p.expires, l)], [v.checked, day(p.last_verified_at, l)], [v.base, p.base], [v.speaks, list(p.languages.map((x: string) => t.languages[x]), l)], ...(p.specialties.length ? [[v.specialties, list(p.specialties.map((x: string) => t.categories[x]), l)] as [string, string]] : [])]} />
          <details className="mt-3"><summary className="link min-h-11 cursor-pointer content-center">{q.check}</summary><p className="mt-1">{q.checkText}</p>{p.is_demo && <p className="note note-warm mt-2">{q.checkDemo}</p>}<a href="https://mt.gov.sa" target="_blank" rel="noreferrer" className="link inline-grid min-h-11 content-center">{q.ministry}</a></details>
        </div>
      </div>
      <section><h2 className="mb-4 text-3xl">{v.offers}</h2>{offers && (offers.length ? <div className="grid-cards">{offers.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <p>{v.noOffers}</p>)}</section>
      <PublicWall provider={p.id} name={p.name} />
      <Reviews provider={p.id} />
    </div>
  );
}
