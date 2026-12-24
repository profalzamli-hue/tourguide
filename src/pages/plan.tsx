import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Gate } from '../components/gate';
import { Narrow } from '../components/ui';
import { closePlan, usePlan, type Phase, type Plan } from '../plan';
import { go, href, useApp } from '../router';

const DAY = 86_400_000, week = 7 * DAY, ar = (d: number, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { ...o, timeZone: 'UTC' }).format(d);
const fmt = (x: number) => Math.round(x).toLocaleString('en-US');
const weeks = (n: number) => (n >= 3 && n <= 10 ? `${n} أسابيع` : `${n} أسبوعًا`);
const Data = createContext<Plan>(null!);
/** Marks a block once it has come into view, so its drawing starts when somebody is there to see it. */
function Seen({ children, className = '', as: As = 'div', id }: { children: ReactNode; className?: string; as?: 'div' | 'section'; id?: string }) {
  const box = useRef<HTMLDivElement>(null), [on, setOn] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); o.disconnect(); } }, { threshold: 0.12 }); o.observe(box.current!); return () => o.disconnect(); }, []);
  return <As ref={box as never} id={id} className={`${className} ${on ? 'seen' : ''}`}>{children}</As>;
}
const saved = (): string[] => { try { return JSON.parse(localStorage.getItem('plan-ticks') ?? '[]'); } catch { return []; } };
function useTicks() {
  const [ticks, set] = useState(saved);
  return { has: (k: string) => ticks.includes(k), flip: (k: string) => { const n = ticks.includes(k) ? ticks.filter((x) => x !== k) : [...ticks, k]; set(n); try { localStorage.setItem('plan-ticks', JSON.stringify(n)); } catch { /* this visit only */ } } };
}
type Ticks = ReturnType<typeof useTicks>;
function Src({ of }: { of: number[] }) { const { sources } = useContext(Data); return <>{of.map((n) => { const s = sources.find((x) => x.n === n); return s && <a key={n} href={s.url} target="_blank" rel="noreferrer" aria-label={`المصدر ${n}: ${s.title}`} title={s.title} className="ms-1 inline-grid min-h-6 min-w-6 place-items-center rounded-full border border-current/40 px-1 align-middle text-xs no-underline hover:border-current">{n}</a>; })}</>; }
const cited = (text: string) => { const [, body, n] = /^(.*?)\s*(?:\[(\d+)\])?$/s.exec(text)!; return <>{body}{n && <Src of={[Number(n)]} />}</>; };
function Head({ title, children }: { title: string; children?: ReactNode }) { return <div className="mb-6 max-w-3xl"><h2 className="text-3xl font-light sm:text-5xl">{title}</h2>{children && <p className="mt-2 text-lg">{children}</p>}</div>; }

