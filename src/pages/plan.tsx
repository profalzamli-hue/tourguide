import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Gate } from '../components/gate';
import { Narrow } from '../components/ui';
import { closePlan, usePlan, type Plan, type Tag } from '../plan';
import { go, href, useApp } from '../router';
import './plan.css';

/* Layout and generic labels only. Every word and number of the study comes from the sealed file (see ../plan.ts). */
const DAY = 86_400_000;
const date = (d: string | number, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { ...o, timeZone: 'UTC' }).format(typeof d === 'string' ? Date.parse(d) : d);
const fmt = (x: number, digits = 0) => { const s = Math.abs(x).toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits }); return x < 0 && Number(s.replace(/,/g, '')) ? `\u2066\u2212${s}\u2069` : s; };
const Data = createContext<Plan>(null!);
const read = <T,>(key: string, or: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? '') ?? or; } catch { return or; } };
/** State kept on this device only. */
function useKept<T>(key: string, or: T) { const [v, set] = useState<T>(() => read(key, or)); return [v, (n: T) => { set(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* this visit only */ } }] as const; }

/** Text with [n] turned into links to the sources. */
function T({ children }: { children: string }) {
  const { sources } = useContext(Data);
  return <>{children.split(/(\[\d+\])/).map((p, i) => { const s = /^\[\d+\]$/.test(p) && sources.find((x) => `[${x.n}]` === p); return s ? <a key={i} href={s.url} target="_blank" rel="noreferrer" className="st-src" aria-label={`المصدر ${s.n}: ${s.title}`} title={`${s.title}، ${s.date}`}>{s.n}</a> : p; })}</>;
}
const tags: Record<Tag, [string, string]> = { src: ['مصدر', 'M5 12.5l4.500 4.500L19 7.500'], est: ['تقدير منّا', 'M4 14c3-6 5 4 8-1s5 2 8-3'], check: ['يحتاج تحققًا', 'M12 6v7M12 17.500v.5'] };
const Chip = ({ tag }: { tag: Tag }) => <span className={`st-chip st-chip-${tag}`}><svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d={tags[tag][1]} /></svg>{tags[tag][0]}</span>;
function Head({ n, title, children }: { n?: string; title: string; children?: ReactNode }) { return <div className="st-head">{n && <span aria-hidden className="st-num">{n}</span>}<div><h2 className="text-3xl font-light sm:text-5xl">{title}</h2>{children && <p className="mt-3 max-w-2xl text-lg">{children}</p>}</div></div>; }
const H3 = ({ children, note }: { children: ReactNode; note?: ReactNode }) => <div className="st-h3 mt-12 mb-5 max-w-3xl first:mt-0"><h3 className="text-2xl sm:text-3xl">{children}</h3>{note && <p className="mt-1.5">{note}</p>}</div>;
/** A table that becomes a list of cards on a phone. The roles stay, so a screen reader still hears a table. */
function Table({ label, head, rows, className = '' }: { label: string; head: string[]; rows: ReactNode[][]; className?: string }) {
  return <table role="table" aria-label={label} className={`st-table ${className}`}><thead role="rowgroup"><tr role="row">{head.map((h) => <th key={h} role="columnheader" scope="col">{h}</th>)}</tr></thead><tbody role="rowgroup">{rows.map((r, i) => <tr key={i} role="row">{r.map((c, j) => j ? <td key={j} role="cell" data-label={head[j]}><div>{c}</div></td> : <th key={j} role="rowheader" scope="row">{c}</th>)}</tr>)}</tbody></table>;
}
function Tick({ id, children }: { id: string; children: ReactNode }) {
  const [on, set] = useKept(`plan-tick-${id}`, false);
  return <label className="st-tick"><input type="checkbox" checked={on} onChange={() => set(!on)} /><span className={on ? 'opacity-75' : ''}>{children}</span></label>;
}

export function PlanPage() {
  const { locale } = useApp(), plan = usePlan();
  if (!plan) return <><Narrow><h1 className="text-4xl">إدارة المشروع</h1><p className="mt-2">هذه الصفحة لفريق المشروع.</p></Narrow><Gate onClose={() => { if (location.hash.includes('/plan')) go(href(locale, '')); }} /></>;
  if (plan.v !== 2) return <Narrow><h1 className="text-4xl">دراسة المشروع</h1><p className="note note-warm mt-4">ملف الدراسة من إصدار أقدم من هذه الصفحة. أعد ختمه ثم افتح الصفحة من جديد.</p></Narrow>;
  return <Data value={plan}><Study plan={plan} /></Data>;
}

const parts: [string, string][] = [['decision', 'القرار'], ['customer', 'العميل الأول'], ['demand', 'الطلب'], ['model', 'النموذج المالي'], ['path', 'المسؤوليات'], ['test', 'خطة 90 يومًا'], ['sources', 'المصادر']];
function Study({ plan }: { plan: Plan }) {
  const [at, setAt] = useState('decision');
  useEffect(() => {
    const o = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setAt(e.target.id); }), { rootMargin: '-30% 0px -60% 0px' });
    parts.forEach(([id]) => { const el = document.getElementById(id); if (el) o.observe(el); });
    let shut: HTMLDetailsElement[] = [];
    const open = () => { shut = [...document.querySelectorAll<HTMLDetailsElement>('.st details:not([open])')]; shut.forEach((d) => { d.open = true; }); }, back = () => { shut.forEach((d) => { d.open = false; }); };
    addEventListener('beforeprint', open); addEventListener('afterprint', back);
    return () => { o.disconnect(); removeEventListener('beforeprint', open); removeEventListener('afterprint', back); };
  }, []);
  return (
    <div lang="ar" dir="rtl" className="st mx-auto max-w-6xl px-3 pt-4 pb-3">
      <Decision plan={plan} />
      <div className="st-body">
        <nav aria-label="أقسام الدراسة" className="st-index">{parts.map(([id, name]) => <button key={id} aria-current={at === id || undefined} onClick={() => document.getElementById(id)?.scrollIntoView()}>{name}</button>)}<button className="st-print" onClick={() => print()}>اطبع أو احفظ PDF</button></nav>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4"><Customer plan={plan} /><Demand plan={plan} /><Model plan={plan} /><Path plan={plan} /><Test plan={plan} /><Sources plan={plan} /></div>
      </div>
    </div>
  );
}

