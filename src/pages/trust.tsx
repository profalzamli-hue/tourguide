import { useState } from 'react';
import { Narrow } from '../components/ui';
import { shared, theHome } from '../db';
import { useApp } from '../router';

export function Trust() {
  const s = useApp().t.trust;
  const [sure, setSure] = useState(false);
  return (
    <Narrow>
      <h1 className="text-4xl">{s.title}</h1><p className="mt-2 text-lg">{s.intro}</p>
      {([[s.works, s.worksList, 'border-mist'], [s.later, s.laterList, 'border-copper']] as const).map(([h, items, c]) => <section key={h} className={`mt-9 border-s-4 ps-5 ${c}`}><h2 className="mb-2 text-2xl">{h}</h2><ul className="grid gap-2">{items.map((i) => <li key={i}>{i}</li>)}</ul></section>)}
      <p className="mt-10 bg-danger/8 px-5 py-4 font-medium text-danger">{s.emergency}</p>
      <section className="mt-10"><h2 className="mb-2 text-2xl">{s.privacy}</h2><p className="mb-4">{shared ? s.privacyShared : s.privacyText}</p>
        {!shared && (sure ? <div className="flex flex-wrap gap-3"><button className="btn bg-danger!" onClick={async () => (await theHome()).erase!()}>{s.resetSure}</button><button className="btn btn-line" onClick={() => setSure(false)}>{s.cancel}</button></div> : <button className="btn btn-line" onClick={() => setSure(true)}>{s.reset}</button>)}
      </section>
    </Narrow>
  );
}
