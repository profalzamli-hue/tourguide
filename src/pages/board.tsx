import { useEffect, useState } from 'react';
import guide from '../board-guide.json';
import { Gate } from '../components/gate';
import { Pending } from '../components/review';
import { Narrow } from '../components/ui';
import { hosted, useMe, useRead } from '../db';
import { num, time, weekday } from '../i18n';
import { useBoardPass } from '../plan';
import { Link, useApp } from '../router';
import { WEIGHTS } from '../signals';
import { sample } from '../board-sample';
type Row = { id: string; x: number | null; n: number | null; px?: number | null; pn?: number | null; few?: boolean };
export type Board = { at: string; until: string; full: boolean; rows: Row[]; live: string; today: string; open: { dates: number; seats: number }; next: { at: string; title_ar: string; title_en: string; slug: string; seats: number }[] | null; times: { wd: number; part: number; offered: number; ahead: number; booked: number | null }[] | null; signals: { code: string; part: string; n: number | null }[] | null };
/** Which way is good, our own first target, and the least number of cases before a rate is read at all. */
const RULES: Record<string, { up: boolean; goal: number; min: number }> = { to_date: { up: true, goal: .15, min: 100 }, confirmed: { up: true, goal: .6, min: 30 }, filled: { up: true, goal: .3, min: 100 }, reports: { up: false, goal: .01, min: 100 }, seen: { up: true, goal: .95, min: 20 }, provider_cancel: { up: false, goal: .03, min: 30 }, no_show: { up: false, goal: .05, min: 30 }, low: { up: false, goal: .1, min: 30 }, rated: { up: true, goal: .4, min: 30 }, answered: { up: true, goal: .9, min: 30 }, providers: { up: true, goal: .6, min: 10 } };
const GROUPS: [string, string[]][] = [['demand', ['visits', 'to_date', 'lang']], ['booking', ['confirmed', 'lead', 'value']], ['supply', ['supply', 'filled', 'providers', 'licences']], ['trust', ['seen', 'provider_cancel', 'no_show', 'reports']], ['quality', ['low', 'rated', 'answered']]];
/** Wilson's range: what the true rate could be, given how few cases we have. */
export const wilson = (x: number, n: number, z = 1.96): [number, number] => { const p = x / n, d = 1 + z * z / n, m = (p + z * z / (2 * n)) / d, r = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [Math.max(0, m - r), Math.min(1, m + r)]; };
/** Newcombe's range for the change between two periods. When it holds zero, there is no proof of a change. */
export const change = (a: [number, number], b: [number, number]): -1 | 0 | 1 => { const p = a[0] / a[1], q = b[0] / b[1], [l, u] = wilson(...a), [m, v] = wilson(...b), d = p - q, lo = d - Math.hypot(p - l, v - q), hi = d + Math.hypot(u - p, q - m); return lo > 0 ? 1 : hi < 0 ? -1 : 0; };