function Decision({ plan }: { plan: Plan }) {
  const [say, setSay] = useKept('plan-decision', '');
  return (
    <section id="decision" className="st-cover">
      <div className="st-cover-top"><p className="font-medium">دراسة المشروع، خاصة بصاحبه. آخر تحديث: {date(plan.updated)}</p><div className="no-print flex flex-wrap gap-2"><button className="st-ghost" onClick={() => print()}>اطبع أو احفظ PDF</button><button className="st-ghost" onClick={closePlan}>أقفل الصفحة</button></div></div>
      <h1 className="font-display text-xl font-normal! text-lime! sm:text-2xl">{plan.title}</h1>
      <p className="st-answer">{plan.answer}</p>
      <p className="mt-5 max-w-2xl text-lg">{plan.lead}</p>
      <ol className="st-reasons">{plan.reasons.map((r) => <li key={r.title}><p className="font-display text-4xl font-light text-lime sm:text-5xl"><bdi dir="rtl">{r.n}</bdi></p><h2 className="mt-2 text-xl text-ivory!">{r.title}</h2><p className="mt-1.5"><T>{r.text}</T></p></li>)}</ol>
      <div className="st-sheet">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
          <div><h2 className="mb-4 text-2xl">ما يجب أن يصحّ</h2><ul className="grid">{plan.must.map((m, i) => <li key={m.what} className="border-t border-stone/15 py-2 first:border-0 first:pt-0"><Tick id={`must-${i}`}><strong className="font-semibold">{m.what}</strong><span className="block">{m.how}. قبل {date(m.by, { day: 'numeric', month: 'long' })}.</span></Tick></li>)}</ul></div>
          <div className="st-risk"><h2 className="text-lg font-medium!">أكبر مخاطرة</h2><p className="mt-1 font-display text-xl leading-relaxed">{plan.risk.title}</p><p className="mt-3"><T>{plan.risk.text}</T></p><p className="mt-3 border-t border-stone/20 pt-3"><strong className="font-semibold">كيف نتقيها:</strong> {plan.risk.do}</p></div>
        </div>
        <h2 className="mt-9 mb-4 text-2xl">مواعيد المراجعة</h2>
        <ol className="st-reviews">{plan.reviews.map((r) => <li key={r.date}><time dateTime={r.date} className="font-display text-lg text-brand">{date(r.date)}</time><strong className="block font-semibold">{r.title}</strong><span>{r.look}</span></li>)}</ol>
        <div className="mt-9 grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
          <div><h2 className="mb-3 text-2xl">البدائل الثلاثة</h2><dl className="grid gap-3">{plan.options.map((o) => <div key={o.name}><dt className="font-semibold">{o.name}{o.pick && <span className="ms-2 rounded-full bg-lime px-2.5 py-0.5 text-sm">نوصي به</span>}</dt><dd>{o.why}</dd></div>)}</dl></div>
          <div className="rounded-3xl border-2 border-brand p-5 sm:p-6"><h2 className="mb-3 text-2xl">القرار المطلوب منك</h2><ol className="mb-4 grid list-decimal gap-1.5 ps-5">{plan.ask.map((a) => <li key={a}>{a}</li>)}</ol>
            <fieldset><legend className="sr-only">قرارك</legend><div className="flex flex-wrap gap-2">{['أوافق', 'أوافق بشرط', 'أؤجل'].map((x) => <label key={x} className="choice cursor-pointer"><input type="radio" name="decision" checked={say === x} onChange={() => setSay(x)} />{x}</label>)}</div></fieldset><p className="mt-3 text-sm">يُحفظ اختيارك على هذا الجهاز، ويظهر في النسخة المطبوعة.</p></div>
        </div>
      </div>
    </section>
  );
}

function Customer({ plan }: { plan: Plan }) {
  const c = plan.customer;
  return (
    <section id="customer" className="panel st-sec"><Head n="1" title="من العميل الأول؟" />
      <dl className="grid gap-x-10 gap-y-5 md:grid-cols-2">{c.who.map(([k, v]) => <div key={k}><dt className="font-display text-xl">{k}</dt><dd className="mt-1">{v}</dd></div>)}</dl>
      <p className="note mt-7"><T>{c.later}</T></p>
      <H3 note={c.steps_note}>خمس جهات قبل أن يبدأ اليوم</H3>
      <ol className="st-steps">{c.steps.map((s, i) => <li key={s.step}><span aria-hidden className="st-dot">{i + 1}</span><h4 className="font-display text-xl">{s.step}</h4><p>{s.today}</p><p className="mt-1 border-s-2 border-[#c06a12] ps-3">{s.snag}</p></li>)}</ol>
      <H3>المسار الأول: {c.route.name}</H3>
      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]"><div><p><T>{c.route.why}</T></p><p className="mt-4"><strong className="font-semibold">الموردون:</strong> {c.route.suppliers}</p></div>
        <ol className="st-day">{c.route.stops.map((s) => <li key={s.t}><time dir="ltr">{s.t}</time><span><strong className="font-semibold">{s.what}</strong><span className="block text-stone/80">{s.by}</span></span></li>)}</ol></div>
      <H3 note={c.rivals_note}>أين نقف بين البدائل القائمة؟</H3>
      <Table label="مقارنة البدائل" head={['البديل', 'يتفوق علينا في', 'ما لا يغطيه لعميلنا', 'موقفنا منه']} rows={c.rivals.map((r) => [<>{r.name}<span className="block text-sm font-normal">{r.who}</span></>, <T>{r.best}</T>, <T>{r.gap}</T>, <T>{r.us}</T>])} />
      <p className="st-pull">{c.diff}</p>
    </section>
  );
}

