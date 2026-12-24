import { useEffect, useRef, useState } from 'react';
import { NotFound } from '../app';
import { Avatar, Demo, ExperienceCard, Skeleton, type Exp } from '../components/cards';
import { Scene } from '../components/scene';
import { Facts } from '../components/ui';
import { changed, query, session, useQuery } from '../db';
import { failure } from '../components/form';
import { Policy, type Tier } from './trips';
import { day, duration, list, money, num, people, time, weekday } from '../i18n';
import { go, href, Link, useApp } from '../router';

const Wait = () => <div className="mx-auto max-w-6xl px-5 py-12"><Skeleton n={1} /></div>;

export function Experience({ slug }: { slug: string }) {
  const { t, locale: l } = useApp();
  const x = t.exp;
  const rows = useQuery(`select e.*, e.title_${l} title, e.summary_${l} summary, e.includes_${l} includes, e.excludes_${l} excludes, e.meeting_${l} meeting, e.safety_${l} safety, e.cancel_${l} cancel,
      d.name_${l} place, d.slug place_slug, p.name_${l} provider, p.slug provider_slug, p.kind provider_kind, p.is_demo provider_demo, g.name_${l} lead, g.slug lead_slug
    from experiences e left join providers g on g.id = e.lead_id join destinations d on d.slug = e.destination join providers p on p.id = e.provider_id where e.slug = $1`, [slug]);
  if (!rows) return <Wait />;
  const e = rows[0];
  if (!e) return <NotFound />;
  return (
    <article>
      <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-8 md:grid-cols-[1.4fr_1fr] md:gap-16 md:py-8">
        <div>
          <div className="relative -mx-5 mb-7 md:mx-0"><Scene kind={e.scene} label={`${x.illustration}: ${e.title}`} className="aspect-[400/215]" /><p className="absolute end-3 bottom-3 rounded-sm bg-ivory/90 px-2 text-sm">{x.illustration}</p></div>
          <p><Link to={`destinations/${e.place_slug}`} className="link">{e.place}</Link></p>
          <h1 className="mt-1 text-4xl sm:text-5xl">{e.title}</h1>
          <p className="mt-4 text-lg">{e.summary}</p>
          <div className="mt-7"><Facts rows={[[x.duration, duration(e.duration_min, l)], [x.max, people(e.max_group, l)], [x.languages, list(e.languages.map((i: string) => t.languages[i]), l)], [x.effort, x.efforts[e.effort]]]} /></div>
          <div className="mt-9 grid gap-8 sm:grid-cols-2">
            {([[x.includes, e.includes], [x.excludes, e.excludes]] as [string, string[]][]).map(([h, items]) => <section key={h}><h2 className="mb-1 text-xl">{h}</h2><ul className="list-disc ps-5 marker:text-copper">{items.map((i) => <li key={i}>{i}</li>)}</ul></section>)}
          </div>
          {([[x.meeting, e.meeting], [x.safety, e.safety], [x.cancel, e.cancel]] as [string, string][]).map(([h, v]) => <section key={h} className="mt-7"><h2 className="mb-1 text-xl">{h}</h2><p>{v}</p></section>)}
          <section className="mt-9 border-t border-sand pt-5">
            <h2 className="mb-3 text-xl">{x.by}</h2>
            <Link to={`${e.provider_kind === 'guide' ? 'guides' : 'companies'}/${e.provider_slug}`} className="flex items-center gap-4"><Avatar name={e.provider} kind={e.provider_kind} /><span className="grid"><span className="link text-lg"><bdi>{e.provider}</bdi></span>{e.provider_demo && <span className="text-sm text-stone/75">{t.provider.verifiedDemo}</span>}</span></Link>
            {e.lead && <p className="mt-4">{t.work.leads} <Link to={`guides/${e.lead_slug}`} className="link"><bdi>{e.lead}</bdi></Link></p>}
            <p className="mt-5 text-stone/75">{x.noReviews}</p>
          </section>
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
  const slots = useQuery<{ id: number; starts_at: Date; n: number }>('select s.id, s.starts_at, y.n from slots s cross join lateral (select seats_left(s.id) n) y where s.experience_id = $1 and s.starts_at > now() and y.n >= $2 order by s.starts_at limit 6', [id, party]);
  const price = useQuery<{ unit_halalas: number; quantity: number; total_halalas: number }>('select * from price_quote($1, $2)', [id, party])?.[0];
  const policy = useQuery<{ tiers: Tier[]; approved: boolean }>('select tiers, approved_reference is not null approved from cancellation_policies where is_current')?.[0];
  const chosen = slots?.find((s) => s.id === slot);
  const pick = (n?: number, s?: number) => { if (n) setParty(n); if (s) setSlot(s); setError(undefined); key.current = crypto.randomUUID(); };
  const book = async () => {
    if (!chosen) return setError(b.pickFirst);
    if (!session.get()) return go(href(l, 'login', { exp: slug, slot: String(chosen.id), party: String(party) }));
    setBusy(true);
    try { const [r] = await query<{ id: string }>('select start_booking($1, $2, $3) id', [chosen.id, party, key.current]); changed(); go(href(l, `checkout/${r.id}`)); }
    catch (e) { const f = failure(e, {}, t.errors); setError(t.errors[f.error!]); changed(); } finally { setBusy(false); }
  };
  return (
    <>
      <aside ref={box} className="scroll-mt-4 content-start border-t-4 border-copper bg-[#f3ecdd] p-5 sm:p-6 md:self-start" aria-label={b.checkout}>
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
        {price && (
          <div className="mt-5 border-t border-stone/20 pt-4">
            {unit === 'person' && <p className="flex justify-between gap-4"><span><bdi>{money(price.unit_halalas, l)}</bdi> × {price.quantity}</span><bdi>{money(price.total_halalas, l)}</bdi></p>}
            <p className="flex items-baseline justify-between gap-4 text-xl font-semibold"><span>{x.total}</span><bdi>{money(price.total_halalas, l)}</bdi></p>
            {unit === 'group' && <p className="text-sm">{x.group}</p>}
          </div>
        )}
        {error && <p role="alert" className="mt-4 border-s-4 border-danger bg-danger/8 px-4 py-3 text-danger">{error}</p>}
        <button className="btn mt-5 w-full" disabled={busy} onClick={book}>{session.get() ? b.hold : b.login}</button>
        <p className="mt-2 text-sm">{b.holdText}</p>
        {policy && <details className="mt-4"><summary className="link min-h-11 cursor-pointer content-center">{b.policy}</summary><Policy tiers={policy.tiers} approved={policy.approved} /></details>}
      </aside>
      {away && <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-4 border-t border-sand bg-ivory px-5 py-2.5 md:hidden"><span><strong className="text-lg">{money(from, l)}</strong> <span className="text-sm">{x[unit]}</span></span><button className="btn" onClick={() => box.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{b.pickFirst}</button></div>}
    </>
  );
}

export function Provider({ slug }: { slug: string }) {
  const { t, locale: l, parts } = useApp();
  const v = t.provider;
  const rows = useQuery(`select p.id, p.kind, p.name_${l} name, p.bio_${l} bio, p.languages, p.specialties, d.name_${l} base, p.license_number, p.license_category, p.license_expires_on::text expires, p.last_verified_at, p.is_demo, is_live(p.id) live
    from providers p join destinations d on d.slug = p.base_destination where p.slug = $1 and p.kind = $2`, [slug, parts[0] === 'guides' ? 'guide' : 'company']);
  const p = rows?.[0];
  const offers = useQuery<Exp>(p ? `select e.id, e.slug, e.scene, e.title_${l} title, e.summary_${l} summary, e.category, d.name_${l} place, '' provider, e.duration_min, e.price_halalas, e.price_unit, e.max_group,
      (select min(starts_at) from slots where experience_id = e.id and starts_at > now() and seats_left(id) > 0) next_at from experiences e join destinations d on d.slug = e.destination where e.provider_id = $1 and e.status = 'published' order by e.slug` : null, [p?.id]);
  if (!rows) return <Wait />;
  if (!p || !p.live) return <NotFound />;
  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
      <div className="grid gap-10 md:grid-cols-[1.4fr_1fr] md:gap-16">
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
      <h2 className="mt-14 mb-6 text-3xl">{v.offers}</h2>
      {offers && (offers.length ? <div className="grid-cards">{offers.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <p>{v.noOffers}</p>)}
    </div>
  );
}
