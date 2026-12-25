import { useEffect, useRef, useState } from 'react';
import { go, href, useApp } from '../router';
import { openPlan } from '../plan';
let wrong = 0;
/** A sheet of glass over the page, with four places for the code. */
export function Gate({ onClose }: { onClose: () => void }) {
  const { t, locale } = useApp(), g = t.gate, box = useRef<HTMLDialogElement>(null), field = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState(''), [state, setState] = useState<'' | 'busy' | 'wrong' | 'offline' | 'wait'>('');
  useEffect(() => { const d = box.current!; d.showModal(); field.current?.focus(); return () => d.close(); }, []);
  const type = async (v: string) => {
    const digits = v.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).replace(/\D/g, '').slice(0, 4); setCode(digits);
    if (digits.length < 4) { if (digits) setState(''); return; }
    setState('busy'); const answer = await openPlan(digits);
    if (answer === 'plan' || answer === 'study' || answer === 'board') { wrong = 0; onClose(); go(href(locale, answer)); return; }
    setCode(''); if (answer === 'wrong' && ++wrong % 5 === 0) { setState('wait'); setTimeout(() => { setState(''); field.current?.focus(); }, 30_000); return; }
    setState(answer); setTimeout(() => field.current?.focus(), 0);
  };
  return (
    <dialog ref={box} aria-labelledby="gate" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === box.current) onClose(); }} className="glass m-auto w-[min(24rem,calc(100vw-2rem))]">
      <div className="grid justify-items-center gap-5 p-8 text-center"><img src="sabr-logo.svg" alt="" width="322" height="145" className="h-auto w-28" /><h2 id="gate" className="text-2xl text-ivory!">{g.title}</h2>
        <label className={`relative block ${state === 'wrong' ? 'shake' : ''}`}><span className="sr-only">{g.code}</span>
          <input ref={field} value={code} onChange={(e) => type(e.target.value)} disabled={state === 'busy' || state === 'wait'} inputMode="numeric" autoComplete="off" maxLength={4} aria-describedby="gate-note" className="absolute inset-0 z-10 size-full opacity-0" />
          <span aria-hidden dir="ltr" className="flex gap-3">{[0, 1, 2, 3].map((i) => <span key={i} className={`pane grid size-14 place-items-center rounded-2xl text-3xl ${i === code.length && state !== 'busy' ? 'pane-on' : ''}`}>{i < code.length ? <span className="size-3 rounded-full bg-lime" /> : ''}</span>)}</span></label>
        <p id="gate-note" role="status" className="min-h-6">{state ? g[state] : g.hint}</p><button className="min-h-11 px-4 underline underline-offset-4" onClick={onClose}>{g.close}</button></div>
    </dialog>
  );
}
