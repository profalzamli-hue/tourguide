import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bill, Chip, DAY, date, fmt, H3, Head, Num, SourcesOf, T, Table, Tick, useKept } from '../components/report';
import { Gate } from '../components/gate';
import { Narrow } from '../components/ui';
import { closePlan, useStudy, type Tag } from '../plan';
import { go, href, useApp } from '../router';
import './plan.css';
import './study.css';

/* A study made of blocks. Every word and number comes from the sealed file; only layout, arithmetic and generic labels are here. */
type Cell = string | { tag: Tag } | { big: string };
type Input = { k: string; g: string; label: string; unit: string; min: number; max: number; step: number; tag: Tag; why: string; v: number[] };
type Case = { from: string; via: string; text: string; truth: 'go' | 'check' | 'stop'; checks: [string, boolean, string][]; lesson: string };
type Block =
  | { t: 'p' | 'pull'; text: string } | { t: 'h'; text: string; note?: string } | { t: 'note'; text: string; warm?: boolean } | { t: 'list'; items: string[]; two?: boolean }
  | { t: 'cards'; items: { k?: string; title: string; text: string }[] } | { t: 'table'; label: string; head: string[]; rows: Cell[][] } | { t: 'ticks'; id: string; items: string[] }
  | { t: 'stairs'; items: { q: string; name: string; who: string; miss: string }[] } | { t: 'cols'; items: { title: string; list: string[] }[] } | { t: 'bill'; title: string; rows: [string, number][]; total: string; note: string }
  | { t: 'clauses'; items: { name: string; text: string; why: string }[] } | { t: 'cases'; intro: string; items: Case[] }
  | { t: 'score'; criteria: { k: string; name: string; w: number }[]; items: { name: string; s: Record<string, number>; why: string }[]; note: string }
  | { t: 'gates'; start: string; phases: { days: number; name: string; goal: string; steps: [string, string, string][]; gate: string }[]; events: { name: string; from: string; to: string; note: string }[]; note: string }
  | { t: 'model'; scenarios: { name: string; story: string }[]; inputs: Input[]; offers: { name: string; patch: Record<string, number>; note: string }[]; names: [string, string]; notes: string[] }
  | { t: 'sample'; note: string; sd: number; gain: number; done: number };
export type StudyFile = {
  v: 'blocks'; updated: string; logo: string; theme?: string; title: string; name: string; answer: string; lead: string; reasons: { n: string; title: string; text: string }[];
  must: { what: string; how: string; by: string }[]; risk: { title: string; text: string; do: string }; options: { name: string; why: string; pick?: boolean }[]; ask: string[];
  sections: { id: string; name: string; title: string; lead?: string; blocks: Block[] }[]; open: string[]; method: string; sources: { n: number; title: string; url: string; date: string; note: string }[];
};
const ONE = '#0b5fb0', TWO = '#0f9d8c', COST = '#c06a12';

