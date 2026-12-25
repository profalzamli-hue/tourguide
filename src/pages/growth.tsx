import { useState } from 'react';
import { run, useRead } from '../db';
import { day, money, num } from '../i18n';
import { Link, useApp } from '../router';
import { ActionForm, Field, Submit } from '../components/form';
import { Pending } from '../components/review';
import { WallEditor } from '../components/wall';
import { useAct, type Office } from './work';
type Strength = { items: { id: string; w: number; ok: boolean }[]; alerts: { id: string; n: number }[]; counts: { month: number; ahead: number; done: number } };
type Offer = { id: string; slug: string | null; title: string; status: string; price_halalas: number; price_unit: 'person' | 'group' | 'day' | 'night'; max_group: number; duration_min: number };
const WHERE: Record<string, string> = { photos: 'work/growth', dates: 'work/calendar', steps: 'work/experiences', includes: 'work/experiences', person: 'work/profile', answers: 'work/bookings', fit: 'work/experiences', map: 'work/experiences', english: 'work/profile', question: 'work/bookings', soon: 'work/bookings', unclosed: 'work/bookings', no_dates: 'work/calendar', returned: 'work/growth', licence: 'work/profile' };
/** The provider's own space: what needs a hand, how strong the page is, the price, and what the page shows. */
export function Growth({ p }: { p: Office }) {
  const { t, locale: l } = useApp(), g = t.growth, s = useRead<Strength>('office_strength', { p_provider: p.id })?.[0], offers = useRead<Offer>('office_prices', { p_lang: l, p_provider: p.id });
  if (!s || !offers) return <p role="status">{t.loading}</p>;
  const score = s.items.reduce((n, i) => n + (i.ok ? i.w : 0), 0), todo = s.items.filter((i) => !i.ok).sort((a, b) => b.w - a.w);
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-12">
    <section aria-labelledby="hand"><h2 id="hand" className="text-2xl">{g.now}</h2><dl className="mt-3 grid grid-cols-3 gap-3">{(['month', 'ahead', 'done'] as const).map((k) => <div key={k} className="border-t-3 border-copper pt-2"><dt className="text-sm">{g.counts[k]}</dt><dd className="text-3xl font-semibold"><bdi>{num(s.counts[k])}</bdi></dd></div>)}</dl>
      {s.alerts.length ? <ul className="mt-5 divide-y divide-stone/15 border-y border-stone/15">{s.alerts.map((a) => <li key={a.id}><Link to={WHERE[a.id]} className="flex min-h-14 items-center justify-between gap-4 py-2"><span className="font-medium">{g.alerts[a.id]}</span><bdi className="text-xl font-semibold text-danger">{num(a.n)}</bdi></Link></li>)}</ul> : <p className="mt-4 dot">{g.calm}</p>}</section>
    <section aria-labelledby="strength"><h2 id="strength" className="text-2xl">{g.strength}</h2><p className="mt-1">{g.strengthText}</p><p className="mt-3 flex items-baseline gap-2"><strong className="text-5xl"><bdi>{num(score)}</bdi></strong><span>{g.of100}</span></p><span aria-hidden className="mt-2 block h-3 bg-stone/10"><span className="block h-full bg-forest" style={{ width: `${score}%` }} /></span>
      {todo[0] && <p className="note mt-4"><strong>{g.first}</strong> {g.items[todo[0].id][0]}. {g.items[todo[0].id][1]} <Link to={WHERE[todo[0].id]} className="link">{g.go}</Link></p>}
      <details className="mt-2"><summary className="link min-h-11 cursor-pointer content-center">{g.all}</summary><ul className="divide-y divide-stone/15">{s.items.map((i) => <li key={i.id} className="grid grid-cols-[1.5rem_1fr_auto] gap-x-3 py-3"><span aria-label={i.ok ? g.done : g.missing} role="img" className={i.ok ? 'text-forest' : 'text-danger'}>{i.ok ? '✓' : '○'}</span><span><span className="font-medium">{g.items[i.id][0]}</span><span className="block text-sm">{g.items[i.id][1]}</span></span><bdi className="text-sm">{num(i.w)}</bdi></li>)}</ul></details></section>
    <section aria-labelledby="prices"><h2 id="prices" className="text-2xl">{g.prices}</h2><p className="mt-1 mb-4">{g.pricesText}</p>{offers.length ? <ul className="grid gap-4">{offers.map((o) => <Price key={`${o.id}${o.price_halalas}`} o={o} can={p.editor} />)}</ul> : <p>{g.noOffers}</p>}</section>
    {p.editor && <WallEditor provider={p.id} />}
  </div>;
}
function Price({ o, can }: { o: Offer; can: boolean }) {
  const { t, locale: l } = useApp(), g = t.growth, act = useAct(), past = useRead<{ at: string; old: number; new: number }>('price_history', { p_experience: o.id }), [ask, setAsk] = useState<number>();
  const save = (n: number) => run('set_price', { exp: o.id, halalas: n * 100 });
  return <li className="rounded-xl bg-white p-5"><div className="flex flex-wrap items-baseline justify-between gap-3"><h3 className="text-xl">{o.title}</h3><p><strong className="text-xl">{money(o.price_halalas, l)}</strong> {g.unit[o.price_unit]}</p></div>
    {can && <ActionForm className="mt-3 flex flex-wrap items-end gap-3" errors={t.errors} saved={g.saved} action={act(async (f) => { const n = Number(f.price); if (!Number.isInteger(n) || n < 1 || n > 50000) return { fields: { price: 'price_range' } }; if (Math.abs(n * 100 - o.price_halalas) > o.price_halalas / 2 && ask !== n) { setAsk(n); return { fields: { price: 'price_big' } }; } await save(n); return null; }, true)}><Field name="price" label={g.price} inputMode="numeric" ltr initial={String(o.price_halalas / 100)} /><Submit quiet>{g.save}</Submit></ActionForm>}
    {!!past?.length && <details className="mt-1"><summary className="link min-h-11 cursor-pointer content-center">{g.history}</summary><ul className="text-sm">{past.map((x, i) => <li key={i} className="py-1">{day(new Date(x.at), l)}: <bdi>{money(x.old, l)}</bdi> {g.became} <bdi>{money(x.new, l)}</bdi></li>)}</ul></details>}
    {can && <Calculator o={o} />}</li>;
}
const NAMES = ['km', 'l100', 'pl', 'veh', 'food', 'tick', 'h', 'w', 'help', 'other', 'n'] as const;
/** Open arithmetic on the provider's own phone: the costs are never sent anywhere. It says what a price covers and leaves the price to its owner. */
function Calculator({ o }: { o: Offer }) {
  const { t, locale: l } = useApp(), g = t.growth, c = g.calc, KEY = `tg-cost-${o.id}`;
  const [v, setV] = useState<Record<(typeof NAMES)[number], string>>(() => { const base = Object.fromEntries(NAMES.map((k) => [k, ''])) as Record<(typeof NAMES)[number], string>; try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return base; } });
  const [price, setPrice] = useState(String(o.price_halalas / 100)), [look, setLook] = useState(false), range = useRead<{ enough: boolean; step?: number; from?: number; to?: number }>(look ? 'price_range' : null, { p_experience: o.id });
  const put = (k: (typeof NAMES)[number], x: string) => { const n = { ...v, [k]: x.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[^\d.]/g, '') }; setV(n); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* this visit only */ } };
  const q = Object.fromEntries(NAMES.map((k) => [k, Number(v[k]) || 0])) as Record<(typeof NAMES)[number], number>, P = Number(price) || 0, one = o.price_unit === 'person', k = .85, n = q.n;
  const F = q.km * q.l100 / 100 * q.pl + q.veh + q.h * q.w + q.help + q.other, V = q.food + q.tick, ready = n > 0 && q.h > 0 && P > 0, left = (m: number) => k * P * (one ? m : 1) - F - V * m, even = k * P > V ? Math.ceil(F / (k * P - V)) : Infinity, most = V > 0 ? Math.floor((k * P - F) / V) : Infinity, sar = (x: number) => money(Math.round(x) * 100, l);
  const fill = (s: string, r: Record<string, string | number>) => Object.entries(r).reduce((a, [x, y]) => a.replaceAll(`{${x}}`, String(y)), s);
  const say = !ready ? c.need : one ? k * P <= V ? c.eats : even > o.max_group ? c.never : even > n ? fill(c.more, { b: num(even) }) : fill(c.covers, { b: num(even), n: num(n) }) : left(n) < 0 ? fill(c.below, { n: num(n), x: sar(-left(n)) }) : most < o.max_group ? fill(c.groupTo, { m: num(most), max: num(o.max_group) }) : c.groupAll;
  const quiet = Math.max(1, Math.round(n / 2));
  return <details className="mt-1"><summary className="link min-h-11 cursor-pointer content-center">{c.title}</summary><p className="mt-2">{c.text}</p>
    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{NAMES.map((x) => <label key={x} className="grid content-between gap-1 text-sm font-medium">{c.fields[x]}<input className="input" inputMode="decimal" dir="ltr" value={v[x]} onChange={(e) => put(x, e.target.value)} /></label>)}<label className="grid content-between gap-1 text-sm font-medium">{c.price}<input className="input" inputMode="numeric" dir="ltr" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ''))} /></label></div>
    <div className="note mt-4" aria-live="polite"><p className="text-lg font-medium">{say}</p>{ready && <dl className="mt-2 grid gap-1">{([[c.floor, sar(one ? (F / n + V) / k : (F + V * n) / k)], [fill(c.leftAt, { n: num(n) }), sar(left(n))], [fill(c.leftQuiet, { n: num(quiet) }), sar(left(quiet))]] as const).map(([a, b]) => <div key={a} className="flex justify-between gap-4"><dt>{a}</dt><dd className="font-semibold"><bdi>{b}</bdi></dd></div>)}</dl>}</div>
    <p className="mt-2 text-sm">{c.fee} <Pending /></p>
    <div className="mt-4">{!look ? <button className="btn btn-line" onClick={() => setLook(true)}>{c.similar}</button> : range && <p className="note">{range[0]?.enough ? <>{fill(c.range, { a: money(range[0].from!, l), z: money(range[0].to!, l), p: sar(P) })} <span className="block text-sm">{c.steps[(range[0].step ?? 1) - 1]}</span></> : c.few} <Pending /></p>}</div></details>;
}