export function BoardPage() {
  const { t, locale: l } = useApp(), b = t.board, pass = useBoardPass(), me = useMe(), staff = !!me?.roles.some((r) => ['admin', 'super_admin', 'compliance_officer'].includes(r)), [tick, setTick] = useState(0), [demo, setDemo] = useState(false), [gate, setGate] = useState(true);
  const got = useRead<Board | null>(staff ? 'staff_board' : pass && hosted ? 'board_read' : null, staff ? { ...(tick ? {} : {}) } : { p_pass: pass ?? '' }), last = useAgain(setTick);
  useEffect(() => { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.append(m); return () => m.remove(); }, []);
  if (!staff && !pass) return <><Narrow><h1 className="text-4xl">{b.title}</h1><p className="mt-2">{b.closed}</p><button className="btn mt-5" onClick={() => setGate(true)}>{b.enter}</button></Narrow>{gate && me !== undefined && <Gate onClose={() => setGate(false)} />}</>;
  const real = got?.[0], d = demo ? sample : real;
  if (!d) return <Narrow><h1 className="text-4xl">{b.title}</h1><p className="mt-2" role="status">{got ? b.closed : t.loading}</p></Narrow>;
  const row = (id: string) => d.rows.find((r) => r.id === id);
  return <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-12 px-4.5 py-8 sm:gap-16 sm:px-8 sm:py-14">
    <header><h1 className="text-3xl sm:text-5xl">{b.title}</h1><p className="mt-2 max-w-3xl text-lg">{b.lead}</p><p className="mt-2 text-sm">{b.updated} <bdi>{time(new Date(demo ? d.at : last.current || d.at), l)}</bdi>. {d.full ? b.full : b.short}</p><p className="mt-2">{b.goals} <Pending /></p>
      <div className="mt-4 flex flex-wrap items-center gap-3"><button className="chip" aria-pressed={demo} onClick={() => setDemo(!demo)}>{b.example}</button>{staff && <Link to="admin" className="link min-h-11 content-center">{b.office}</Link>}</div>{demo && <p className="note note-warm mt-3 font-semibold">{b.exampleNote}</p>}</header>
    <section aria-labelledby="now"><h2 id="now" className="mb-3 text-2xl">{b.groups.now}</h2><dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">{([['live', few(d.live, b.under)], ['today', few(d.today, b.under)], ['dates', num(d.open.dates)], ['seats', num(d.open.seats)]] as const).map(([k, v]) => <div key={k} className="border-t-3 border-copper pt-2"><dt className="text-sm">{b.now[k]}</dt><dd className="text-3xl font-semibold"><bdi>{v}</bdi></dd></div>)}</dl><div className="mt-4 grid gap-x-10 md:grid-cols-2"><Guide id="live" /><Guide id="today" /></div></section>
    {staff && !demo && <Alerts />}
    <section className="panel-dark p-6 sm:p-9" aria-labelledby="north"><p>{b.north}</p><h2 id="north" className="text-2xl">{guide.completed[l][0]}</h2><p className="mt-2 text-6xl font-semibold"><bdi>{row('completed')?.x == null ? b.under : num(row('completed')!.x!)}</bdi></p><p className="mt-1">{b.northGoal}</p><Guide id="completed" dark /></section>
    {GROUPS.map(([g, ids]) => <section key={g} aria-labelledby={`g-${g}`}><h2 id={`g-${g}`} className="mb-2 text-2xl">{b.groups[g]}</h2><div className="grid gap-x-12 md:grid-cols-2">{ids.map((id) => <Card key={id} id={id} d={d} />)}</div></section>)}
    <Times d={d} />
    <Signals d={d} />
    <section aria-labelledby="how"><h2 id="how" className="text-2xl">{b.how}</h2><ol className="course">{b.rules.map((x) => <li key={x}>{x}</li>)}</ol></section>
  </div>;
}
const few = (v: string, under: string) => (v === '<5' ? under : v);
/** Asks again every half minute while the page is looked at. */
function useAgain(set: (f: (n: number) => number) => void) { const last = useState({ current: '' })[0]; useEffect(() => { last.current = new Date().toISOString(); const i = setInterval(() => { if (document.hidden) return; last.current = new Date().toISOString(); set((n) => n + 1); dispatchEvent(new Event('tg-again')); }, 30_000); return () => clearInterval(i); }, []); return last; }
function Guide({ id, dark }: { id: string; dark?: boolean }) {
  const { t, locale: l } = useApp(), g = (guide as Record<string, { ar: string[]; en: string[] }>)[id]?.[l], w = t.board.guide; if (!g) return null;
  return <details className="mt-2"><summary className={`min-h-11 cursor-pointer content-center underline underline-offset-4 ${dark ? '' : 'text-forest'}`}>{w.open}<span className="sr-only">: {g[0]}</span></summary><dl className="grid gap-2 pb-3">{([1, 2, 3, 4] as const).map((i) => <div key={i}><dt className="text-sm font-semibold">{w.parts[i - 1]}</dt><dd>{g[i]}</dd></div>)}</dl></details>;
}
function Card({ id, d }: { id: string; d: Board }) {
  const { t, locale: l } = useApp(), b = t.board, r = d.rows.find((x) => x.id === id), g = (guide as Record<string, { ar: string[]; en: string[] }>)[id]?.[l], rule = RULES[id], pct = (x: number) => `${x > 0 && x < .01 ? (x * 100).toFixed(1) : num(Math.round(x * 100))}%`;
  let big = b.under, text = b.few, bar: [number, number, number] | undefined, tone = '';
  if (id === 'lang') { const a = d.rows.find((x) => x.id === 'to_date_ar'), e = d.rows.find((x) => x.id === 'to_date_en'); if (a?.n && e?.n && a.n >= 100 && e.n >= 100 && a.x != null && e.x != null) { const c = change([a.x, a.n], [e.x, e.n]); big = `${pct(a.x / a.n)} / ${pct(e.x / e.n)}`; text = `${b.langs}. ${c ? b.gap : b.noGap}`; } else { big = b.small; text = b.need.replace('{n}', '100'); } }
  else if (id === 'supply' || id === 'licences') { big = `${num(r!.x!)} ${b.of} ${num(r!.n!)}`; const good = id === 'supply' ? r!.x! >= .9 * r!.n! : !r!.x; text = good ? b.ok : b.look; tone = good ? 'dot' : 'dot dot-warm'; if (id === 'supply' && r!.n) bar = [r!.x! / r!.n!, r!.x! / r!.n!, r!.x! / r!.n!]; }
  else if (r?.x != null && r.n == null) { big = num(r.x); const z = r.px != null && r.x + r.px >= 20 ? (r.x - r.px) / Math.sqrt(r.x + r.px) : 0, sure = Math.abs(z) >= 1.96 && Math.abs(r.x - r.px!) >= .2 * r.px!; text = r.px == null ? b.noBefore : `${b.before} ${num(r.px)}. ${sure ? (z > 0 ? b.rose : b.fell) : b.noProof}`; }
  else if (id === 'lead' && r?.x != null) { if ((r.n ?? 0) < 30) { big = b.small; text = b.have.replace('{n}', num(r.n ?? 0)).replace('{m}', '30'); } else { big = r.x >= 48 ? `${num(Math.round(r.x / 24))} ${b.days}` : `${num(Math.round(r.x))} ${b.hours}`; text = b.middle; } }
  else if (id === 'value' && r?.x != null) { big = `${num(r.x)} ${b.sar}`; text = b.notMoney; }
  else if (rule && r?.x != null && r.n != null) {
    if (r.n < rule.min) { big = b.small; text = b.have.replace('{n}', num(r.n)).replace('{m}', num(rule.min)); }
    else { const [lo, hi] = wilson(r.x, r.n), good = rule.up ? lo >= rule.goal : hi <= rule.goal, bad = rule.up ? hi < rule.goal : lo > rule.goal, c = r.px != null && r.pn != null && r.pn >= rule.min ? change([r.x, r.n], [r.px, r.pn]) : undefined;
      big = pct(r.x / r.n); bar = [lo, r.x / r.n, hi]; tone = good ? 'dot' : bad ? 'dot dot-warm' : ''; text = `${b.between.replace('{a}', pct(lo)).replace('{z}', pct(hi)).replace('{n}', num(r.n))} ${good ? b.good : bad ? (rule.up ? b.bad : b.over) : b.open} ${c === undefined ? b.noBefore : c === 0 ? b.noProof : (c > 0) === rule.up ? b.better : b.worse}`; } }
  return <div className="border-t border-stone/20 py-5"><h3 className="text-lg">{g?.[0]}</h3><p className="mt-1 text-3xl font-semibold"><bdi>{big}</bdi></p>
    {bar && <span className="range" role="img" aria-label={`${pct(bar[0])} – ${pct(bar[2])}`}><i style={{ insetInlineStart: `${bar[0] * 100}%`, width: `${Math.max(.6, (bar[2] - bar[0]) * 100)}%` }} /><b style={{ insetInlineStart: `${bar[1] * 100}%` }} />{rule && <u style={{ insetInlineStart: `${rule.goal * 100}%` }} />}</span>}
    <p className={`mt-2 ${tone && 'font-medium'}`}>{tone && <span className={tone}>{tone === 'dot' ? b.toneGood : b.toneLook}</span>} {text}</p>{rule && <p className="text-sm">{b.goal} {rule.up ? b.atLeast : b.atMost} {pct(rule.goal)}</p>}<Guide id={id} /></div>;
}
function Alerts() {
  const { t } = useApp(), b = t.board, rows = useRead<{ id: string; n: number; level: number }>('staff_alerts');
  return <section aria-labelledby="alerts"><h2 id="alerts" className="mb-2 text-2xl">{b.alertsTitle}</h2>{rows && (rows.length ? <ul className="divide-y divide-stone/15 border-y border-stone/15">{rows.map((a) => <li key={a.id}><Link to="admin" className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 py-2"><span><span className={`me-3 ${a.level === 1 ? 'pending' : 'dot dot-warm'}`}>{b.levels[a.level - 1]}</span><span className="font-medium">{b.alerts[a.id]}</span></span><bdi className="text-xl font-semibold">{num(a.n)}</bdi></Link></li>)}</ul> : <p className="dot">{b.calm}</p>)}</section>;
}
/** Days against parts of the day. The deeper the square, the more dates are offered; the words say how many were booked. */
function Times({ d }: { d: Board }) {
  const { t, locale: l } = useApp(), b = t.board, cells = d.times ?? [], top = Math.max(1, ...cells.map((c) => c.offered)), at = (wd: number, part: number) => cells.find((c) => c.wd === wd && c.part === part), days = [0, 1, 2, 3, 4, 5, 6];
  const name = (wd: number) => new Intl.DateTimeFormat(l === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-GB', { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 4 + wd))), least = cells.filter((c) => c.offered >= 20 && (c.booked ?? 0) >= 5).sort((x, y) => y.booked! / y.offered - x.booked! / x.offered)[0];
  return <section aria-labelledby="times"><h2 id="times" className="text-2xl">{b.times}</h2><p className="mt-1">{least ? b.bestTime.replace('{d}', name(least.wd)).replace('{p}', b.parts[least.part - 1]) : b.noBest}</p>
    <div className="heat mt-4" tabIndex={0} role="region" aria-label={b.times}><table><thead><tr><td />{b.parts.map((p) => <th key={p} scope="col">{p}</th>)}</tr></thead><tbody>{days.map((wd) => <tr key={wd}><th scope="row">{name(wd)}</th>{[1, 2, 3, 4].map((p) => { const c = at(wd, p), s = (c?.offered ?? 0) / top; return <td key={p} style={{ background: c ? `rgb(11 75 70 / ${s > .6 ? .78 + (s - .6) * .55 : .08 + s * .7})` : undefined, color: s > .6 ? '#fff' : undefined }}>{c ? <><strong><bdi>{num(c.offered)}</bdi></strong><span>{b.offered}</span><span>{c.booked == null ? b.hidden : `${num(c.booked)} ${b.booked}`}</span></> : '—'}</td>; })}</tr>)}</tbody></table></div>
    <Guide id="times" />
    <h3 className="mt-6 mb-2 text-xl">{b.next}</h3>{d.next?.length ? <ul className="divide-y divide-stone/15 border-y border-stone/15">{d.next.map((s) => <li key={`${s.slug}${s.at}`} className="flex flex-wrap items-baseline justify-between gap-x-6 py-3"><Link to={`experiences/${s.slug}`} className="link">{s[`title_${l}`]}</Link><span>{weekday(new Date(s.at), l)} <bdi>{time(new Date(s.at), l)}</bdi>, {b.left} <bdi>{num(s.seats)}</bdi></span></li>)}</ul> : <p>{b.noNext}</p>}</section>;
}
function Signals({ d }: { d: Board }) {
  const { t } = useApp(), b = t.board, s = b.signals, sum = (code: string, part?: string) => (d.signals ?? []).filter((x) => x.code === code && (part === undefined || x.part === part)).reduce((n, x) => n + (x.n ?? 0), 0), hidden = (code: string) => (d.signals ?? []).some((x) => x.code === code && x.n == null);
  const max = Math.max(1, ...Object.keys(s.list).map((k) => sum(k))), stars = (q: string) => [1, 2, 3, 4, 5].map((n) => [n, sum(q, String(n))] as const), mean = (q: string) => { const x = stars(q), n = x.reduce((a, [, c]) => a + c, 0); return n >= 30 ? `${(x.reduce((a, [k, c]) => a + k * c, 0) / n).toFixed(1)} ${b.of} 5 (${num(n)})` : b.small; };
  return <section aria-labelledby="signals"><h2 id="signals" className="text-2xl">{s.title}</h2><p className="mt-1 max-w-3xl">{s.text}</p>
    <ul className="mt-4 grid gap-x-12 md:grid-cols-2">{Object.entries(s.list).map(([k, [name, what, other, act]]) => { const n = sum(k); return <li key={k} className="border-t border-stone/20 py-4"><p className="flex items-baseline justify-between gap-4"><strong className="text-lg font-semibold">{name}</strong><bdi className="text-xl font-semibold">{!n ? (hidden(k) || !d.full ? b.under : num(0)) : num(n)}</bdi></p><span aria-hidden className="mt-1 block h-2 bg-stone/10"><span className="block h-full bg-forest" style={{ width: `${n / max * 100}%` }} /></span><p className="mt-2">{what}</p><details><summary className="min-h-11 cursor-pointer content-center text-forest underline underline-offset-4">{b.guide.open}<span className="sr-only">: {name}</span></summary><dl className="grid gap-2 pb-2"><div><dt className="text-sm font-semibold">{s.other}</dt><dd>{other}</dd></div><div><dt className="text-sm font-semibold">{s.act}</dt><dd>{act}</dd></div></dl></details></li>; })}</ul>
    <div className="mt-8 grid gap-10 md:grid-cols-2"><div><h3 className="text-xl">{s.bands}</h3><p className="mt-1">{s.bandsText}</p><table className="mt-3 w-full"><thead><tr className="text-start text-sm"><th className="py-2 text-start">{s.band}</th><th className="text-start">{s.visits}</th><th className="text-start">{s.booked}</th></tr></thead><tbody>{(['high', 'mid', 'low'] as const).map((k) => { const n = sum('band', k), x = Math.min(n, sum('booked', k)); return <tr key={k} className="border-t border-stone/15"><th scope="row" className="py-3 text-start font-medium">{s.names[k]}</th><td>{n ? num(n) : b.under}</td><td>{n < 30 ? s.notEnough : n < 100 ? num(x) : (() => { const [a, z] = wilson(x, n); return <><bdi dir="ltr">{`${Math.round(a * 100)}–${Math.round(z * 100)}%`}</bdi>{n < 385 && ` (${s.early})`}</>; })()}</td></tr>; })}</tbody></table>
      <details className="mt-2"><summary className="link min-h-11 cursor-pointer content-center">{s.weights}</summary><p>{s.weightsText}</p><ul>{Object.entries(WEIGHTS).map(([k, w]) => <li key={k} className="flex justify-between border-b border-stone/10 py-1"><span>{s.weightNames[k]}</span><bdi dir="ltr">{w > 0 ? `+${w}` : w}</bdi></li>)}</ul></details></div>
      <div><h3 className="text-xl">{s.said}</h3><p className="mt-1">{s.saidText}</p><dl className="mt-3">{(['ease', 'end'] as const).map((q) => <div key={q} className="border-t border-stone/15 py-3"><dt>{s.asked[q]}</dt><dd className="text-xl font-semibold"><bdi>{mean(q)}</bdi></dd></div>)}</dl><h3 className="mt-6 text-xl">{s.red}</h3><ul className="mt-2 list-disc ps-5 marker:text-copper">{s.lines.map((x) => <li key={x}>{x}</li>)}</ul></div></div></section>;
}
