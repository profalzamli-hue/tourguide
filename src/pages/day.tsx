import { MineTabs } from '../components/mine';
import { useEffect, useState, type ReactNode } from 'react';
import { Skeleton } from '../components/cards';
import { DateInput } from '../components/form';
import { ExtraIcon } from '../components/extras';
import { ExpPhoto } from '../components/photo';
import { goodPlace, needsPlace, RequestFields } from '../components/request';
import { Narrow } from '../components/ui';
import { changed, run, session, useRead } from '../db';
import { plan, usePlan, type Item } from '../day';
import { money, num, people, time, today, weekday } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { byDay, nextDay, riyadhDay, units } from '../unit';
import { Policy, type Tier } from './trips';
import { useAct } from './work';
import { TripGift } from '../components/tripgift';
import { ActionForm } from '../components/form';

export type Option = { slug: string; scene: string; title: string; category: string; door: string; place: string; place_slug: string; provider: string; price_unit: string; total_halalas: number; starts_at: Date; ends_at: Date | null; n: number };
type Line = { line: number; id: string; slug: string; scene: string; title: string; category: string; place: string; place_slug: string; provider: string; price_unit: string; units: number; starts_at: Date; ends_at: Date; slot: number | null; ok: boolean; too_many: boolean; service_halalas: number | null; extras: { kind: 'photographer' | 'gift'; price_halalas: number; on: boolean }[] };
const errorOf = (e: unknown) => (e as Error).message.split('|')[0];
export const useDayOptions = (date: string, party: number, ok = true) => useRead<Option>('day_options', { p_lang: useApp().locale, p_date: date, p_party: party }, ok);

/** A gift arrives by itself and a driver goes along with the day, so neither clashes with what is done in it. */
const alongside = (c: string) => c === 'gift' || c === 'transfer';
/** Lines of the plan as the server sees them now, with clashes worked out between the ones that have a start and an end. */
export function useLines() {
  const { locale: l } = useApp(), p = usePlan();
  const rows = useRead<Line>('plan_lines', { p_lang: l, p_items: p.items.map(({ slug, at, units: u, kinds }) => ({ slug, at, units: u, kinds })), p_party: p.party }, p.items.length > 0);
  const lines = rows?.filter((r) => p.items[r.line]).map((r) => ({ ...r, item: p.items[r.line] }));
  return lines?.map((r) => {
    const timed = !byDay(r.price_unit), others = timed ? lines.filter((o) => o !== r && !byDay(o.price_unit)) : [];
    const clash = alongside(r.category) ? undefined : others.find((o) => !alongside(o.category) && o.starts_at < r.ends_at && o.ends_at > r.starts_at);
    const before = others.filter((o) => !alongside(o.category) && o.ends_at <= r.starts_at && riyadhDay(o.starts_at) === riyadhDay(r.starts_at)).at(-1);
    return { ...r, clash, near: !alongside(r.category) && before && before.place_slug !== r.place_slug && +r.starts_at - +before.ends_at < 36e5 ? before : undefined, cost: r.ok ? (r.service_halalas ?? 0) + r.extras.filter((x) => x.on).reduce((n, x) => n + x.price_halalas, 0) : 0 };
  });
}