function Demand({ plan }: { plan: Plan }) {
  const d = plan.demand, c = d.cap, h = d.chain, dates = Math.round(c.guides * c.days * c.weeks), nights = (h.hotels * h.rooms * h.occ) / 100, parties = Math.round((nights / h.stay) * h.days), [on, setOn] = useState<number | null>(null), max = 60;
  const step = (n: string, l: string, last = false) => <li className={last ? 'st-last' : ''}><strong className="font-display text-3xl font-light"><bdi>{n}</bdi></strong><span>{l}</span></li>;
  return (
    <section id="demand" className="panel st-sec"><Head n="2" title="كم نستطيع أن نخدم؟ ومن أين يأتون؟">{d.lead}</Head>
      <H3 note="من عدد المرشدين إلى عدد الضيوف، في مدة التجربة وحدها.">سعة التجربة</H3>
      <ol className="st-chain">{step(String(c.guides), 'مرشدين')}{step(String(c.days), 'أيام لكل مرشد في الأسبوع')}{step(String(c.weeks), 'أسابيع متاحة للبيع')}{step(String(dates), 'موعدًا ممكنًا')}{step(String(c.target), `رحلة مستهدفة، ${Math.round((c.target / dates) * 100)}% من المواعيد`, true)}</ol>
      <p className="mt-4">{c.target} رحلة بمتوسط {c.party} أشخاص تعني نحو {c.target * c.party} ضيفًا. ولو كانت الرحلات مشتركة بـ{c.seats} مقاعد لبلغت السعة {dates * c.seats} مقعدًا. {d.cap_note}</p>
      <H3 note="نبدأ من نزلاء فنادق شريكة، ونحسب النسبة اللازمة لثلاثين رحلة.">كم نزيلًا يجب أن يقتنع؟</H3>
      <ol className="st-chain">{step(`${h.hotels} × ${h.rooms}`, 'فنادق شريكة، وغرف كل فندق')}{step(`${h.occ}%`, 'إشغال الربع الأول')}{step(String(h.stay), 'ليالي الإقامة')}{step(String(parties), `مجموعة تصل في ${h.days} يومًا`)}{step(`${Math.round((c.target / parties) * 100)}%`, 'نسبة من يجب أن يحجز', true)}</ol>
      <p className="mt-4"><T>{d.chain_note}</T></p>
      <H3 note="نسبة إشغال الفنادق في منطقة عسير، وتحتها متوسط سعر الليلة.">الموسم يغيّر كل شيء</H3>
      <figure className="m-0"><div className="st-cols" onPointerLeave={() => setOn(null)}>{d.season.map((s, i) => <button key={s.q} type="button" onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}><span className="sr-only">{s.hotel === null ? '' : 'إشغال الفنادق '}</span>
          <span className="st-plot">{s.hotel === null ? <span className="st-none">يحتاج تحققًا</span> : <><b>{s.hotel}%</b><i style={{ height: `${(s.hotel / max) * 100}%` }} /></>}</span><span className="st-q">{s.q}</span><span className="text-sm">{s.rate ? `${s.rate} ر.س` : ''}</span></button>)}</div>
        <p aria-hidden className="no-print mt-2 min-h-7 text-center">{on === null ? '' : d.season[on].hotel === null ? `${d.season[on].q}: لم نقرأ رقم عسير بعد.` : `${d.season[on].q}: فنادق ${d.season[on].hotel}%، وشقق مخدومة ${d.season[on].flat}%، وليلة الفندق ${d.season[on].rate} ر.س`}</p>
        <figcaption><details className="st-more"><summary>الأرقام في جدول</summary><Table label="إشغال عسير" head={['الربع', 'الفنادق', 'الشقق المخدومة', 'ليلة الفندق']} rows={d.season.map((s) => [<T>{`${s.q} ${s.src}`}</T>, ...[s.hotel && `${s.hotel}%`, s.flat && `${s.flat}%`, s.rate && `${s.rate} ر.س`].map((x) => x ?? 'يحتاج تحققًا')])} /></details></figcaption></figure>
      <p className="note note-warm mt-3">{d.season_note}</p>
      <H3>سجل الأرقام العامة</H3>
      <Table label="سجل الأرقام" head={['الرقم', 'ما هو', 'تاريخه', 'نطاقه وحدوده', 'حالته']} rows={d.log.map((l) => [<span className="font-display text-xl font-light whitespace-nowrap text-brand">{l.n}</span>, <T>{`${l.what} ${l.src}`}</T>, l.date, l.scope, <Chip tag={l.tag} />])} />
      <H3>ما لا نعرفه بعد</H3><ul className="grid gap-x-10 md:grid-cols-2">{d.missing.map((m) => <li key={m} className="flex items-start justify-between gap-4 border-t border-stone/15 py-3">{m}<Chip tag="check" /></li>)}</ul>
    </section>
  );
}