export function PlanPage() {
  const { locale } = useApp(), plan = usePlan();
  if (!plan) return <><Narrow><h1 className="text-4xl">إدارة المشروع</h1><p className="mt-2">هذه الصفحة لفريق المشروع.</p></Narrow><Gate onClose={() => { if (location.hash.includes('/plan')) go(href(locale, '')); }} /></>;
  return <Data value={plan}><Board plan={plan} /></Data>;
}
const parts: [string, string][] = [['insights', 'ما يغيّر القرار'], ['model', 'كيف نعمل'], ['phases', 'المراحل'], ['time', 'الجدول'], ['money', 'اقتصاد الرحلة'], ['others', 'المنصات'], ['needs', 'حاجات السائح'], ['risks', 'المخاطر'], ['rules', 'الأنظمة'], ['who', 'الأدوار'], ['sources', 'المصادر']];
function Board({ plan }: { plan: Plan }) {
  const ticks = useTicks(), start = Date.parse(plan.start), now = Date.now();
  const spans = plan.phases.reduce<{ from: number; to: number }[]>((a, p) => { const from = a.at(-1)?.to ?? start; return [...a, { from, to: from + p.weeks * week }]; }, []);
  const live = Math.max(0, spans.findIndex((s) => now < s.to)), [at, setAt] = useState(live), first = plan.phases[live], keys = first.gate.map((_, i) => `g${live}-${i}`), done = keys.filter(ticks.has).length;
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView();
  return (
    <div lang="ar" dir="rtl" className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-3 px-3 pt-4 pb-3 sm:gap-4">
      <section className="plan-hero relative isolate overflow-hidden rounded-[1.75rem] bg-brand p-6 text-ivory sm:p-12">
        <svg aria-hidden viewBox="0 0 1200 400" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 -z-10 h-2/3 w-full"><path d="M0 400V250L150 170 260 230 420 90 560 210 700 130 860 240 1010 120 1200 230V400Z" fill="#0c514b" /><path d="M0 400V320L200 240 330 300 520 190 690 300 850 220 1000 300 1200 210V400Z" fill="#052c29" /></svg>
        <div className="flex flex-wrap items-start justify-between gap-4"><h1 className="max-w-3xl text-4xl leading-tight text-ivory! sm:text-6xl">{plan.title}</h1><button className="min-h-11 rounded-full border border-ivory/50 px-5 hover:bg-white/10" onClick={closePlan}>أقفل الصفحة</button></div>
        <p className="mt-4 max-w-2xl text-lg">{plan.lead}</p>
        <dl className="mt-9 grid gap-3 sm:grid-cols-3">{[
          ['المرحلة الآن', first.name, now < start ? `تبدأ ${ar(start)}` : `المرحلة ${live + 1} من ${plan.phases.length}`],
          ['حتى بوابتها', `${fmt(Math.max(0, Math.ceil((spans[live].to - now) / DAY)))} يومًا`, `الموعد المقدّر ${ar(spans[live].to)}`],
          ['شروط العبور', `${done} من ${keys.length}`, 'علّمها في قسم المراحل']].map(([k, v, n]) => <div key={k} className="rounded-2xl bg-black/25 p-5"><dt>{k}</dt><dd className="mt-1 font-display text-3xl font-light text-lime">{v}</dd><dd className="text-sm">{n}</dd></div>)}</dl>
        <p className="mt-8 max-w-3xl border-s-3 border-lime ps-5 font-display text-xl leading-relaxed sm:text-2xl">{plan.thesis}</p>
      </section>
      <nav aria-label="أقسام الخطة" className="tabs mx-auto">{parts.map(([id, name]) => <button key={id} onClick={() => jump(id)} className="min-h-11 flex-none rounded-full px-4 hover:bg-white">{name}</button>)}</nav>

      <Seen as="section" id="insights" className="pt-6"><Head title="خمس نتائج تغيّر القرار" /><ol className="grid gap-3 sm:gap-4 md:grid-cols-6">{plan.insights.map((x, i) => <li key={x.title} className={`rise panel grid content-between gap-5 p-6 sm:p-7 ${i < 2 ? 'md:col-span-3' : 'md:col-span-2'}`} style={{ '--i': i } as never}><div><p aria-hidden dir="ltr" className="text-end font-display text-5xl font-light text-brand">{x.n}</p><h3 className="mt-3 text-xl sm:text-2xl">{x.title}</h3><p className="mt-2">{x.text}<Src of={x.src} /></p></div><p className="note"><strong className="font-semibold">القرار:</strong> {x.do}</p></li>)}</ol></Seen>

      <Model plan={plan} />
      <Phases plan={plan} spans={spans} at={at} setAt={setAt} ticks={ticks} live={live} />
      <Time plan={plan} spans={spans} now={now} pick={(i) => { setAt(i); jump('phases'); }} />
      <Money plan={plan} />
      <Others plan={plan} />
      <Needs plan={plan} />
      <Risks plan={plan} />
      <section id="rules" className="panel p-5 sm:p-10"><Head title="الأنظمة والتراخيص">ما يبدو لازمًا للمنصة. يؤكده محامٍ ومحاسب.</Head><ul className="grid gap-x-10 md:grid-cols-2">{plan.rules.map((r) => <li key={r.name} className="border-t border-stone/15 py-4"><h3 className="text-lg font-medium">{r.name}</h3><p className="text-sm text-stone/80">{r.who}</p><p className="mt-1">{r.need}<Src of={r.src} /></p></li>)}</ul>
        <h3 className="mt-8 mb-3 text-2xl">ثمانية أسئلة للمحامي والمحاسب</h3><p className="mb-3">علّم ما أُجيب عنه كتابة.</p><Ticked items={plan.questions} prefix="q" ticks={ticks} /></section>
      <Who plan={plan} />
      <section id="sources" className="panel p-5 sm:p-10"><Head title="المصادر وما لم يُحسم" /><h3 className="mb-2 text-xl">لم يُحسم بعد</h3><ul className="mb-7 grid gap-2">{plan.open.map((x) => <li key={x} className="note note-warm">{x}</li>)}</ul><h3 className="mb-2 text-xl">المصادر</h3><ol className="grid gap-x-10 md:grid-cols-2">{plan.sources.map((s) => <li key={s.n} className="flex gap-3 border-t border-stone/12 py-1.5"><span className="w-6 shrink-0 pt-2 text-center text-sm">{s.n}</span><a className="link grid min-h-11 content-center" href={s.url} target="_blank" rel="noreferrer">{s.title}<span className="text-sm font-normal">{s.date}</span></a></li>)}</ol><p className="mt-6 text-sm">{plan.method} آخر تحديث: {ar(Date.parse(plan.updated))}.</p></section>
    </div>
  );
}
function Ticked({ items, prefix, ticks }: { items: string[]; prefix: string; ticks: Ticks }) {
  return <ul className="grid gap-1">{items.map((x, i) => { const k = `${prefix}-${i}`; return <li key={k}><label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl px-2 py-2 hover:bg-white"><input type="checkbox" checked={ticks.has(k)} onChange={() => ticks.flip(k)} className="mt-1 size-5 shrink-0 accent-[#073f3b]" /><span className={ticks.has(k) ? 'text-stone/75 line-through' : ''}>{x}</span></label></li>; })}</ul>;
}

/** Traveller, Sabr, guide: three things travel between them, one at a time. */
function Model({ plan }: { plan: Plan }) {
  const [k, setK] = useState<'money' | 'trust' | 'info'>('money'), names = { money: 'المال', trust: 'الثقة', info: 'المعلومة' }, who = ['السائح', 'سبر', 'المرشد'], back = k !== 'money';
  return (
    <Seen as="section" id="model" className="panel-dark p-5 sm:p-10"><Head title="كيف تعمل الشركة الوسيطة؟">اختر ما ينتقل بين الأطراف، وشاهد طريقه.</Head>
      <div role="group" aria-label="ما الذي ينتقل؟" className="mb-8 flex flex-wrap gap-2">{(Object.keys(names) as (keyof typeof names)[]).map((x) => <button key={x} aria-pressed={k === x} onClick={() => setK(x)} className="min-h-11 rounded-full border border-ivory/50 px-5 aria-pressed:border-lime aria-pressed:bg-lime aria-pressed:font-semibold aria-pressed:text-stone">{names[x]}</button>)}</div>
      <ol key={k} className="grid gap-0 md:grid-cols-[1fr_5rem_1fr_5rem_1fr] md:items-center">{who.map((w, i) => [i > 0 && <li key={`${w}-`} aria-hidden className={`wire ${back ? 'wire-both' : ''}`}><i /><i /><i /></li>, <li key={w} className={`grid gap-1 rounded-3xl p-5 text-center md:min-h-44 md:content-center ${i === 1 ? 'bg-lime text-stone' : 'border border-ivory/40'}`}><strong className="font-display text-2xl font-normal">{w}</strong><span>{plan.flow[k][i]}</span></li>])}</ol>
    </Seen>
  );
}

const camps: [number, number][] = [[7, 84], [24, 66], [41, 71], [58, 45], [76, 33], [92, 14]];
function Phases({ plan, spans, at, setAt, ticks, live }: { plan: Plan; spans: { from: number; to: number }[]; at: number; setAt: (i: number) => void; ticks: Ticks; live: number }) {
  const p: Phase = plan.phases[at], box = 'rounded-3xl bg-white/70 p-5 sm:p-6', line = camps.map(([x, y]) => `${1000 - x * 10} ${y * 4}`).join('L');
  return (
    <Seen as="section" id="phases" className="pt-6"><Head title="ست مراحل إلى القمة">اضغط على مخيم لترى ما تحتاجه مرحلته. لا نغادر مخيمًا قبل شروط العبور.</Head>
      <div className="panel overflow-hidden"><div className="relative h-72 bg-linear-to-b from-[#cfe3e6] to-[#eef1dc] sm:h-96">
        <svg aria-hidden viewBox="0 0 1000 400" preserveAspectRatio="none" className="absolute inset-0 size-full"><path d="M0 400V20L80 56 160 110 240 130 330 150 420 180 505 200 590 284 680 262 760 264 850 320 930 336 1000 370V400Z" fill="#9dbb93" /><path d="M0 400V130L120 190 260 235 420 285 560 345 700 330 850 380 1000 395V400Z" fill="#5f8a62" /><path d="M0 400V250L200 300 380 350 600 392 1000 400Z" fill="#2f5b45" />
          <path className="trail" d={`M${line}`} fill="none" stroke="#073f3b" strokeWidth="4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>
        {plan.phases.map((x, i) => <button key={x.name} onClick={() => setAt(i)} aria-pressed={i === at} style={{ right: `${camps[i][0]}%`, top: `${camps[i][1]}%`, '--i': i } as never} className="camp group absolute grid size-12 translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-3 border-ivory bg-brand font-display text-xl text-ivory shadow-lg aria-pressed:bg-lime aria-pressed:text-stone sm:size-14">{i + 1}<span className="sr-only">: {x.name}</span>{i === live && <span aria-hidden className="pulse absolute -inset-1.5 rounded-full border-3 border-gold" />}
          <span aria-hidden className={`absolute top-full mt-1.5 rounded-full bg-ivory px-2.5 text-sm whitespace-nowrap text-stone ${i === at ? '' : 'hidden sm:block'} ${i === 5 ? 'left-0' : i === 0 ? 'right-0' : ''}`}>{x.short}</span></button>)}
      </div>
      <div key={at} className="appear grid gap-6 p-5 sm:p-9" aria-live="polite"><div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3"><div><h3 className="text-3xl sm:text-4xl">{at + 1}. {p.name}</h3><p className="mt-1 max-w-2xl text-lg">{p.goal}</p></div><p className="dot">{weeks(p.weeks)} تقديرًا: {ar(spans[at].from, { day: 'numeric', month: 'long' })} إلى {ar(spans[at].to)}</p></div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-stone/15 py-5 md:grid-cols-4">{p.kpis.map(([n, l]) => <div key={l} className="flex flex-col-reverse justify-end"><dt>{l}</dt><dd className="font-display text-2xl font-light text-brand sm:text-3xl">{n}</dd></div>)}</dl>
        <div><h4 className="mb-3 font-display text-2xl">ما تحتاجه المرحلة</h4><div className="grid gap-3 md:grid-cols-2">
          <div className={box}><h5 className="mb-3 font-medium">الناس</h5><ul className="grid gap-2.5">{p.people.map(([n, f]) => <li key={n} className="flex items-center justify-between gap-4"><span>{n}</span><span className="flex items-center gap-2 text-sm"><span aria-hidden className="flex">{f ? Array.from({ length: Math.ceil(f) }, (_, i) => <Person key={i} fill={Math.min(1, f - i)} />) : <Person fill={0} />}</span>{f ? (f === 1 ? 'متفرغ' : f < 1 ? `${f * 100}% من وقته` : `${f} متفرغين`) : 'بالمهمة'}</span></li>)}</ul></div>
          <div className={box}><h5 className="mb-3 font-medium">الميزانية</h5><dl className="grid gap-3">{p.budget.map(([k, v]) => <div key={k}><dt className="text-sm text-stone/80">{k}</dt><dd>{cited(v)}</dd></div>)}</dl></div>
          <div className={box}><h5 className="mb-3 font-medium">التقنية</h5><List items={p.tech} /></div><div className={box}><h5 className="mb-3 font-medium">النظام</h5><List items={p.legal} /></div></div></div>
        <div className="grid gap-6 md:grid-cols-2"><div><h4 className="mb-3 font-display text-2xl">ما ينتج عنها</h4><List items={p.deliver} /></div><div><h4 className="mb-3 font-display text-2xl">أبرز المخاطر</h4><dl className="grid gap-3">{p.risks.map(([r, a]) => <div key={r}><dt className="font-medium">{r}</dt><dd>{a}</dd></div>)}</dl></div></div>
        <div className="grid gap-3 md:grid-cols-2"><div className={box}><h4 className="mb-1 font-display text-2xl">أول خمسة أفعال</h4><Ticked items={p.first} prefix={`a${at}`} ticks={ticks} /></div><div className="rounded-3xl border-2 border-gold p-5 sm:p-6"><h4 className="mb-1 font-display text-2xl">شروط العبور</h4><Ticked items={p.gate} prefix={`g${at}`} ticks={ticks} /></div></div>
        <p className="text-sm">تُحفظ العلامات على هذا الجهاز وحده.</p>
        <div className="flex justify-between gap-3">{at > 0 ? <button className="btn btn-line" onClick={() => setAt(at - 1)}>المرحلة السابقة</button> : <span />}{at < 5 && <button className="btn" onClick={() => setAt(at + 1)}>المرحلة التالية</button>}</div>
      </div></div>
    </Seen>
  );
}
const List = ({ items }: { items: string[] }) => <ul className="grid list-disc gap-1.5 ps-5 marker:text-gold">{items.map((x) => <li key={x}>{cited(x)}</li>)}</ul>;
function Person({ fill }: { fill: number }) { const id = useId(); return <svg viewBox="0 0 20 24" className="h-6 w-5"><defs><clipPath id={id}><rect y={24 - 24 * fill} width="20" height="24" /></clipPath></defs>{[['#c9d2c4', ''], ['#073f3b', `url(#${id})`]].map(([c, clip]) => <g key={c} fill={c} clipPath={clip || undefined}><circle cx="10" cy="6" r="4.5" /><path d="M2 23c0-7 3-10.500 8-10.500S18 16 18 23Z" /></g>)}</svg>; }

function Time({ plan, spans, now, pick }: { plan: Plan; spans: { from: number; to: number }[]; now: number; pick: (i: number) => void }) {
  const a = spans[0].from, z = spans.at(-1)!.to, pos = (d: number) => Math.min(100, Math.max(0, ((d - a) / (z - a)) * 100)), summers = [2027, 2028].map((y) => [Date.UTC(y, 5, 1), Date.UTC(y, 8, 1)]), quarters: number[] = [];
  for (let d = new Date(Date.UTC(2027, 0, 1)); d.getTime() < z; d.setUTCMonth(d.getUTCMonth() + 3)) quarters.push(d.getTime());
  return (
    <Seen as="section" id="time" className="panel p-5 sm:p-10"><Head title="الجدول الزمني">المدد تقديرات. الشريط المظلل موسم الصيف في عسير.</Head>
      <div className="relative pt-8 pb-2">{quarters.map((q) => <span key={q} className="absolute inset-y-0 border-s border-stone/15 ps-1.5 text-xs whitespace-nowrap max-sm:nth-[even]:text-transparent" style={{ insetInlineStart: `${pos(q)}%` }}>{ar(q, { month: 'short', year: '2-digit' })}</span>)}
        {summers.map(([f, t]) => <span key={f} aria-hidden className="absolute top-6 bottom-0 bg-[#e9c46a]/25" style={{ insetInlineStart: `${pos(f)}%`, width: `${pos(t) - pos(f)}%` }} />)}
        <ol className="relative grid gap-2.5">{plan.phases.map((p, i) => { const w = pos(spans[i].to) - pos(spans[i].from), late = pos(spans[i].from) > 55; return <li key={p.name} className="relative h-11"><button onClick={() => pick(i)} className="bar-in absolute inset-y-0 rounded-lg bg-brand hover:bg-[#0c5a54]" style={{ insetInlineStart: `${pos(spans[i].from)}%`, width: `calc(${w}% - 2px)`, '--i': i } as never} aria-label={`${p.name}: ${ar(spans[i].from)} إلى ${ar(spans[i].to)}، ${weeks(p.weeks)}`} /><span aria-hidden className="pointer-events-none absolute inset-y-0 grid content-center px-2 text-sm font-medium whitespace-nowrap" style={late ? { insetInlineEnd: `${100 - pos(spans[i].from)}%` } : { insetInlineStart: `${pos(spans[i].to)}%` }}>{p.name}، {weeks(p.weeks)}</span></li>; })}</ol>
        {now > a && now < z && <span aria-hidden className="absolute inset-y-6 border-s-2 border-gold" style={{ insetInlineStart: `${pos(now)}%` }} />}</div>
      <h3 className="mt-9 mb-1 text-2xl">المسار الحرج</h3><p className="mb-4">تأخر أسبوع في أي حلقة يؤخر الإطلاق أسبوعًا. أما تأخر شاشة جديدة فلا يؤخره.</p>
      <ol className="chain flex flex-wrap gap-y-3">{plan.critical.map((c, i) => <li key={c} style={{ '--i': i } as never} className="flex items-center"><span className="rounded-full bg-brand px-4 py-2 text-ivory">{c}</span>{i < plan.critical.length - 1 && <span aria-hidden className="h-0.5 w-5 bg-gold" />}</li>)}</ol>
    </Seen>
  );
}

const tones = { guide: '#00897b', us: '#c06a12', tax: '#3f74c9', fee: '#a8418f' };
function Money({ plan }: { plan: Plan }) {
  const e = plan.economics, [v, set] = useState({ price: e.price, take: e.take, fee: e.fee, trips: e.trips, fixed: e.fixed }), [deemed, setDeemed] = useState(false);
  const commission = (v.price * v.take) / 100, tax = ((deemed ? v.price : commission) * 15) / 115, fee = (v.price * v.fee) / 100, us = commission - tax - fee, guide = v.price - commission, month = us * v.trips - v.fixed, need = us > 0 ? Math.ceil(v.fixed / us) : 0;
  const split = [['guide', 'المرشد', guide], ['us', 'سبر', Math.max(0, us)], ['tax', 'الضريبة', tax], ['fee', 'رسوم الدفع', fee]] as const, sum = split.reduce((a, x) => a + x[2], 0);
  const slider = (k: keyof typeof v, label: string, min: number, max: number, step: number, unit: string) => <label className="grid gap-1"><span className="flex justify-between gap-3"><span>{label}</span><output className="font-semibold"><bdi>{v[k].toLocaleString('en-US')}</bdi> {unit}</output></span><input type="range" min={min} max={max} step={step} value={v[k]} onChange={(x) => set({ ...v, [k]: Number(x.target.value) })} className="h-8 w-full accent-[#073f3b]" /></label>;
  return (
    <Seen as="section" id="money" className="panel p-5 sm:p-10"><Head title="كم يبقى لنا من الرحلة؟">حرّك الأرقام، وشاهد أثر الضريبة والعمولة فورًا.</Head>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-9 lg:grid-cols-[1fr_1.3fr]"><div className="grid content-start gap-4">{slider('price', 'سعر الرحلة شامل الضريبة', 100, 2000, 50, 'ر.س')}{slider('take', 'العمولة', 5, 35, 1, '%')}{slider('fee', 'رسوم الدفع', 0, 5, 0.5, '%')}{slider('trips', 'الرحلات في الشهر', 10, 1500, 10, 'رحلة')}{slider('fixed', 'تكاليف الشهر الثابتة', 5000, 200000, 5000, 'ر.س')}
        <fieldset className="grid gap-2"><legend className="mb-1">كيف تُعامل المنصة ضريبيًا؟</legend>{([[false, 'وسيط: الضريبة على العمولة'], [true, 'مورد مفترض: الضريبة على السعر كله']] as const).map(([x, l]) => <label key={l} className="choice cursor-pointer"><input type="radio" name="deemed" checked={deemed === x} onChange={() => setDeemed(x)} />{l}</label>)}</fieldset></div>
        <div className="grid content-start gap-7"><div role="img" aria-label={split.map(([, n, x]) => `${n} ${fmt(x)} ريال`).join('، ')} className="flex h-20 gap-0.5 overflow-hidden rounded-xl">{split.map(([k, n, x]) => <span key={k} title={`${n}: ${fmt(x)} ر.س`} className="slice" style={{ width: `${(x / sum) * 100}%`, background: tones[k] }} />)}</div>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">{split.map(([k, n, x]) => <div key={k}><dt className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-sm" style={{ background: tones[k] }} />{n}</dt><dd className="font-display text-2xl font-light">{k === 'us' ? fmt(us) : fmt(x)} <span className="text-sm">ر.س</span></dd></div>)}</dl>
          <div className={`note ${month >= 0 ? '' : 'note-warm'}`} role="status"><p className="font-display text-2xl">{month >= 0 ? `فائض الشهر ${fmt(month)} ر.س` : `عجز الشهر ${fmt(-month)} ر.س`}</p><p>{us > 0 ? `نقطة التعادل: ${fmt(need)} رحلة في الشهر.` : 'كل رحلة خاسرة بهذه الأرقام، ولا تعوّضها الكثرة.'}</p></div>
          <p>{plan.scale}</p><p className="text-sm">{e.note}</p></div></div>
    </Seen>
  );
}

function Others({ plan }: { plan: Plan }) {
  const max = 45;
  return (
    <Seen as="section" id="others" className="panel p-5 sm:p-10"><Head title="ماذا يأخذ الوسطاء؟">نسبة العمولة من سعر الرحلة بحسب ما نُشر، ومقترحنا للاختبار.</Head>
      <ul className="grid gap-5">{plan.platforms.map((x, i) => { const one = x.lo === x.hi; return <li key={x.name} className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:items-center sm:gap-5"><span className={x.us ? 'font-semibold' : ''}><bdi>{x.name}</bdi><span className="block text-sm font-normal text-stone/80">{x.tag}<Src of={x.src} /></span></span>
        <span className="relative block h-9 rounded-lg bg-stone/6"><span aria-hidden className="bar-in absolute inset-y-2 rounded" style={{ insetInlineStart: `${(x.lo / max) * 100}%`, width: one ? '12px' : `${((x.hi - x.lo) / max) * 100}%`, background: x.us ? tones.us : '#5d7f7b', '--i': i } as never} /><span className="absolute inset-y-0 grid content-center px-2 text-sm font-medium" style={{ insetInlineStart: `calc(${(x.hi / max) * 100}% + ${one ? 12 : 0}px)` }}><bdi dir="ltr" className="whitespace-nowrap">{one ? `${x.lo}%` : `${x.lo}–${x.hi}%`}</bdi></span></span></li>; })}</ul>
      <div tabIndex={0} role="region" aria-label="مقارنة المنصات" className="mt-8 overflow-x-auto"><table className="w-full min-w-[40rem] text-start"><thead><tr className="border-b border-stone/30">{['المنصة', 'متى يستلم المزوّد؟', 'الإلغاء', 'الدرس لنا'].map((h) => <th key={h} scope="col" className="py-2 pe-4 text-start font-medium">{h}</th>)}</tr></thead><tbody>{plan.platforms.map((x) => <tr key={x.name} className="border-b border-stone/12 align-top"><th scope="row" className="py-3 pe-4 text-start font-medium"><bdi>{x.name}</bdi></th><td className="py-3 pe-4">{x.payout}</td><td className="py-3 pe-4">{x.cancel}</td><td className="py-3">{x.lesson}</td></tr>)}</tbody></table></div><p className="mt-4 text-sm">{plan.gaps}</p>
    </Seen>
  );
}

const states = { done: ['موجود في التطبيق', 'M5 12.500l4.500 4.500L19 7.500', '#1d6b3a'], part: ['موجود جزئيًا', 'M5 12h14', '#8a5a00'], todo: ['لم يُبنَ بعد', 'M7 7l10 10M17 7L7 17', '#9c2f1b'] } as const;
function Needs({ plan }: { plan: Plan }) {
  const count = (s: string) => plan.needs.filter((n) => n.state === s).length;
  return (
    <Seen as="section" id="needs" className="panel p-5 sm:p-10"><Head title="حاجات السائح، وأين التطبيق منها" /><dl className="mb-8 grid gap-6 sm:grid-cols-3">{plan.market.map(([n, l, s]) => <div key={l} className="flex flex-col-reverse justify-end"><dt>{l}{!!s && <Src of={[s]} />}</dt><dd className="font-display text-4xl font-light text-brand">{n}</dd></div>)}</dl>
      <p className="mb-4 flex flex-wrap gap-x-6 gap-y-1">{(['done', 'part', 'todo'] as const).map((s) => <span key={s} className="flex items-center gap-2"><State s={s} />{states[s][0]}: {count(s)}</span>)}</p>
      <ul className="grid gap-x-10 md:grid-cols-2">{plan.needs.map((n, i) => <li key={n.need} className="rise flex gap-4 border-t border-stone/15 py-4" style={{ '--i': i } as never}><State s={n.state} /><div><h3 className="text-lg font-medium">«{n.need}»</h3><p>{n.answer}</p><span className="sr-only">{states[n.state][0]}</span></div></li>)}</ul><p className="text-sm">الحاجات من خبرة عامة بالإرشاد، وتُراجع بعد 15 مقابلة مع سياح.</p></Seen>
  );
}
const State = ({ s }: { s: keyof typeof states }) => <svg aria-hidden viewBox="0 0 24 24" className="size-7 shrink-0 rounded-full p-1.5" style={{ background: states[s][2] }} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d={states[s][1]} /></svg>;

function Risks({ plan }: { plan: Plan }) {
  const [on, setOn] = useState(1), r = plan.risks[on], words = ['', 'ضعيف', 'متوسط', 'عالٍ'], tint = ['', '', '#eef0dc', '#f3e2b3', '#f0cf8d', '#eab072', '#e08e62'];
  return (
    <Seen as="section" id="risks" className="panel p-5 sm:p-10"><Head title="خريطة المخاطر">اضغط على رقم لترى الاستجابة. كلما اقترب من الزاوية العليا اليسرى زاد خطره.</Head>
      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-center"><div className="grid grid-cols-[auto_1fr] gap-2"><span className="grid place-items-center text-sm [writing-mode:vertical-rl]">الاحتمال</span><div className="grid grid-cols-3 gap-1">{[3, 2, 1].flatMap((p) => [1, 2, 3].map((i) => <div key={`${p}${i}`} className="flex min-h-24 flex-wrap content-center justify-center gap-1.5 rounded-xl p-2 sm:min-h-28" style={{ background: tint[p + i] }}>{plan.risks.map((x, n) => x.p === p && x.i === i && <button key={x.name} aria-pressed={n === on} aria-label={`${n + 1}: ${x.name}`} onClick={() => setOn(n)} className="camp grid size-11 place-items-center rounded-full bg-brand font-medium text-ivory aria-pressed:bg-ivory aria-pressed:text-stone aria-pressed:outline-3 aria-pressed:outline-brand" style={{ '--i': n } as never}>{n + 1}</button>)}</div>))}</div><span /><span className="text-center text-sm">الأثر</span></div>
        <div key={on} className="appear" aria-live="polite"><p className="font-display text-6xl font-light text-brand">{on + 1}</p><h3 className="text-2xl">{r.name}</h3><p className="mt-1 text-sm">الاحتمال {words[r.p]}، والأثر {words[r.i]}</p><p className="note mt-4"><strong className="font-semibold">الاستجابة:</strong> {r.do}</p><p className="mt-3">المسؤول: {r.who}</p></div></div>
    </Seen>
  );
}

function Who({ plan }: { plan: Plan }) {
  const means: Record<string, string> = { R: 'ينفّذ', A: 'يُحاسَب', C: 'يُستشار', I: 'يُبلَّغ', 'A/R': 'ينفّذ ويُحاسَب' };
  return (
    <section id="who" className="panel p-5 sm:p-10"><Head title="من يقرر؟">لكل قرار شخص واحد يُحاسَب عنه.</Head>
      <div tabIndex={0} role="region" aria-label="جدول المسؤوليات" className="overflow-x-auto"><table className="w-full min-w-[44rem]"><thead><tr className="border-b border-stone/30"><th scope="col" className="py-2 text-start font-medium">القرار</th>{plan.raci.roles.map((r) => <th key={r} scope="col" className="px-2 py-2 font-medium">{r}</th>)}</tr></thead><tbody>{plan.raci.rows.map(([d, ...c]) => <tr key={d} className="border-b border-stone/12"><th scope="row" className="py-2.5 pe-3 text-start font-normal">{d}</th>{c.map((x, i) => <td key={i} className="px-1 py-2 text-center"><span className={`inline-block rounded-full px-3 py-0.5 text-sm ${x.includes('A') ? 'bg-brand font-medium text-ivory' : x === 'R' ? 'bg-[#cfe0d8]' : ''}`}>{means[x]}</span></td>)}</tr>)}</tbody></table></div>
      <h3 className="mt-9 mb-4 text-2xl">أصحاب المصلحة</h3><ul className="grid gap-x-10 sm:grid-cols-2">{plan.stakeholders.map(([n, how, p, i]) => <li key={n} className="flex items-center justify-between gap-4 border-t border-stone/15 py-3"><span><span className="block font-medium">{n}</span><span className="text-sm">{how}</span></span><span className="grid shrink-0 gap-1 text-xs">{([['التأثير', p], ['الاهتمام', i]] as const).map(([l, x]) => <span key={l} className="flex items-center justify-end gap-2">{l}<span role="img" aria-label={`${x} من 3`} className="flex gap-0.5">{[1, 2, 3].map((d) => <span key={d} className={`h-2 w-4 rounded-sm ${d <= x ? 'bg-brand' : 'bg-stone/15'}`} />)}</span></span>)}</span></li>)}</ul>
    </section>
  );
}