export const makersText = (n: number, d: { from: string; providers: string; oneProvider: string; twoProviders: string }) => (n === 1 ? d.oneProvider : n === 2 ? d.twoProviders : `${d.from} ${num(n)} ${d.providers}`);
export function Day() {
  const { t, locale: l, params } = useApp(), d = t.day, p = usePlan(), lines = useLines();
  const given = params.get('date') ?? '', date = /^\d{4}-\d\d-\d\d$/.test(given) && given >= today() ? given : p.items[0] && p.items[0].at > new Date().toISOString() ? riyadhDay(new Date(p.items[0].at)) : nextDay(today(), 5, 3);
  const [door, setDoor] = useState(''), [busy, setBusy] = useState(false), [note, setNote] = useState<string>();
  const shelf = useDayOptions(date, p.party);
  const setDate = (v: string) => { if (v) go(href(l, 'day', { date: v }), true); };
  const total = lines?.reduce((n, x) => n + x.cost, 0) ?? 0, makers = new Set(lines?.map((x) => x.provider)).size;
  const missing = (x: { category: string; extras: Line['extras']; item: Item }) => (needsPlace(x.category) && !goodPlace(x.item.request.place)) || (x.extras.some((e) => e.on && e.kind === 'gift') && !goodPlace(x.item.hotel));
  const bad = lines?.some((x) => !x.ok || x.clash || missing(x));
  const book = async () => {
    if (!session.get()) return go(href(l, 'login', { back: 'day' }));
    setBusy(true); setNote(undefined);
    const held: string[] = []; let failed = false;
    for (const x of lines ?? []) {
      try { held.push(await run<string>('book_service', { slot: x.slot, people: p.party, units: x.units, key: x.item.key, kinds: x.item.kinds, hotel: x.item.kinds.includes('gift') ? x.item.hotel : null, request: x.item.request })); plan.drop(x.item.key); }
      catch (e) { failed = true; plan.note(x.item.key, errorOf(e)); }
    }
    changed(); setBusy(false);
    if (held.length) go(href(l, 'day/confirm', { ids: held.join(','), partly: failed ? '1' : undefined })); else setNote(d.fix);
  };
  const doors = [...new Set(shelf?.map((o) => o.door))], seen = shelf?.filter((o) => !door || o.door === door);
  return (
    <div className="mx-auto max-w-6xl px-3 py-7 sm:py-12">
      <MineTabs at="day" /><h1 className="text-3xl sm:text-5xl">{d.title}</h1><p className="mt-2 max-w-2xl text-lg">{d.lead}</p>
      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[1fr_1.15fr]">
        <section className="panel p-4 sm:p-6 lg:sticky lg:top-[calc(var(--roof)+1rem)] lg:order-2 lg:max-h-[calc(100dvh-var(--roof)-2.5rem)] lg:overflow-y-auto" aria-labelledby="plan">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="plan" className="text-2xl">{d.plan}</h2>
            <span className="flex items-center gap-1" role="group" aria-label={d.party}><span className="me-2">{people(p.party, l)}</span><button className="step" aria-label={t.exp.less} disabled={p.party <= 1} onClick={() => plan.party(p.party - 1)}>−</button><button className="step" aria-label={t.exp.plus} disabled={p.party >= 20} onClick={() => plan.party(p.party + 1)}>+</button></span></div>
          {!p.items.length ? <p className="note mt-4">{d.empty}</p> : !lines ? <div className="skeleton mt-4 h-40" role="status" aria-label={t.loading} /> : <>
            <ol className="day-line mt-5 grid gap-3">{lines.map((x, i) => (
              <li key={`${x.slug}${+x.starts_at}`} data-bad={!x.ok || !!x.clash || undefined}>
                {(i === 0 || riyadhDay(lines[i - 1].starts_at) !== riyadhDay(x.starts_at)) && <p className="mb-2 font-display text-lg">{weekday(x.starts_at, l)}</p>}
                <article className="grid grid-cols-[5.5rem_1fr] gap-3 rounded-xl bg-white p-2.5 sm:grid-cols-[7.5rem_1fr]">
                  <ExpPhoto scene={x.scene} plain className="h-full min-h-28 rounded-2xl" />
                  <div className="grid content-start gap-1 py-1 pe-2"><p className="font-medium text-forest">{byDay(x.price_unit) ? units(x.units, x.price_unit, t, l) : <><bdi>{time(x.starts_at, l)}</bdi>{x.category !== 'gift' && <> {t.svc.until} <bdi>{time(x.ends_at, l)}</bdi></>}</>}</p>
                    <h3 className="text-lg leading-snug"><Link to={`experiences/${x.slug}`} className="hover:underline hover:underline-offset-4">{x.title}</Link></h3>
                    <p className="text-sm text-stone/80">{x.place}{l === 'ar' ? '، ' : ', '}{d.confirms} <bdi>{x.provider}</bdi></p>
                    {x.ok ? <p><strong>{money(x.cost, l)}</strong> <span className={`dot ms-2 ${x.clash ? 'dot-warm' : ''}`}>{x.clash ? d.status.clash : d.status.ready}</span></p> : <p className="dot dot-warm">{d.status.gone}</p>}
                  </div>
                  <div className="col-span-2 grid gap-2 px-1 empty:hidden">
                    {!x.ok && <p className="note note-warm">{x.too_many ? d.tooMany : d.gone}</p>}
                    {x.clash && <p className="note note-warm">{d.clash} {l === 'ar' ? `«${x.clash.title}»` : `“${x.clash.title}”`}.</p>}
                    {x.near && <p className="note">{d.near}</p>}
                    {x.item.why && <p role="alert" className="note note-bad text-danger">{t.errors[x.item.why] ?? t.errors.unexpected}</p>}
                    {(!x.ok || x.clash) && <Others line={x} date={riyadhDay(x.starts_at)} party={p.party} />}
                    {byDay(x.price_unit) && <span className="flex items-center gap-2" role="group" aria-label={x.price_unit === 'night' ? t.svc.nights : t.svc.days}><button className="step" aria-label={t.svc.lessDay} disabled={x.units <= 1} onClick={() => plan.set(x.item.key, { units: x.units - 1 })}>−</button><output className="min-w-20 text-center">{units(x.units, x.price_unit, t, l)}</output><button className="step" aria-label={t.svc.moreDay} disabled={x.units >= 14} onClick={() => plan.set(x.item.key, { units: x.units + 1 })}>+</button></span>}
                    <div className="flex flex-wrap items-start justify-between gap-x-4">
                      <More open={missing(x)}><summary className="link min-h-11 cursor-pointer content-center">{d.details}</summary><div className="grid gap-3 pt-1 pb-2"><RequestFields category={x.category} value={x.item.request} onChange={(request) => plan.set(x.item.key, { request })} />
                        {x.extras.map((e) => <div key={e.kind}><label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-[#b3c1be] p-2.5 has-checked:border-forest has-checked:bg-[#e4efed]"><input type="checkbox" className="size-5 accent-forest" checked={e.on} onChange={(v) => plan.set(x.item.key, { kinds: v.target.checked ? [...x.item.kinds, e.kind] : x.item.kinds.filter((k) => k !== e.kind) })} /><ExtraIcon kind={e.kind} /><span className="flex-1">{t.extras[e.kind].name}</span><bdi className="font-medium">{money(e.price_halalas, l)}</bdi></label>
                          {e.kind === 'gift' && e.on && <label className="mt-2 grid gap-1 font-medium">{t.extras.hotel}<input className="input font-normal" value={x.item.hotel} maxLength={80} autoComplete="off" onChange={(v) => plan.set(x.item.key, { hotel: v.target.value })} /></label>}</div>)}</div></More>
                      <button className="link min-h-11" onClick={() => plan.drop(x.item.key)}>{d.remove}<span className="sr-only"> {x.title}</span></button>
                    </div>
                  </div>
                </article>
              </li>))}</ol>
            <div className="mt-5 border-t border-stone/15 pt-4" aria-live="polite"><p className="flex items-baseline justify-between gap-4 text-xl font-semibold"><span>{d.total}</span><bdi>{money(total, l)}</bdi></p><p className="text-sm text-stone/80">{makersText(makers, d)}. {d.road}</p></div>
            <TripGift />
            {(note || bad) && <p role={note ? 'alert' : undefined} className="note note-warm mt-4">{note ?? d.fix}</p>}
            <button className="btn btn-lime mt-4 w-full" disabled={busy || bad} onClick={book}>{session.get() ? d.book : d.signIn}</button>
            <p className="mt-2 text-sm">{d.bookNote} {t.trialNote}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">{d.saved}<button className="link min-h-11" onClick={plan.clear}>{d.clear}</button></p></>}
        </section>
        <section className="panel p-4 sm:p-6" aria-labelledby="shelf"><h2 id="shelf" className="text-2xl">{d.shelf}</h2>
          <label className="mt-3 grid gap-1 font-medium">{d.date}<DateInput min={today()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          {!!doors.length && <div role="group" aria-label={t.svc.doorsLabel} className="mt-3 flex flex-wrap gap-2">{['', ...doors].map((x) => <button key={x} aria-pressed={door === x} onClick={() => setDoor(x)} className="chip">{x ? t.svc.doors[x][0] : t.svc.all}</button>)}</div>}
          {!shelf ? <div className="mt-4"><Skeleton n={3} tall={false} /></div> : !shelf.length ? <p className="note note-warm mt-4">{d.shelfNone}</p> : <ul className="mt-4 divide-y divide-stone/12">{seen?.map((o) => { const on = p.items.some((i) => i.slug === o.slug && i.at === o.starts_at.toISOString()); return (
            <li key={`${o.slug}${o.starts_at}`} className="grid grid-cols-[4.75rem_1fr_auto] items-center gap-3 py-3"><ExpPhoto scene={o.scene} plain className="aspect-square rounded-2xl" />
              <span><Link to={`experiences/${o.slug}`} className="font-medium hover:underline hover:underline-offset-4">{o.title}</Link><span className="block text-sm text-stone/80">{byDay(o.price_unit) ? t.svc.unit[o.price_unit] : <bdi>{time(o.starts_at, l)}</bdi>}{l === 'ar' ? '، ' : ', '}{o.place}</span><span className="block text-sm"><strong>{money(o.total_halalas, l)}</strong></span></span>
              {on ? <span className="dot">{d.inPlan}</span> : <button className="btn btn-line px-4!" onClick={() => plan.add({ slug: o.slug, at: o.starts_at.toISOString() })}>{d.add}<span className="sr-only"> {o.title}</span></button>}</li>); })}</ul>}
        </section>
      </div>
    </div>
  );
}
/** Opens when something is missing, and does not shut on the visitor once it has been written. */
function More({ open, children }: { open: boolean; children: ReactNode }) { const [on, setOn] = useState(open); useEffect(() => { if (open) setOn(true); }, [open]); return <details className="flex-1" open={on} onToggle={(e) => setOn(e.currentTarget.open)}>{children}</details>; }
/** When a stop falls through, the rest of the day stays and this one can be swapped. */
function Others({ line, date, party }: { line: Line & { item: Item }; date: string; party: number }) {
  const { t, locale: l } = useApp(), lines = usePlan().items, rows = useDayOptions(date, party);
  const from = byDay(line.price_unit) ? undefined : +line.starts_at, to = +line.ends_at;
  const near = rows?.filter((o) => o.slug !== line.slug && !lines.some((i) => i.slug === o.slug) && (from === undefined ? o.price_unit === line.price_unit : o.ends_at)).sort((a, b) => Number(b.category === line.category) - Number(a.category === line.category) || Math.abs(+a.starts_at - (from ?? 0)) - Math.abs(+b.starts_at - (from ?? to))).slice(0, 3);
  if (!near?.length) return null;
  return <div><p className="font-medium">{t.day.alt}</p><ul className="mt-1 flex flex-wrap gap-2">{near.map((o) => <li key={o.slug}><button className="chip" onClick={() => { plan.drop(line.item.key); plan.add({ slug: o.slug, at: o.starts_at.toISOString() }); }}>{o.title}{!byDay(o.price_unit) && <> <bdi>{time(o.starts_at, l)}</bdi></>}</button></li>)}</ul></div>;
}

type Booked = { id: string; status: string; title: string; seller: string; starts_at: Date; total_halalas: number };
/** Several bookings, one look. Each is confirmed by its own demo payment, so one that fails does not carry the others with it. */
export function DayConfirm() {
  const { t, locale: l, params } = useApp(), d = t.day, act = useAct(), ids = (params.get('ids') ?? '').split(',').filter((x) => /^[0-9a-f-]{36}$/.test(x));
  const rows = useRead<Booked>('my_trips', { p_lang: l })?.filter((r) => ids.includes(r.id)), policy = useRead<{ tiers: Tier[]; approved: boolean }>('current_policy')?.[0];
  const [moved, setMoved] = useState(false);
  const open = rows?.filter((r) => r.status === 'pending_payment') ?? [];
  useEffect(() => { if (moved) document.getElementById('main')?.focus({ preventScroll: true }); }, [moved]);
  if (!rows) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  return (
    <Narrow><h1 className="text-4xl">{d.confirmTitle}</h1><p className="mt-2">{d.confirmText}</p>
      {params.get('partly') && <p className="note note-warm mt-4">{d.partly} <Link to="day" className="link">{d.back}</Link></p>}
      <ul className="panel mt-6 divide-y divide-stone/12 px-5">{rows.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 py-4"><span className="min-w-52 flex-1"><span className="block text-lg font-medium">{r.title}</span><span className="block text-sm text-stone/80">{weekday(r.starts_at, l)} <bdi>{time(r.starts_at, l)}</bdi></span><span className="block text-sm text-stone/80">{d.confirms} <bdi>{r.seller}</bdi></span></span><span className="grid justify-items-end gap-1"><bdi className="font-semibold">{money(r.total_halalas, l)}</bdi><span className={`dot ${r.status === 'confirmed' ? '' : 'dot-warm'}`}>{r.status === 'pending_payment' ? d.held : t.book.status[r.status]}</span></span>{r.status === 'pending_payment' && <Link to={`checkout/${r.id}`} className="link inline-grid min-h-11 content-center">{d.one}<span className="sr-only"> {r.title}</span></Link>}</li>)}</ul>
      <p className="mt-4 flex items-baseline justify-between gap-4 px-2 text-xl font-semibold"><span>{d.total}</span><bdi>{money(rows.reduce((n, r) => n + r.total_halalas, 0), l)}</bdi></p>
      {open.length ? <ActionForm className="mt-6 grid gap-5" errors={t.errors} action={act(async (f) => { if (f.terms !== 'yes') throw new Error('terms_required'); for (const r of open) { const payment = await run<string>('begin_payment', { booking: r.id, accept_terms: true }); await run('demo_payment', { payment, succeed: true }); } setMoved(true); })}>
        {policy && <details><summary className="link min-h-11 cursor-pointer content-center">{d.policyHead}</summary><Policy tiers={policy.tiers} approved={policy.approved} /></details>}
        <label className="flex items-start gap-3"><input type="checkbox" name="terms" value="yes" className="mt-1.5 size-5 shrink-0 accent-forest" /><span>{d.terms}</span></label>
        <p className="note note-warm">{t.trialNote}</p><button className="btn btn-lime">{d.confirmAll}</button></ActionForm>
        : <div className="note mt-6"><p className="font-medium">{d.done}</p><Link to="trips" className="btn mt-3">{d.toTrips}</Link></div>}
    </Narrow>
  );
}