type Nums = Record<string, number>;
/** One booking, averaged over all confirmed bookings, and then the month. */
function work(a: Nums) {
  const gbv = a.main + (a.multi / 100) * a.extras, com = (gbv * a.take) / 100, svc = (gbv * a.svc) / 100, done = 1 - a.cancel / 100;
  const vat = (a.vat / (100 + a.vat)) * ((1 - a.unreg / 100) * com + (a.unreg / 100) * gbv + svc) * done, lost = (com + svc) * (1 - done), pay = ((gbv + svc) * a.pay) / 100 + 1, reserve = (gbv * done * a.reserve) / 100;
  const margin = com + svc - lost - vat - pay - reserve - a.support - a.mkt, cap = a.guides * a.days;
  return { gbv, com, svc, lost, vat, pay, reserve, support: a.support, mkt: a.mkt, margin, cap, need: margin > 0 ? Math.ceil(a.fixed / margin) : null, use: cap ? a.bookings / cap : 0, month: margin * a.bookings - a.fixed, gross: gbv * done * a.bookings, comMonth: com * done * a.bookings, svcMonth: svc * done * a.bookings, vatMonth: vat * a.bookings, varMonth: (pay + reserve + a.support + a.mkt) * a.bookings, fixed: a.fixed };
}
type Out = ReturnType<typeof work>;
function Model({ plan }: { plan: Plan }) {
  const m = plan.model, [edits, setEdits] = useKept<Nums[]>('plan-model', [{}, {}, {}]), [at, setAt] = useState(1);
  const values = m.scenarios.map((_, s) => Object.fromEntries(m.inputs.map((i) => [i.k, edits[s]?.[i.k] ?? i.v[s]])) as Nums), outs = values.map(work), a = values[at], o = outs[at], changed = Object.keys(edits[at] ?? {}).length;
  const put = (k: string, v: number) => { const { [k]: _, ...rest } = edits[at] ?? {}; setEdits(edits.map((e, i) => (i === at ? (v === m.inputs.find((x) => x.k === k)!.v[at] ? rest : { ...rest, [k]: v }) : e))); };
  const groups = [...new Set(m.inputs.map((i) => i.g))], max = 45;
  return (
    <section id="model" className="panel st-sec"><Head n="3" title="متى تغطي الرحلات تكاليفها؟">{m.lead}</Head>
      <div className="st-scenes"><div role="group" aria-label="السيناريو" className="flex flex-wrap gap-2">{m.scenarios.map((s, i) => <button key={s.id} aria-pressed={i === at} onClick={() => setAt(i)}>{s.name}{!!Object.keys(edits[i] ?? {}).length && <span className="text-sm font-normal"> (معدّل)</span>}</button>)}</div>{changed > 0 && <button className="link min-h-11" onClick={() => setEdits(edits.map((e, i) => (i === at ? {} : e)))}>أعد أرقام الدراسة</button>}</div>
      <p className="mt-3 max-w-2xl">{m.scenarios[at].story}{changed > 0 && ` عدّلت فيه ${changed === 1 ? 'رقمًا واحدًا' : changed === 2 ? 'رقمين' : `${changed} ${changed < 11 ? 'أرقام' : 'رقمًا'}`}.`}</p>
      <div className="st-model">
        <div className="st-out"><Verdict o={o} a={a} /><Fall o={o} /></div>
        <div className="st-in"><h3 className="mb-1 text-2xl">الافتراضات</h3>{groups.map((g) => <fieldset key={g}><legend>{g}</legend>{m.inputs.filter((i) => i.g === g).map((i) => <div key={i.k} className="st-row"><label htmlFor={`in-${i.k}`}>{i.label}</label><Chip tag={i.tag} /><span className="st-field"><Num id={`in-${i.k}`} value={a[i.k]} min={i.min} max={i.max} step={i.step} onChange={(v) => put(i.k, v)} /><span>{i.unit}</span></span><input type="range" aria-label={`${i.label}، شريط`} min={i.min} max={i.max} step={i.step} value={a[i.k]} onChange={(e) => put(i.k, Number(e.target.value))} /><p><T>{i.why}</T></p></div>)}</fieldset>)}
          <div className="st-mini" aria-hidden><span>هامش الحجز <b>{fmt(o.margin)} ر.س</b></span><span>التعادل <b>{o.need === null ? 'لا يوجد' : `${fmt(o.need)} حجزًا`}</b></span></div></div>
      </div>
      <div className="mt-12"><Even o={o} a={a} /></div>
      <H3 note={m.reading}>السيناريوهات الثلاثة</H3>
      <Table label="مقارنة السيناريوهات" className="st-figs" head={['في الشهر', ...m.scenarios.map((s) => s.name)]} rows={([['حجوزات مؤكدة', (_, i) => fmt(values[i].bookings)], ['نسبة السعة المستعملة', (x) => `${fmt(x.use * 100)}%`], ['قيمة الحجوزات المنفّذة', (x) => fmt(x.gross)], ['إيراد العمولة', (x) => fmt(x.comMonth)], ['إيراد رسم الخدمة', (x) => fmt(x.svcMonth)], ['ضريبة القيمة المضافة', (x) => fmt(-x.vatMonth)], ['تكاليف متغيرة', (x) => fmt(-x.varMonth)], ['هامش المساهمة', (x, i) => fmt(x.margin * values[i].bookings)], ['تكاليف ثابتة', (x) => fmt(-x.fixed)], ['نتيجة الشهر', (x) => fmt(x.month)], ['هامش الحجز الواحد', (x) => fmt(x.margin)], ['حجوزات التعادل', (x) => (x.need === null ? 'لا يوجد' : fmt(x.need))], ['السعة', (x) => fmt(x.cap)]] as [string, (o: Out, i: number) => string][]).map(([l, f]) => [l, ...outs.map((x, i) => f(x, i))])} />
      <p className="mt-2 text-sm">المبالغ بالريال. تتغير مع تعديلاتك. والتكاليف المتغيرة هي الدفع والتعويض والدعم والتسويق.</p>
      <H3 note={m.levers_note}>ما الذي يرفع الهامش؟</H3>
      <Levers a={a} o={o} name={m.scenarios[at].name} levers={m.levers} />
      <H3 note="نسبة العمولة من سعر الرحلة. أكثر المنصات لا يعلنها، فالأرقام من مصادر ثانوية.">ماذا يأخذ الوسطاء الآخرون؟</H3>
      <ul className="grid gap-4">{m.platforms.map((x) => { const one = x.lo === x.hi; return <li key={x.name} className="grid gap-1 sm:grid-cols-[15rem_1fr] sm:items-center sm:gap-5"><span className={x.us ? 'font-semibold' : ''}><bdi>{x.name}</bdi><span className="block text-sm font-normal"><T>{x.tag}</T></span></span><span className="relative block h-9 rounded-lg bg-stone/6"><span aria-hidden className="absolute inset-y-2.5 rounded" style={{ insetInlineStart: `${(x.lo / max) * 100}%`, width: one ? '12px' : `${((x.hi - x.lo) / max) * 100}%`, background: x.us ? '#c06a12' : '#5d7f7b' }} /><span className="absolute inset-y-0 grid content-center px-2 text-sm font-medium" style={{ insetInlineStart: `calc(${(x.hi / max) * 100}% + ${one ? 12 : 0}px)` }}><bdi dir="ltr" className="whitespace-nowrap">{one ? `${x.lo}%` : `${x.lo}–${x.hi}%`}</bdi></span></span></li>; })}</ul>
      <div className="mt-12 grid gap-10 md:grid-cols-2"><div><h3 className="mb-3 text-2xl">التكاليف الثابتة</h3><Bill rows={m.fixed} total="المجموع في الشهر" /><p className="mt-3 text-sm">{m.fixed_note}</p></div><div><h3 className="mb-3 text-2xl">كيف نقرأ النموذج</h3><ul className="grid gap-3">{m.notes.map((n) => <li key={n} className="border-t border-stone/15 pt-3">{n}</li>)}</ul></div></div>
    </section>
  );
}
const Bill = ({ rows, total }: { rows: [string, number][]; total: string }) => <dl className="grid">{rows.map(([l, v]) => <div key={l} className="flex justify-between gap-4 border-t border-stone/15 py-2"><dt>{l}</dt><dd className="tabular-nums whitespace-nowrap">{fmt(v)} ر.س</dd></div>)}<div className="flex justify-between gap-4 border-t-2 border-stone/60 py-2 font-semibold"><dt>{total}</dt><dd className="tabular-nums whitespace-nowrap">{fmt(rows.reduce((a, r) => a + r[1], 0))} ر.س</dd></div></dl>;
/** A number box that lets a figure be cleared and typed again, and keeps it inside its limits. Arabic digits are accepted. */
function Num({ id, value, min, max, step, onChange }: { id: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const [text, set] = useState<string | null>(null), clamp = (v: number) => Math.min(max, Math.max(min, v));
  return <input id={id} dir="ltr" inputMode="decimal" autoComplete="off" value={text ?? value} onFocus={(e) => e.target.select()} onBlur={() => set(null)}
    onKeyDown={(e) => { const d = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0; if (d) { e.preventDefault(); set(null); onChange(Number(clamp(value + d).toFixed(2))); } }}
    onChange={(e) => { const s = e.target.value.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).replace('٫', '.').replace(/[^\d.]/g, ''); set(s); const v = Number(s); if (s && Number.isFinite(v)) onChange(clamp(v)); }} />;
}
function Verdict({ o, a }: { o: Out; a: Nums }) {
  const state = o.need === null ? 'bad' : o.need > o.cap ? 'warm' : 'good';
  return <div role="status" className={`st-verdict st-${state}`}><p className="font-display text-2xl leading-snug sm:text-3xl">{state === 'bad' ? 'كل حجز يخسر، فلا نقطة تعادل' : state === 'warm' ? `التعادل عند ${fmt(o.need!)} حجزًا، وهو فوق السعة` : `التعادل عند ${fmt(o.need!)} حجزًا، وهو ضمن السعة`}</p>
    <dl><div><dt>هامش الحجز</dt><dd>{fmt(o.margin)} ر.س</dd></div><div><dt>السعة شهريًا</dt><dd>{fmt(o.cap)} حجزًا</dd></div><div><dt>{o.month < 0 ? 'عجز الشهر' : 'فائض الشهر'}</dt><dd>{fmt(Math.abs(o.month))} ر.س</dd></div></dl>
    {a.bookings > o.cap && <p className="mt-3 font-medium">الحجوزات المفترضة أكبر من السعة. زد المرشدين أو أيامهم.</p>}</div>;
}
const IN = '#00897b', OUT = '#c06a12';
/** From the whole price of a booking down to what is left of it. Our share is drawn again at its own scale, because most of the price is not ours. */
function Fall({ o }: { o: Out }) {
  const [on, setOn] = useState<number | null>(null), ours = o.com + o.svc, total = o.gbv + o.svc, share = (ours / total) * 100;
  const rows: [string, number, string][] = [['عمولة من المزوّد', o.com, 'قيمة الحجز × نسبة العمولة'], ['رسم الخدمة', o.svc, 'قيمة الحجز × نسبة رسم الخدمة'], ['حجوزات ملغاة', -o.lost, 'إيراد لا نحصل عليه من الحجوزات التي رُد ثمنها'], ['ضريبة القيمة المضافة', -o.vat, 'على إيرادنا، وعلى كامل ثمن خدمات غير المسجلين'], ['رسوم الدفع', -o.pay, 'نسبة من المبلغ المدفوع كله، وريال لكل عملية'], ['احتياطي التعويض', -o.reserve, 'نسبة من قيمة الرحلات المنفّذة'], ['الدعم', -o.support, 'مبلغ ثابت لكل حجز'], ['التسويق المتغيّر', -o.mkt, 'مبلغ ثابت لكل حجز']];
  let run = 0; const bars = rows.map(([l, v, how]) => { const from = run; run += v; return { l, v, how, lo: Math.min(from, run), hi: Math.max(from, run) }; }); bars.push({ l: 'هامش المساهمة', v: o.margin, how: 'ما يبقى من الحجز لتغطية التكاليف الثابتة', lo: Math.min(0, o.margin), hi: Math.max(0, o.margin) });
  const lo = Math.min(0, ...bars.map((b) => b.lo)), hi = Math.max(1, ...bars.map((b) => b.hi)), pos = (x: number) => ((x - lo) / (hi - lo)) * 100, hint = on === null ? null : bars[on];
  return (
    <figure className="st-fig"><figcaption><h3 className="text-2xl">من قيمة الحجز إلى هامشه</h3><p>متوسط الحجز الواحد بالريال. يدفع العميل {fmt(total)}، ولنا منها {fmt(ours)} قبل أي خصم.</p></figcaption>
      <div className="st-whole" role="img" aria-label={`لمقدم الخدمة ${fmt(o.gbv - o.com)} ريالًا، ولنا ${fmt(ours)} ريالًا`}><span style={{ width: `${100 - share}%` }}>لمقدم الخدمة {fmt(o.gbv - o.com)}</span><span style={{ width: `${share}%`, background: IN }} /></div>
      <svg aria-hidden viewBox="0 0 100 10" preserveAspectRatio="none" className="st-zoom"><path d={`M0 0H${share}L100 10H0Z`} fill={IN} opacity=".12" /></svg>
      <ul onPointerLeave={() => setOn(null)} className="st-fall">{bars.map((b, i) => <li key={b.l}><button type="button" aria-pressed={on === i} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => setOn(i)} className={i === 8 ? 'font-semibold' : ''}><span>{b.l}</span><span aria-hidden className="st-track">{lo < 0 && <span className="st-zero" style={{ insetInlineStart: `${pos(0)}%` }} />}<span className="st-bar" style={{ insetInlineStart: `${pos(b.lo)}%`, width: `max(${pos(b.hi) - pos(b.lo)}%, 2px)`, background: i === 8 ? (b.v < 0 ? '#9c2f1b' : '#073f3b') : b.v < 0 ? OUT : IN }} /></span><span className="text-end tabular-nums">{fmt(b.v, Math.abs(b.v) < 10 && b.v ? 1 : 0)}</span><span className="sr-only">{b.how}</span></button></li>)}</ul>
      <p aria-hidden className="no-print min-h-14 text-sm sm:min-h-7">{hint ? `${hint.l}: ${hint.how}.` : 'مرّر على سطر أو اضغطه لترى كيف حُسب.'}</p></figure>
  );
}
/** Money earned by bookings against the fixed costs. Reads right to left, like the page. */
function Even({ o, a }: { o: Out; a: Nums }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(620), [pick, setPick] = useState<number | null>(null);
  useEffect(() => { const r = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width))); r.observe(box.current!); return () => r.disconnect(); }, []);
  const far = o.need !== null && o.need > o.cap * 12, top = Math.max(o.cap, a.bookings, o.need !== null && !far ? o.need : 0, 10) * 1.22, unit = 10 ** Math.floor(Math.log10(top / 4)), tick = [1, 2, 2.5, 5, 10].map((k) => k * unit).find((k) => top / k <= 5)!;
  const H = 300, L = 14, R = 58, T0 = 30, B = 46, yMax = Math.max(o.fixed, o.margin * top) * 1.12, yMin = Math.min(0, o.margin * top), x = (n: number) => w - R - (n / top) * (w - R - L), y = (v: number) => T0 + ((yMax - v) / (yMax - yMin || 1)) * (H - T0 - B);
  const at = Math.min(top, pick ?? a.bookings), got = o.margin * at, k = (v: number) => (Math.abs(v) >= 10000 ? `${fmt(v / 1000)} ألف` : fmt(v)), mid = (o.need ?? 0), inside = o.need !== null && !far;
  return (
    <figure className="st-fig"><figcaption><h3 className="text-2xl">خط التعادل</h3><p>كلما زادت الحجوزات زاد مجموع هوامشها. تتعادل حين يبلغ المجموع التكاليف الثابتة.</p></figcaption>
      <div ref={box} className="st-chart"><svg viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`مجموع الهامش عند ${fmt(a.bookings)} حجزًا ${fmt(o.margin * a.bookings)} ريالًا، والتكاليف الثابتة ${fmt(o.fixed)} ريالًا. ${o.need === null ? 'لا نقطة تعادل' : `التعادل عند ${fmt(o.need)} حجزًا`}، والسعة ${fmt(o.cap)}.`}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * w; setPick(Math.round(Math.max(0, Math.min(1, (w - R - px) / (w - R - L))) * top)); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPick(null); }}>
        <rect x={x(Math.min(top, o.cap))} y={T0} width={x(0) - x(Math.min(top, o.cap))} height={H - T0 - B} fill={IN} opacity=".08" /><text x={x(Math.min(top, o.cap)) + 4} y={T0 - 10} textAnchor={o.cap / top < 0.35 ? 'end' : 'middle'} direction="ltr" className="st-t">{`السعة ${fmt(o.cap)}`}</text>
        {Array.from({ length: Math.floor(top / tick) + 1 }, (_, i) => i * tick).map((n) => <text key={n} x={x(n)} y={H - B + 20} textAnchor="middle" className="st-t">{fmt(n)}</text>)}
        <text x={(w - R + L) / 2} y={H - 6} textAnchor="middle" className="st-t">حجوزات في الشهر</text>
        <line x1={L} x2={w - R} y1={y(0)} y2={y(0)} stroke="#1a2016" strokeOpacity=".35" /><text x={w - R + 8} y={y(0) + 5} direction="ltr" className="st-t">0</text>
        <line x1={L} x2={w - R} y1={y(o.fixed)} y2={y(o.fixed)} stroke="#1a2016" strokeWidth="1.5" strokeDasharray="6 4" /><text x={w - R + 6} y={y(o.fixed) + 5} direction="rtl" textAnchor="end" className="st-t">{k(o.fixed)}</text>
        <path d={`M${x(0)} ${y(0)}L${x(top)} ${y(o.margin * top)}`} stroke={o.margin < 0 ? '#9c2f1b' : IN} strokeWidth="2" strokeLinecap="round" />
        {inside && <><circle cx={x(mid)} cy={y(o.fixed)} r="6" fill="#073f3b" stroke="#fbfcf6" strokeWidth="2" /><text x={x(mid)} y={y(o.fixed) - 14} textAnchor="middle" className="st-t st-tb">{`التعادل ${fmt(mid)}`}</text></>}
        <line x1={x(at)} x2={x(at)} y1={T0} y2={H - B} stroke="#1a2016" strokeWidth="1" /><circle cx={x(at)} cy={y(got)} r="5" fill={got < 0 ? '#9c2f1b' : IN} stroke="#fbfcf6" strokeWidth="2" /></svg></div>
      <p className="st-key"><span><i style={{ background: o.margin < 0 ? '#9c2f1b' : IN }} />مجموع الهامش</span><span><i className="st-dash" />التكاليف الثابتة {fmt(o.fixed)}</span><span><i className="st-area" />داخل السعة</span></p>
      <label className="no-print mt-3 grid gap-1"><span>جرّب عددًا آخر من الحجوزات: <strong>{fmt(at)}</strong></span><input type="range" min={0} max={Math.round(top)} value={Math.round(at)} onChange={(e) => setPick(Number(e.target.value))} className="h-8 w-full accent-[#073f3b]" /></label>
      <p className="mt-1">عند {fmt(at)} حجزًا يبلغ مجموع الهامش {fmt(got)} ر.س، و{got >= o.fixed ? `يزيد على التكاليف الثابتة بـ${fmt(got - o.fixed)}` : `ينقص عن التكاليف الثابتة ${fmt(o.fixed - got)}`} ر.س.{far && ` ونقطة التعادل ${fmt(o.need!)} حجزًا، وهي خارج الرسم.`}</p></figure>
  );
}
function Levers({ a, o, name, levers }: { a: Nums; o: Out; name: string; levers: Plan['model']['levers'] }) {
  const rows = [{ name: `السيناريو ${name === 'أساسي' ? 'الأساسي' : name === 'قوي' ? 'القوي' : 'المتحفظ'} كما هو`, r: o }, ...levers.map((l) => ({ name: l.name, r: work({ ...a, ...l.patch }) }))], hi = Math.max(1, ...rows.map((x) => x.r.margin)), lo = Math.min(0, ...rows.map((x) => x.r.margin)), pos = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return <Table label="أثر كل رافعة" className="st-levers" head={['التغيير', 'هامش الحجز بالريال', 'التعادل', 'قياسًا إلى السعة']} rows={rows.map(({ name: n, r }) => [n, <span className="st-lever"><span aria-hidden className="st-track"><span className="st-bar" style={{ insetInlineStart: `${pos(Math.min(0, r.margin))}%`, width: `max(${pos(Math.abs(r.margin) + lo) }%, 2px)`, background: r.margin < 0 ? '#9c2f1b' : IN }} /></span><b className="tabular-nums">{fmt(r.margin)}</b></span>, r.need === null ? 'لا يوجد' : `${fmt(r.need)} حجزًا`, r.need === null ? 'يخسر في كل حجز' : r.need <= r.cap ? 'ضمن السعة' : `فوقها بـ${fmt(r.need - r.cap)}`])} />;
}

