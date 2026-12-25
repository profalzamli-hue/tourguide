import { useState } from 'react';
import { Narrow } from '../components/ui';
import { Decisions } from '../components/review';
import { Roles } from '../components/roles';
import { counting, setCounting } from '../signals';
import { shared, theHome } from '../db';
import { Link, useApp } from '../router';

export function Trust() {
  const { t } = useApp(), s = t.trust;
  const [sure, setSure] = useState(false), [count, setCount] = useState(counting);
  return (
    <Narrow>
      <h1 className="text-4xl">{s.title}</h1><p className="mt-2 text-lg">{s.intro}</p><p className="mt-4"><Link to="terms" className="btn">{t.nav2.terms}</Link></p>
      <div className="mt-7"><Roles /></div>
      <section className="mt-9"><h2 className="mb-3 text-2xl">{s.faqTitle}</h2><div className="panel divide-y divide-stone/12 px-5">{s.faq.map(([q, answer]) => <details key={q} className="group py-1"><summary className="flex min-h-12 cursor-pointer items-center justify-between gap-4 font-medium">{q}<span aria-hidden className="text-2xl leading-none font-light transition-transform group-open:rotate-45">+</span></summary><p className="pb-3">{answer}</p></details>)}</div></section>
      {([[s.works, s.worksList, ''], [s.later, s.laterList, 'note-warm']] as const).map(([h, items, c]) => <section key={h} className={`mt-9 note ${c}`}><h2 className="mb-2 text-2xl">{h}</h2><ul className="grid gap-2">{items.map((i) => <li key={i}>{i}</li>)}</ul></section>)}
      <div className="mt-10"><Decisions /></div>
      <p className="mt-10 bg-danger/8 px-5 py-4 font-medium text-danger">{s.emergency}</p>
      <section className="mt-10"><h2 className="mb-2 text-2xl">{s.privacy}</h2><p className="mb-4">{shared ? s.privacyShared : s.privacyText}</p><p className="mb-2">{s.count}</p><label className="mb-5 flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-forest" checked={count} onChange={(e) => { setCounting(e.target.checked); setCount(e.target.checked); }} />{s.countOn}</label>
        {!shared && (sure ? <div className="flex flex-wrap gap-3"><button className="btn bg-danger!" onClick={async () => (await theHome()).erase!()}>{s.resetSure}</button><button className="btn btn-line" onClick={() => setSure(false)}>{s.cancel}</button></div> : <button className="btn btn-line" onClick={() => setSure(true)}>{s.reset}</button>)}
      </section>
    </Narrow>
  );
}
