import { Pending } from '../components/review';
import { useEffect } from 'react';
import { href, go, Link, useApp } from '../router';
import { By, Photo } from '../components/photo';
import { Curtains, TryIt } from '../components/promise';
import data from '../terms.json';
import './terms.css';

type Role = 'guest' | 'guide' | 'company' | 'seller';
type Item = { n: string; t: string; x: string; w: string; k: string; s: (string | number)[][] };
const roles: [Role, string][] = [['guest', 'أنا سائح'], ['guide', 'مرشد أو مرشدة'], ['company', 'شركة أو مقدّم خدمة'], ['seller', 'بائع أو حرفي']];
const col = { guest: 1, guide: 2, company: 3, seller: 4 } as const, whose: Record<Exclude<Role, 'guest'>, string> = { guide: 'المرشد', company: 'الشركة', seller: 'البائع' };
const kind: Record<string, string> = { L: 'له أصل في النظام', N: 'نظام منشور لم ينفذ بعد', O: 'التزام من المنصة', V: 'يؤكده المحامي' };

/** The guest charter and the terms for partners. The text is in terms.json; the page shows each reader what concerns them. */
export default function TermsPage() {
  const { locale: l, params } = useApp(), role = (roles.find(([r]) => r === params.get('for'))?.[0] ?? 'guest'), all = params.get('all') === '1';
  useEffect(() => {
    let shut: HTMLDetailsElement[] = [];
    const open = () => { shut = [...document.querySelectorAll<HTMLDetailsElement>('.tm details:not([open])')]; shut.forEach((d) => { d.open = true; }); }, back = () => shut.forEach((d) => { d.open = false; });
    addEventListener('beforeprint', open); addEventListener('afterprint', back); return () => { removeEventListener('beforeprint', open); removeEventListener('afterprint', back); };
  }, []);
  if (l === 'en') return <English />;
  const d = data, partner = role !== 'guest';
  return (
    <div className="tm mx-auto max-w-5xl px-3 py-5 sm:py-9" lang="ar" dir="rtl">
      <header className="panel-dark tm-top"><Photo name="majlis" plain eager className="tm-photo" sizes="(min-width: 64rem) 62rem, 96vw" /><h1>{d.intro.title}</h1><p className="tm-sub">{d.intro.sub}</p><p className="tm-idea">{d.intro.idea}</p><p className="tm-draft"><Pending className="me-2" />{d.intro.status}</p><By name="majlis" className="tm-by" /></header>
      <nav aria-label="من أنت؟" className="tabs tm-tabs">{roles.map(([r, name]) => <a key={r} href={href(l, 'terms', { for: r })} aria-current={r === role ? 'page' : undefined} onClick={(e) => { e.preventDefault(); go(href(l, 'terms', { for: r }), true); }}>{name}</a>)}</nav>

      {!partner && <Vow />}
      {!partner ? <section className="panel tm-sec"><h2>ما نلتزم لك به عند بدء التشغيل</h2><ol className="tm-promises">{d.guest.map((x) => <li key={x}>{x}</li>)}</ol><p className="tm-print-off"><Link to="trust" className="link">كيف أحجز وأشتكي؟ المساعدة والأمان</Link></p></section>
        : <section className="panel tm-sec"><h2>في دقيقة واحدة</h2><div className="tm-two"><div><h3>افعل دائمًا</h3><ul className="tm-do">{d.quick[role].do.map((x) => <li key={x}>{x}</li>)}</ul></div><div><h3>لا تفعل أبدًا</h3><ul className="tm-never">{d.quick[role].never.map((x) => <li key={x}>{x}</li>)}</ul></div></div></section>}

      <section className="panel tm-sec"><h2>سبعة أصول</h2><dl className="tm-roots">{d.intro.principles.map(([n, x]) => <div key={n}><dt>{n}</dt><dd>{x}</dd></div>)}</dl></section>

      <section className="panel tm-sec"><h2>{partner ? 'رحلة السائح معك' : 'رحلتك خطوة خطوة'}</h2><ol className="tm-way">{d.journey.map((j) => <li key={j[0]}><h3>{j[0]}</h3><p>{j[col[role]]}.</p>{partner && <p className="tm-soft">حق السائح: {j[1]}.</p>}<p className="tm-soft">كيف نعرف: {j[5]}.</p></li>)}</ol></section>

      {partner && <section className="panel tm-sec"><h2>مواقف تقع كل يوم</h2><p className="tm-lead">فكّر في جوابك، ثم افتح الموقف.</p><div className="tm-list">{d.cases.filter((c) => c[0] === whose[role] || c[0] === 'الجميع').map((c) => <details key={c[1]}><summary>{c[1]}</summary><p>{c[2]}</p></details>)}</div></section>}

      <section className="panel tm-sec"><h2>من يرى بيانات السائح؟</h2><p className="tm-lead">{partner ? 'ما ليس في هذا الجدول لا يُطلب.' : 'كل شريك يرى ما يلزم خدمتك فقط.'}</p><div className="tm-list">{d.privacy.map((p) => <div key={p[0]} className="tm-row"><h3>{p[0]}</h3><dl>{(partner ? [[whose[role], p[col[role] - 1]]] : [['المرشد', p[1]], ['الشركة', p[2]], ['البائع', p[3]]]).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}<div><dt>المدة</dt><dd>{p[4]}</dd></div><div><dt>الممنوع</dt><dd>{p[5]}</dd></div></dl></div>)}</div></section>

      <section className="panel tm-sec"><h2>{d.photo.title}</h2><p className="tm-lead">{d.photo.intro}</p><ul className="tm-form">{d.photo.items.map((x) => <li key={x}>{x}</li>)}</ul><p>{d.photo.end}</p></section>

      {partner && <section className="panel tm-sec"><h2>إن وقعت مخالفة</h2><div className="tm-steps">{d.ladder.map(([n, x, y]) => <article key={n}><h3>{n}</h3><p><strong>مثل:</strong> {x}.</p><p><strong>ما يحدث:</strong> {y}</p></article>)}</div><p className="mt-5">قبل أي قرار دائم: بيان مكتوب، وخمسة أيام عمل للرد، ثم عشرة للاعتراض، ويفصل فيه من لم يشارك في القرار.</p></section>}

      <section className="panel tm-sec"><h2>الشروط كاملة</h2><p className="tm-lead">افتح البند لتقرأ نصه وسببه وأصله. والفراغ ( ) قرار لم يُتخذ بعد.{!partner && ' هذه الشروط على الشركاء، ومن حقك أن تقرأها.'}</p>
        {[...(partner ? d.own[role] : []), ...d.shared, ...(!partner || all ? (Object.keys(d.own) as (keyof typeof d.own)[]).filter((k) => k !== role).flatMap((k) => d.own[k]) : [])].map((b) => <div key={b.name} className="tm-book"><h3>{b.name}</h3><div className="tm-list">{(b.items as Item[]).map((a) => <Clause key={a.n} a={a} />)}</div></div>)}
        <div className="tm-acts"><button className="btn" onClick={() => print()}>اطبع أو احفظ PDF</button>{partner && !all && <Link to="terms" params={{ for: role, all: '1' }} className="link">اعرض ملاحق بقية الشركاء</Link>}</div>
      </section>

      <section className="panel tm-sec"><details><summary>الأنظمة والمصادر</summary><p>قُرئت عبر أداة تستخرج المضمون، فتُطابق أرقام المواد على النص الرسمي قبل الاعتماد.</p><ol className="tm-src">{d.sources.map((s) => <li key={s.n} value={s.n}><a href={s.url} rel="noreferrer">{s.title}</a>{!s.official && <span>، نسخة منشورة في موقع غير رسمي</span>}</li>)}</ol>{d.ethics.length > 0 && <><h3>مراجع الضيافة والخصوصية</h3><ul className="tm-src">{(d.ethics as { t: string; u: string; x: string }[]).map((s) => <li key={s.u}><a href={s.u} rel="noreferrer">{s.t}</a>. {s.x}</li>)}</ul></>}</details></section>
    </div>
  );
}
function Clause({ a }: { a: Item }) {
  return <details className="tm-clause"><summary><span className="tm-no">{a.n}</span>{a.t}</summary><p>{a.x}</p><p className="tm-why">{a.w}</p><p className="tm-basis"><span className={`tm-tag tm-${a.k}`}>{kind[a.k]}</span>{a.s.map(([n, art]) => { const s = data.sources.find((x) => x.n === n)!; return <a key={`${n}${art}`} href={s.url} rel="noreferrer">{s.title}{art ? `، ${art}` : ''}</a>; })}</p></details>;
}
function Vow() {
  const v = useApp().t.vow;
  return <><Curtains /><section className="panel tm-sec tm-print-off"><h2>{v.tryTitle}</h2><p className="tm-lead">{v.tryLead}</p><TryIt /></section></>;
}
function English() {
  const e = data.en;
  return <div className="tm mx-auto max-w-5xl px-3 py-5 sm:py-9"><header className="panel-dark tm-top"><Photo name="majlis" plain eager className="tm-photo" sizes="(min-width: 64rem) 62rem, 96vw" /><h1>{e.title}</h1><p className="tm-sub">{e.sub}</p><p className="tm-idea">{e.idea}</p><p className="tm-draft"><Pending className="me-2" />{e.status}</p><By name="majlis" className="tm-by" /></header><Vow />
    <section className="panel tm-sec"><h2>What every partner owes you</h2><ol className="tm-promises">{e.guest.map((x) => <li key={x}>{x}</li>)}</ol></section>
    <section className="panel tm-sec"><h2>Seven principles</h2><dl className="tm-roots">{e.principles.map(([n, x]) => <div key={n}><dt>{n}</dt><dd>{x}</dd></div>)}</dl><p className="mt-6"><a href={href('ar', 'terms')} className="link" hrefLang="ar">Read the full terms in Arabic</a></p></section></div>;
}