function Path({ plan }: { plan: Plan }) {
  const p = plan.path;
  return (
    <section id="path" className="panel st-sec"><Head n="4" title="من المسؤول حين يتعثر الحجز؟">{p.lead}</Head>
      <p className="st-legend"><span className="st-now">يعمل في النسخة التجريبية</span><span className="st-sim">محاكاة</span><span className="st-need">يحتاج اتفاقًا أو مراجعة مختصة</span><span>{p.asof}</span></p>
      <ol className="st-stages">{p.stages.map((s, i) => <li key={s.name}><div className="st-stage"><h3 className="text-xl"><span aria-hidden className="text-gold">{i + 1}. </span>{s.name}</h3><p className="text-sm">المسؤول: {s.who}</p></div>{([...(s.now ? [['now', 'يعمل', s.now], ['sim', 'محاكاة', s.sim]] : [['gap', 'لا يعمل بعد', s.sim]]), ['need', 'يحتاج', s.need]]).map(([k, l, t]) => <div key={k} className={`st-${k}`}><b>{l}</b><p><T>{t}</T></p></div>)}</li>)}</ol>
      <p className="note note-warm mt-4"><T>{p.stages_note}</T></p>
      <H3>من يتحمل ماذا؟</H3>
      <Table label="حالات الإلغاء والتعويض" head={['الحالة', 'من يتحمل', 'ما نفعله', 'سنده']} rows={p.cases.map((c) => [c.when, c.pays, c.do, <T>{c.basis}</T>])} />
      <H3 note="لكل خدمة ترخيصها. وما كُتب أمامه «يحتاج تحققًا» يؤكده محامٍ قبل بيع الخدمة.">التراخيص بحسب نوع الخدمة</H3>
      <Table label="التراخيص" head={['الخدمة', 'ما نعرفه', 'الجهة', 'سؤال للمحامي', 'الحالة']} rows={p.licences.map((l) => [l.name, <T>{l.need}</T>, l.by, l.ask, <Chip tag={l.tag} />])} />
      <H3 note="علّم السؤال حين يصلك جوابه مكتوبًا.">سبعة أسئلة للمحامي والمحاسب</H3>
      <ol className="grid gap-x-10 md:grid-cols-2">{p.questions.map((q, i) => <li key={q}><Tick id={`q-${i}`}>{q}</Tick></li>)}</ol>
    </section>
  );
}