export function StudyPage() {
  const { locale } = useApp(), study = useStudy() as StudyFile | undefined;
  if (!study) return <><Narrow><h1 className="text-4xl">إدارة المشروع</h1><p className="mt-2">هذه الصفحة لفريق المشروع.</p></Narrow><Gate onClose={() => { if (location.hash.includes('/study')) go(href(locale, '')); }} /></>;
  return <SourcesOf value={study.sources}><Study s={study} /></SourcesOf>;
}
function Study({ s }: { s: StudyFile }) {
  const [at, setAt] = useState('decision'), parts: [string, string][] = [['decision', 'القرار'], ...s.sections.map((x) => [x.id, x.name] as [string, string]), ['sources', 'المصادر']];
  useEffect(() => {
    const o = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setAt(e.target.id); }), { rootMargin: '-30% 0px -60% 0px' });
    parts.forEach(([id]) => { const el = document.getElementById(id); if (el) o.observe(el); });
    let shut: HTMLDetailsElement[] = []; const open = () => { shut = [...document.querySelectorAll<HTMLDetailsElement>('.st details:not([open])')]; shut.forEach((d) => { d.open = true; }); }, back = () => shut.forEach((d) => { d.open = false; });
    addEventListener('beforeprint', open); addEventListener('afterprint', back); return () => { o.disconnect(); removeEventListener('beforeprint', open); removeEventListener('afterprint', back); };
  }, []);
  useEffect(() => { document.querySelector('.st-index [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [at]);
  return (
    <div lang="ar" dir="rtl" className="st st-b mx-auto max-w-6xl px-3 pt-4 pb-3">
      <Cover s={s} />
      <div className="st-body"><nav aria-label="أقسام الدراسة" className="st-index">{parts.map(([id, name]) => <button key={id} aria-current={at === id || undefined} onClick={() => document.getElementById(id)?.scrollIntoView()}>{name}</button>)}<button className="st-print" onClick={() => print()}>اطبع أو احفظ PDF</button></nav>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">{s.sections.map((x, i) => <section key={x.id} id={x.id} className="panel st-sec"><Head n={String(i + 1)} title={x.title}>{x.lead}</Head>{x.blocks.map((b, j) => <One key={j} b={b} />)}</section>)}
          <section id="sources" className="panel st-sec"><Head title="المصادر وما لم يُحسم" /><h3 className="mb-3 text-2xl">لم يُحسم بعد</h3><ul className="grid gap-2">{s.open.map((x) => <li key={x} className="note note-warm"><T>{x}</T></li>)}</ul>
            <H3>المصادر</H3><ol className="st-list">{s.sources.map((x) => <li key={x.n}><span aria-hidden>{x.n}</span><div><a className="link" href={x.url} target="_blank" rel="noreferrer">{x.title}</a><p className="text-sm">{x.date}. {x.note}</p></div></li>)}</ol><p className="mt-8 border-t border-stone/20 pt-5">{s.method}</p><p className="mt-2 font-semibold">آخر تحديث: {date(s.updated)}</p></section></div></div>
    </div>
  );
}
function Cover({ s }: { s: StudyFile }) {
  const [say, setSay] = useKept('study-b-decision', '');
  return (
    <section id="decision" className="st-cover">
      <div className="st-cover-top"><p className="font-medium">دراسة خاصة. آخر تحديث: {date(s.updated)}</p><div className="no-print flex flex-wrap gap-2"><button className="st-ghost" onClick={() => print()}>اطبع أو احفظ PDF</button><button className="st-ghost" onClick={closePlan}>أقفل الصفحة</button></div></div>
      <div className="sb-brand"><img src={s.logo} alt="" /><p className="font-display text-xl sm:text-2xl">{s.name}</p></div>
      <h1 className="mt-8 font-display text-xl font-normal! text-lime! sm:text-2xl">{s.title}</h1><p className="st-answer">{s.answer}</p><p className="mt-5 max-w-2xl text-lg"><T>{s.lead}</T></p>
      <ol className="st-reasons">{s.reasons.map((r) => <li key={r.title}><p className="font-display text-4xl font-light text-lime sm:text-5xl"><bdi dir="rtl">{r.n}</bdi></p><h2 className="mt-2 text-xl text-ivory!">{r.title}</h2><p className="mt-1.5"><T>{r.text}</T></p></li>)}</ol>
      <div className="st-sheet"><div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
        <div><h2 className="mb-4 text-2xl">ما يجب أن يصحّ قبل الالتزام</h2><ul className="grid">{s.must.map((m, i) => <li key={m.what} className="border-t border-stone/15 py-2 first:border-0 first:pt-0"><Tick id={`b-must-${i}`}><strong className="font-semibold">{m.what}</strong><span className="block"><T>{m.how}</T> قبل {date(m.by, { day: 'numeric', month: 'long' })}.</span></Tick></li>)}</ul></div>
        <div className="st-risk"><h2 className="text-lg font-medium!">أكبر مخاطرة</h2><p className="mt-1 font-display text-xl leading-relaxed">{s.risk.title}</p><p className="mt-3"><T>{s.risk.text}</T></p><p className="mt-3 border-t border-stone/20 pt-3"><strong className="font-semibold">كيف نتقيها:</strong> {s.risk.do}</p></div></div>
        <div className="mt-9 grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12"><div><h2 className="mb-3 text-2xl">البدائل</h2><dl className="grid gap-3">{s.options.map((o) => <div key={o.name}><dt className="font-semibold">{o.name}{o.pick && <span className="ms-2 rounded-full bg-lime px-2.5 py-0.5 text-sm">نوصي به</span>}</dt><dd><T>{o.why}</T></dd></div>)}</dl></div>
          <div className="rounded-3xl border-2 border-brand p-5 sm:p-6"><h2 className="mb-3 text-2xl">القرار المطلوب</h2><ol className="mb-4 grid list-decimal gap-1.5 ps-5">{s.ask.map((a) => <li key={a}>{a}</li>)}</ol><fieldset><legend className="sr-only">قرارك</legend><div className="flex flex-wrap gap-2">{['أوافق', 'أوافق بشرط', 'أؤجل'].map((x) => <label key={x} className="choice cursor-pointer"><input type="radio" name="decision" checked={say === x} onChange={() => setSay(x)} />{x}</label>)}</div></fieldset><p className="mt-3 text-sm">يُحفظ اختيارك على هذا الجهاز، ويظهر في النسخة المطبوعة.</p></div></div></div>
    </section>
  );
}
const cell = (c: Cell): ReactNode => (typeof c === 'string' ? <T>{c}</T> : 'tag' in c ? <Chip tag={c.tag} /> : <span className="font-display text-xl font-light text-brand">{c.big}</span>);
function One({ b }: { b: Block }) {
  switch (b.t) {
    case 'p': return <p className="mb-4 max-w-3xl"><T>{b.text}</T></p>;
    case 'pull': return <p className="st-pull my-8!"><T>{b.text}</T></p>;
    case 'h': return <H3 note={b.note && <T>{b.note}</T>}>{b.text}</H3>;
    case 'note': return <p className={`note my-5 ${b.warm ? 'note-warm' : ''}`}><T>{b.text}</T></p>;
    case 'list': return <ul className={`sb-list ${b.two ? 'md:grid-cols-2' : ''}`}>{b.items.map((x) => <li key={x}><T>{x}</T></li>)}</ul>;
    case 'cards': return <ul className="sb-cards">{b.items.map((x) => <li key={x.title}>{x.k && <p className="font-display text-3xl font-light text-brand"><bdi dir="rtl">{x.k}</bdi></p>}<h4 className="font-display text-xl">{x.title}</h4><p className="mt-1"><T>{x.text}</T></p></li>)}</ul>;
    case 'cols': return <div className="my-5 grid gap-8 md:grid-cols-2">{b.items.map((x) => <div key={x.title}><h4 className="font-display text-xl">{x.title}</h4><ul className="sb-list">{x.list.map((y) => <li key={y}><T>{y}</T></li>)}</ul></div>)}</div>;
    case 'table': return <Table label={b.label} className="mb-6" head={b.head} rows={b.rows.map((r) => r.map(cell))} />;
    case 'ticks': return <ol className="mb-6 grid gap-x-10 md:grid-cols-2">{b.items.map((x, i) => <li key={x}><Tick id={`${b.id}-${i}`}><T>{x}</T></Tick></li>)}</ol>;
    case 'bill': return <div className="my-6 max-w-xl"><h4 className="mb-3 font-display text-xl">{b.title}</h4><Bill rows={b.rows} total={b.total} /><p className="mt-3 text-sm"><T>{b.note}</T></p></div>;
    case 'stairs': return <ol className="sb-stairs">{b.items.map((x, i) => <li key={x.name} style={{ ['--i' as string]: i }}><p className="font-display text-xl">{x.name}</p><p className="font-medium">{x.q}</p><p className="text-sm">{x.who}</p><p className="mt-2 border-t border-current/25 pt-2 text-sm"><T>{x.miss}</T></p></li>)}</ol>;
    case 'clauses': return <div className="mb-6 grid gap-2">{b.items.map((x) => <Clause key={x.name} {...x} />)}</div>;
    case 'cases': return <Cases b={b} />;
    case 'score': return <Score b={b} />;
    case 'gates': return <Gates b={b} />;
    case 'model': return <Model b={b} />;
    case 'sample': return <Sample b={b} />;
  }
}
function Clause({ name, text, why }: { name: string; text: string; why: string }) {
  const [done, setDone] = useState(false);
  return <details className="sb-clause"><summary>{name}</summary><div><p className="font-display text-lg leading-loose">{text}</p><p className="mt-2 text-sm"><strong className="font-semibold">لماذا:</strong> <T>{why}</T></p><button className="no-print link mt-1 min-h-11" onClick={() => navigator.clipboard.writeText(`${name}\n${text}`).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => {})}>{done ? 'نُسخ' : 'انسخ البند'}</button></div></details>;
}

/** The reader takes the first product for a turn. Both mistakes count: letting a fraud through, and stopping a sound request. */
const say = { go: 'أنفّذ الطلب', check: 'أتحقق أولًا', stop: 'أوقفه وأبلّغ' } as const;
function Cases({ b }: { b: Extract<Block, { t: 'cases' }> }) {
  const [picks, setPicks] = useState<(keyof typeof say | undefined)[]>([]), at = picks.length && picks.length < b.items.length + 1 ? picks.length - 1 : 0, [i, setI] = useState(at), c = b.items[i], mine = picks[i], end = i >= b.items.length;
  const right = (x: Case, p?: keyof typeof say) => p === x.truth || (x.truth === 'stop' && p === 'check'), bad = b.items.filter((x) => x.truth === 'stop'), good = b.items.filter((x) => x.truth === 'go'), of = (x: Case) => picks[b.items.indexOf(x)];
  const caught = bad.filter((x) => of(x) !== 'go').length, hurt = good.filter((x) => of(x) === 'stop').length;
  return (
    <div className="sb-cases"><p className="no-print max-w-2xl"><T>{b.intro}</T></p>
      <div className="no-print sb-case" aria-live="polite">{end ? <div className="grid gap-4"><h4 className="font-display text-2xl">نتيجتك</h4><dl className="sb-score"><div><dt>احتيال لم يمرّ</dt><dd>{caught} من {bad.length}</dd></div><div><dt>طلب سليم عطّلته</dt><dd>{hurt} من {good.length}</dd></div></dl>
          <p>{caught === bad.length && !hurt ? 'أحسنت التمييز في الجهتين: لم يمرّ احتيال، ولم يتعطل طلب سليم.' : hurt ? 'أوقفت طلبًا سليمًا. والشك في كل شيء خسارة أيضًا، ولهذا نقيس الجهتين معًا.' : 'مرّ عليك احتيال. راجع الأسئلة الثلاثة في الحالة التي نفّذتها.'}</p><button className="btn w-fit" onClick={() => { setPicks([]); setI(0); }}>أعد التجربة</button></div>
        : <><p className="text-sm font-medium">الحالة {i + 1} من {b.items.length}</p><div className="sb-msg"><p className="text-sm">{c.via}، {c.from}</p><p className="mt-1 text-lg">{c.text}</p></div>
          <div role="group" aria-label="قرارك" className="flex flex-wrap gap-2">{(Object.keys(say) as (keyof typeof say)[]).map((k) => <button key={k} className="sb-pick" aria-pressed={mine === k} disabled={!!mine} onClick={() => { const n = [...picks]; n[i] = k; setPicks(n); }}>{say[k]}</button>)}</div>
          {mine && <div className="grid gap-3"><p className={`rounded-2xl px-4 py-3 font-medium ${right(c, mine) ? 'bg-[#d5ece8] text-[#0a4540]' : 'bg-[#f9e4bf] text-[#5f3805]'}`}>{right(c, mine) ? 'قرار سليم.' : 'راجع قرارك.'} {c.lesson}</p><ol className="grid gap-2">{c.checks.map(([q, ok, a]) => <li key={q} className="flex gap-3"><span className={`sb-mark ${ok ? 'sb-ok' : 'sb-no'}`}>{ok ? 'نعم' : 'لا'}</span><span><strong className="font-semibold">{q}</strong> {a}</span></li>)}</ol><button className="btn w-fit" onClick={() => setI(i + 1)}>{i + 1 === b.items.length ? 'أرني نتيجتي' : 'الحالة التالية'}</button></div>}</>}</div>
      <ol className="sb-paper">{b.items.map((x, n) => <li key={x.text}><strong>الحالة {n + 1}. {x.via}، {x.from}:</strong> {x.text} <em>القرار السليم: {say[x.truth]}. {x.lesson}</em></li>)}</ol></div>
  );
}

function Score({ b }: { b: Extract<Block, { t: 'score' }> }) {
  const [w, setW] = useKept<Record<string, number>>('study-b-score', {}), val = (k: string) => w[k] ?? b.criteria.find((c) => c.k === k)!.w, sum = b.criteria.reduce((n, c) => n + val(c.k), 0) || 1;
  const list = b.items.map((x) => ({ ...x, p: (b.criteria.reduce((n, c) => n + val(c.k) * x.s[c.k], 0) / sum / 5) * 100 })).sort((x, y) => y.p - x.p);
  return <div className="my-6 grid gap-8 lg:grid-cols-[1fr_1.35fr] lg:gap-12"><div className="no-print"><h4 className="mb-2 font-display text-xl">وزن كل معيار عندك</h4>{b.criteria.map((c) => <label key={c.k} className="grid grid-cols-[1fr_auto] gap-x-3 border-t border-stone/15 py-2"><span>{c.name}</span><b className="tabular-nums">{val(c.k)}</b><input type="range" min={0} max={5} value={val(c.k)} onChange={(e) => setW({ ...w, [c.k]: Number(e.target.value) })} className="col-span-2 h-8 w-full accent-[#0b5fb0]" /></label>)}<p className="mt-2 text-sm">{b.note}</p>{Object.keys(w).length > 0 && <button className="link min-h-11" onClick={() => setW({})}>أعد أوزان الدراسة</button>}</div>
    <ol className="grid content-start gap-5">{list.map((x, i) => <li key={x.name}><p className="flex justify-between gap-3"><strong className="font-semibold">{i + 1}. {x.name}</strong><b className="tabular-nums">{fmt(x.p)}</b></p><span aria-hidden className="mt-1 block h-3 rounded bg-stone/8"><span className="block h-full rounded" style={{ width: `${x.p}%`, background: i ? '#8fb3d3' : ONE }} /></span><span className="mt-1 block"><T>{x.why}</T></span></li>)}</ol></div>;
}

/** Ninety days from a start the reader chooses, laid over the seasons that would swallow them. */
function Gates({ b }: { b: Extract<Block, { t: 'gates' }> }) {
  const [start, setStart] = useKept('study-b-start', b.start), t0 = Date.parse(start) || Date.parse(b.start), end = b.phases.at(-1)!.days, pos = (d: number) => ((d - t0) / DAY / end) * 100, clip = (x: number) => Math.max(0, Math.min(100, x)), now = pos(Date.now());
  const ev = b.events.map((e) => ({ ...e, a: Date.parse(e.from), z: Date.parse(e.to) + DAY })).filter((e) => e.z > t0 && e.a < t0 + end * DAY);
  const free = (from: number, to: number) => { let n = 0; for (let d = from; d < to; d++) { const x = t0 + d * DAY, day = new Date(x).getUTCDay(); if (day !== 5 && day !== 6 && !ev.some((e) => x >= e.a && x < e.z)) n++; } return n; };
  return <div className="my-6">
    <label className="no-print mb-4 flex flex-wrap items-center gap-3"><span className="font-medium">تاريخ البداية</span><input type="date" className="field w-48" value={start} min="2026-12-27" max="2027-12-31" onChange={(e) => { if (e.target.value) setStart(e.target.value); }} />{start !== b.start && <button className="link min-h-11" onClick={() => setStart(b.start)}>أعد التاريخ المقترح</button>}</label>
    <div className="st-line" role="img" aria-label={`البداية ${date(t0)}. ${b.phases.map((p) => `اليوم ${p.days}: ${date(t0 + p.days * DAY)}`).join('، ')}. ${ev.map((e) => `${e.name} من ${date(e.from)} إلى ${date(e.to)}`).join('، ')}`}>{ev.map((e) => <span key={e.name} className="st-fast" style={{ insetInlineStart: `${clip(pos(e.a))}%`, width: `${clip(pos(e.z)) - clip(pos(e.a))}%` }}>{e.z - e.a > end * DAY * 0.12 && <span>{e.name}</span>}</span>)}<span className="st-rail" />{[0, ...b.phases.map((p) => p.days)].map((d, i) => <span key={d} className={`st-stop ${i % 2 ? 'sb-low' : ''}`} style={{ insetInlineStart: `${(d / end) * 100}%` }}><i /><b>{d ? <><span className="sb-wide">اليوم </span>{d}</> : 'البداية'}</b><small>{date(t0 + d * DAY, { day: 'numeric', month: 'short' })}</small></span>)}{now > 0 && now < 100 && <span className="st-today" style={{ insetInlineStart: `${now}%` }} />}</div>
    <p className="mb-3" role="status">أيام العمل في هذه المدة: <strong>{free(0, end)}</strong>، بعد طرح {ev.map((e) => `${e.name} و`).join('')}العطلة الأسبوعية.</p>{ev.length > 0 && <ul className="sb-list">{ev.map((e) => <li key={e.name}><strong className="font-semibold">{e.name}:</strong> <T>{e.note}</T></li>)}</ul>}<p className="mb-6 text-sm"><T>{b.note}</T></p>
    <div className="st-phases sb-four">{b.phases.map((p, i) => { const from = b.phases[i - 1]?.days ?? 0; return <article key={p.days}><p className="font-medium text-gold">الأيام {from + 1} إلى {p.days}، وأيام العمل خارج المواسم: {free(from, p.days)}</p><h3 className="text-2xl">{p.name}</h3><p className="mb-4">{p.goal}</p><ul className="grid gap-1">{p.steps.map(([what, who, done], j) => <li key={what}><Tick id={`b-s${i}-${j}`}><strong className="font-medium">{what}</strong><span className="block text-sm">{who}. ينتهي بـ: {done}.</span></Tick></li>)}</ul><p className="mt-4 rounded-2xl bg-brand p-4 text-ivory"><strong className="block font-semibold text-lime">بوابة القرار</strong>{p.gate}</p></article>; })}</div></div>;
}

type Nums = Record<string, number>;
/** One year of the unit. The share is taken from what was collected (base 0) or from what is left after a closed list of direct costs (base 1). */
export function year(a: Nums, n = a.contracts) {
  const got = (a.price * a.collect) / 100, direct = a.deliver + a.coach + a.people * a.seat, rev = n * got, sell = (n * a.price * a.sell) / 100, dev = a.dev + a.devfee, base = a.base ? Math.max(0, rev - n * direct - dev) : rev, share = (base * a.share) / 100;
  const coach = (n * a.coach * a.mine) / 100, partner = coach + a.advice + a.devfee + share, firm = rev - n * direct - sell - dev - a.fixed - a.advice - share;
  return { rev, direct: n * direct, sell, dev, share, partner, firm, fixed: a.fixed + a.advice, got };
}
const many = (n: number) => (n === 1 ? 'عقد واحد' : n === 2 ? 'عقدين' : `${n} ${n > 2 && n < 11 ? 'عقود' : 'عقدًا'}`);
const even = (a: Nums) => { for (let n = 0; n <= 200; n++) if (year(a, n).firm >= 0) return n; return null; };
function Model({ b }: { b: Extract<Block, { t: 'model' }> }) {
  const [edits, setEdits] = useKept<Nums[]>('study-b-model', b.scenarios.map(() => ({}))), [at, setAt] = useState(1);
  const values = b.scenarios.map((_, s) => Object.fromEntries(b.inputs.map((i) => [i.k, edits[s]?.[i.k] ?? i.v[s]])) as Nums), a = values[at], o = year(a), need = even(a), changed = Object.keys(edits[at] ?? {}).length;
  const put = (k: string, v: number) => { const { [k]: _, ...rest } = edits[at] ?? {}; setEdits(b.scenarios.map((_, i) => (i === at ? (v === b.inputs.find((x) => x.k === k)!.v[at] ? rest : { ...rest, [k]: v }) : edits[i] ?? {}))); };
  const groups = [...new Set(b.inputs.map((i) => i.g))], one = year(a, 1), last = year(a, 0), per: [string, number, string][] = [['التنفيذ والمنصة والمدرّب', one.direct, COST], ['البيع', one.sell, '#8a8f80'], [`حصة ${b.names[1]}`, one.share - last.share, TWO], [`يبقى لـ${b.names[0]} قبل الثابت`, one.firm - last.firm, ONE]], left = per.at(-1)![1];
  return <div>
    <div className="st-scenes"><div role="group" aria-label="السيناريو" className="flex flex-wrap gap-2">{b.scenarios.map((s, i) => <button key={s.name} aria-pressed={i === at} onClick={() => setAt(i)}>{s.name}{!!Object.keys(edits[i] ?? {}).length && <span className="text-sm font-normal"> (معدّل)</span>}</button>)}</div>{changed > 0 && <button className="link min-h-11" onClick={() => setEdits(b.scenarios.map((_, i) => (i === at ? {} : edits[i] ?? {})))}>أعد أرقام الدراسة</button>}</div>
    <p className="mt-3 max-w-2xl">{b.scenarios[at].story}</p>
    <div className="st-model"><div className="st-out">
      <div role="status" className={`st-verdict st-${need === null ? 'bad' : o.firm < 0 ? 'warm' : 'good'}`}><p className="font-display text-2xl leading-snug sm:text-3xl">{need === null ? 'لا نقطة تعادل: كل عقد يزيد الخسارة أو لا يغطي الثابت' : `تتعادل ${b.names[0]} عند ${many(need)} في السنة`}</p><dl><div><dt>{b.names[0]}: {o.firm < 0 ? 'عجز السنة' : 'فائض السنة'}</dt><dd>{fmt(Math.abs(o.firm))} ر.س</dd></div><div><dt>{b.names[1]}: دخل السنة</dt><dd>{fmt(o.partner)} ر.س</dd></div><div><dt>المحصّل من {many(a.contracts)}</dt><dd>{fmt(o.rev)} ر.س</dd></div></dl></div>
      <figure className="st-fig"><figcaption><h3 className="text-2xl">أين يذهب ثمن العقد التالي؟</h3><p>العقد الواحد بعد سداد التطوير: {fmt(one.got)} ر.س محصّلة.</p></figcaption><div className="sb-split" role="img" aria-label={per.map(([l, v]) => `${l} ${fmt(v)}`).join('، ')}>{per.map(([l, v, c]) => v > 0 && <span key={l} style={{ flexGrow: v, background: c }} />)}</div><ul className="mt-3 grid gap-1">{per.map(([l, v, c]) => <li key={l} className="flex items-center gap-2"><i aria-hidden className="size-3.5 rounded" style={{ background: c }} /><span className="flex-1">{l}</span><b className="tabular-nums">{fmt(v)}</b><span className="w-12 text-end text-sm tabular-nums">{fmt((v / one.got) * 100)}%</span></li>)}</ul>{left < 0 && <p className="note note-warm mt-3">تكلفة العقد أكبر من ثمنه المحصّل.</p>}</figure>
      <Lines a={a} names={b.names} need={need} /></div>
      <div className="st-in"><h3 className="mb-1 text-2xl">الافتراضات</h3>{groups.map((g) => <fieldset key={g}><legend>{g}</legend>{b.inputs.filter((i) => i.g === g).map((i) => i.k === 'base' ? <div key={i.k} className="st-row"><span id="in-base">{i.label}</span><Chip tag={i.tag} /><div role="group" aria-labelledby="in-base" className="sb-toggle">{['المحصّل', 'الهامش بعد قائمة مغلقة'].map((x, n) => <button key={x} aria-pressed={a.base === n} onClick={() => put('base', n)}>{x}</button>)}</div><p><T>{i.why}</T></p></div>
        : <div key={i.k} className="st-row"><label htmlFor={`b-${i.k}`}>{i.label}</label><Chip tag={i.tag} /><span className="st-field"><Num id={`b-${i.k}`} value={a[i.k]} min={i.min} max={i.max} step={i.step} onChange={(v) => put(i.k, v)} /><span>{i.unit}</span></span><input type="range" aria-label={`${i.label}، شريط`} min={i.min} max={i.max} step={i.step} value={a[i.k]} onChange={(e) => put(i.k, Number(e.target.value))} /><p><T>{i.why}</T></p></div>)}</fieldset>)}<div className="st-mini" aria-hidden><span>{b.names[0]} <b>{fmt(o.firm)}</b></span><span>{b.names[1]} <b>{fmt(o.partner)}</b></span></div></div></div>
    <H3 note="الأرقام نفسها في السيناريو المختار، ويتغير ما كُتب في كل عرض وحده.">خمسة عروض على الطاولة</H3>
    <Table label="مقارنة العروض" head={['العرض', b.names[0], b.names[1], 'التعادل', 'متى يناسب']} rows={b.offers.map((x) => { const v = { ...a, ...x.patch }, r = year(v), n = even(v); return [x.name, <span className="sb-money">{fmt(r.firm)} ر.س</span>, <span className="sb-money">{fmt(r.partner)} ر.س</span>, n === null ? 'لا يوجد' : many(n), <T>{x.note}</T>]; })} />
    <H3>السيناريوهات الثلاثة</H3>
    <Table label="مقارنة السيناريوهات" className="sb-figs st-figs" head={['في السنة', ...b.scenarios.map((s) => s.name)]} rows={([['عقود', (_, v) => fmt(v.contracts)], ['المحصّل', (r) => fmt(r.rev)], ['تنفيذ مباشر', (r) => fmt(-r.direct)], ['بيع', (r) => fmt(-r.sell)], ['تطوير، مرة واحدة', (r) => fmt(-r.dev)], ['ثابت واستشارة', (r) => fmt(-r.fixed)], [`حصة ${b.names[1]}`, (r) => fmt(-r.share)], [`نتيجة ${b.names[0]}`, (r) => fmt(r.firm)], [`كل دخل ${b.names[1]}`, (r) => fmt(r.partner)], ['عقود التعادل', (_, v) => { const n = even(v); return n === null ? 'لا يوجد' : String(n); }]] as [string, (r: ReturnType<typeof year>, v: Nums) => string][]).map(([l, f]) => [l, ...values.map((v) => f(year(v), v))])} />
    <ul className="sb-list">{b.notes.map((n) => <li key={n}><T>{n}</T></li>)}</ul></div>;
}
/** Both sides on one drawing: what each has at the end of the year, by number of contracts. */
function Lines({ a, names, need }: { a: Nums; names: [string, string]; need: number | null }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(560), [pick, setPick] = useState<number | null>(null); useEffect(() => { const r = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width))); r.observe(box.current!); return () => r.disconnect(); }, []);
  const top = Math.max(6, Math.ceil(Math.max(a.contracts, need ?? 0) * 1.35)), pts = useMemo(() => Array.from({ length: top + 1 }, (_, n) => year(a, n)), [a, top]), hi = Math.max(...pts.map((p) => Math.max(p.firm, p.partner)), 1) * 1.1, lo = Math.min(0, ...pts.map((p) => p.firm)) * 1.08;
  const H = 290, L = 12, R = 64, A = 18, B = 44, x = (n: number) => w - R - (n / top) * (w - R - L), y = (v: number) => A + ((hi - v) / (hi - lo)) * (H - A - B), line = (k: 'firm' | 'partner') => pts.map((p, n) => `${n ? 'L' : 'M'}${x(n)} ${y(p[k])}`).join(''), at = Math.min(top, pick ?? a.contracts), p = pts[at], every = Math.ceil(top / 8), k = (v: number) => `${fmt(v / 1000)} ألف`;
  return <figure className="st-fig"><figcaption><h3 className="text-2xl">نتيجة الطرفين بحسب عدد العقود</h3></figcaption><p className="st-key"><span><i style={{ background: ONE }} />{names[0]}</span><span><i style={{ background: TWO }} />{names[1]}</span></p>
    <div ref={box} className="st-chart"><svg viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`عند ${many(a.contracts)}: ${names[0]} ${fmt(pts[Math.min(top, a.contracts)].firm)} ريالًا، و${names[1]} ${fmt(pts[Math.min(top, a.contracts)].partner)} ريالًا`} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPick(Math.round(Math.max(0, Math.min(1, (w - R - ((e.clientX - r.left) / r.width) * w) / (w - R - L))) * top)); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPick(null); }}>
      {[lo, 0, hi].filter((v, i) => i === 1 || Math.abs(v) > hi * 0.12).map((v) => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="#1a2016" strokeOpacity={v ? 0.1 : 0.4} /><text x={w - R + 8} y={y(v) + 5} direction="rtl" textAnchor="end" className="st-t">{v ? k(v) : '0'}</text></g>)}
      {pts.map((_, n) => n % every === 0 && <text key={n} x={x(n)} y={H - B + 22} textAnchor="middle" className="st-t">{n}</text>)}<text x={(w - R + L) / 2} y={H - 4} textAnchor="middle" className="st-t">عقود في السنة</text>
      <path d={line('firm')} stroke={ONE} strokeWidth="2.500" fill="none" strokeLinejoin="round" /><path d={line('partner')} stroke={TWO} strokeWidth="2.500" fill="none" strokeLinejoin="round" /><line x1={x(at)} x2={x(at)} y1={A} y2={H - B} stroke="#1a2016" strokeOpacity=".6" />{([['firm', ONE], ['partner', TWO]] as const).map(([q, c]) => <circle key={q} cx={x(at)} cy={y(p[q])} r="5.500" fill={c} stroke="#fbfcf6" strokeWidth="2" />)}</svg></div>
    <p>عند {many(at)}: {names[0]} <strong>{fmt(p.firm)} ر.س</strong>، و{names[1]} <strong>{fmt(p.partner)} ر.س</strong>.</p></figure>;
}
/** How many people a before-and-after test needs, with a comparison group, before its result means anything. */
function Sample({ b }: { b: Extract<Block, { t: 'sample' }> }) {
  const [v, set] = useKept('study-b-sample', { sd: b.sd, gain: b.gain, done: b.done }), need = Math.ceil(2 * ((1.96 + 0.84) * v.sd / v.gain) ** 2), ask = Math.ceil((need * 100) / v.done);
  const row = (k: 'sd' | 'gain' | 'done', label: string, min: number, max: number, unit: string) => <label className="grid grid-cols-[1fr_auto] gap-x-3 border-t border-stone/15 py-2"><span>{label}</span><b className="tabular-nums">{v[k]} {unit}</b><input type="range" min={min} max={max} value={v[k]} onChange={(e) => set({ ...v, [k]: Number(e.target.value) })} className="col-span-2 h-8 w-full accent-[#0b5fb0]" /></label>;
  return <div className="my-6 grid items-center gap-8 md:grid-cols-2"><div className="no-print">{row('gain', 'أصغر تحسن نريد أن نثق به', 5, 25, 'نقطة')}{row('sd', 'تفاوت الدرجات بين الناس (انحراف معياري)', 8, 30, 'نقطة')}{row('done', 'من يكمل الاختبار الأخير', 40, 100, '%')}</div><div className="rounded-3xl bg-brand p-6 text-ivory" role="status"><p>نحتاج في كل مجموعة</p><p className="font-display text-5xl font-light text-lime">{ask}</p><p className="mt-1">موظفًا يبدأ، ليبقى {need} حتى النهاية. ومجموعة مقارنة بالعدد نفسه.</p></div><p className="text-sm md:col-span-2"><T>{b.note}</T></p></div>;
}