function Test({ plan }: { plan: Plan }) {
  const t = plan.test, start = Date.parse(plan.start), end = t.phases.at(-1)!.days, pos = (d: string | number) => (((typeof d === 'string' ? Date.parse(d) : d) - start) / DAY / end) * 100, now = pos(Date.now());
  return (
    <section id="test" className="panel st-sec"><Head n="5" title="ماذا نفعل في 90 يومًا؟">{t.lead}</Head>
      <div className="st-line" role="img" aria-label={`${t.phases.map((p) => `اليوم ${p.days}: ${date(start + p.days * DAY)}`).join('، ')}. رمضان من ${date(t.ramadan.from)} إلى ${date(t.ramadan.to)} تقديرًا.`}>
        <span className="st-fast" style={{ insetInlineStart: `${pos(t.ramadan.from)}%`, width: `${pos(t.ramadan.to) - pos(t.ramadan.from)}%` }}><span>رمضان</span></span><span className="st-rail" />
        {[0, ...t.phases.map((p) => p.days)].map((d) => <span key={d} className="st-stop" style={{ insetInlineStart: `${(d / end) * 100}%` }}><i /><b>{d ? `اليوم ${d}` : 'البداية'}</b><small>{date(start + d * DAY, { day: 'numeric', month: 'short' })}</small></span>)}{now > 0 && now < 100 && <span className="st-today" style={{ insetInlineStart: `${now}%` }} />}</div>
      <p className="mb-8 text-sm">{t.ramadan_note}</p>
      <div className="st-phases">{t.phases.map((p, i) => <article key={p.days}><p className="font-medium text-gold">الأيام {(t.phases[i - 1]?.days ?? 0) + 1} إلى {p.days}</p><h3 className="text-2xl">{p.name}</h3><p className="mb-4">{p.goal}</p><ul className="grid gap-1">{p.steps.map(([what, who, done], j) => <li key={what}><Tick id={`s${i}-${j}`}><strong className="font-medium">{what}</strong><span className="block text-sm">{who}. ينتهي بـ: {done}.</span></Tick></li>)}</ul><p className="mt-4 rounded-2xl bg-brand p-4 text-ivory"><strong className="block font-semibold text-lime">شرط العبور</strong>{p.gate}</p></article>)}</div>
      <H3 note={t.measures_note}>ما نقيسه، وحدود القرار</H3>
      <Table label="المؤشرات وحدودها" className="st-meas" head={['المؤشر', 'نستمر', 'نصحح', 'نتوقف', 'لماذا هذا الحد؟']} rows={t.measures.map((m) => [<>{m.name}<span className="block text-sm font-normal">{m.how}</span></>, m.go, m.fix, m.stop, m.why])} />
      <dl className="st-rule">{t.rule.map(([k, v]) => <div key={k}><dt className="font-display text-2xl">{k}</dt><dd className="mt-1">{v}</dd></div>)}</dl>
      <div className="mt-12 grid gap-10 md:grid-cols-2"><div><h3 className="mb-3 text-2xl">سقف الإنفاق</h3><Bill rows={t.budget} total="السقف" /><p className="mt-3 text-sm">{t.budget_note}</p></div><div><h3 className="mb-3 text-2xl">إن نجحت التجربة</h3><ol className="grid gap-3">{t.after.map(([k, v]) => <li key={k} className="border-t border-stone/15 pt-3"><strong className="font-semibold">{k}</strong><span className="block">{v}</span></li>)}</ol></div></div>
      <H3>خمس مخاطر أخرى، وعلاماتها المبكرة</H3>
      <Table label="المخاطر" head={['المخاطرة', 'العلامة المبكرة', 'ما نفعله', 'المسؤول']} rows={t.risks.map((r) => [r.name, r.sign, <T>{`${r.do}.`}</T>, r.who])} />
    </section>
  );
}

function Sources({ plan }: { plan: Plan }) {
  return (
    <section id="sources" className="panel st-sec"><Head title="المصادر وما لم يُحسم" />
      <h3 className="mb-3 text-2xl">لم يُحسم بعد</h3><ul className="grid gap-2">{plan.open.map((x) => <li key={x} className="note note-warm"><T>{x}</T></li>)}</ul>
      <H3>المصادر</H3><ol className="st-list">{plan.sources.map((s) => <li key={s.n}><span aria-hidden>{s.n}</span><div><a className="link" href={s.url} target="_blank" rel="noreferrer">{s.title}</a><p className="text-sm">{s.date}. {s.note}</p></div></li>)}</ol>
      <p className="mt-8 border-t border-stone/20 pt-5">{plan.method}</p><p className="mt-2 font-semibold">آخر تحديث: {date(plan.updated)}</p>
    </section>
  );
}
