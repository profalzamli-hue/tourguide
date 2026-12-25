import { useEffect, useRef, useState } from 'react';
import { photos, srcSetOf } from './photo';
import { useApp } from '../router';
/** Videos published on X by their owners. The full video plays in X's own player, with the owner's name on it; we copy nothing and load nothing
 *  from X until the visitor asks for it. What moves on the page before that is our own: three licensed photographs of the same subject. */
export const clips = {
  world: { id: '2134936561989071047', by: 'ardara_sa', shots: ['abha', 'dusk', 'hero'] }, market: { id: '2130050415060541666', by: 'ardara_sa', shots: ['souk', 'honey', 'museum'] },
  winter: { id: '2126280588885991665', by: 'Discoveraseer', shots: ['dawn', 'fog', 'two'] }, village: { id: '2100897194643497382', by: 'asda_aseer', shots: ['tanomah', 'ardah', 'namas'] },
  story: { id: '2083093538774945876', by: 'asda_aseer', shots: ['coffeeman', 'aseer', 'qahwa'] }, tanomah: { id: '2075521330506604906', by: 'asda_aseer', shots: ['tanomah', 'valley', 'fog'] }, build: { id: '2014639666209657314', by: 'asda_aseer', shots: ['rijal', 'houses', 'pillar'] },
  rise: { id: '2009110331373637803', by: 'asda_aseer', shots: ['ridge', 'dhahran', 'slopes'] }, dawn: { id: '1972286974389346545', by: 'asda_aseer', shots: ['dusk', 'sunrise', 'abha'] }, moment: { id: '2002288277911376221', by: 'asda_aseer', shots: ['hero', 'green', 'village'] }, season: { id: '1968754070379790409', by: 'asda_aseer', shots: ['two', 'souk', 'falls'] },
} as const;
type Name = keyof typeof clips;
const all = Object.keys(clips) as Name[], X = 'https://platform.twitter.com';
const shotsOf = (n: Name) => { const s = clips[n].shots.filter((x) => photos[x]); return s.length ? s : ['slopes']; };
const saving = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
/** One frame in the light, the next one waiting at its edge. Resting the pointer or one tap sets the scene moving; only one moves at a time, and it stops when it leaves the screen. */
export function Cinema({ start = 'world' }: { start?: Name }) {
  const { t, locale: l } = useApp(), c = t.cinema, [at, setAt] = useState(0), names = [start, ...all.filter((n) => n !== start)], [on, setOn] = useState(false), [full, setFull] = useState<Name>();
  const rail = useRef<HTMLUListElement>(null), rest = useRef<ReturnType<typeof setTimeout>>(undefined), box = useRef<HTMLElement>(null);
  useEffect(() => { const o = new IntersectionObserver(([e]) => { if (!e.isIntersecting) setOn(false); }, { threshold: 0.25 }); o.observe(box.current!); return () => { o.disconnect(); clearTimeout(rest.current); }; }, []);
  const go = (i: number) => { const n = (i + names.length) % names.length, el = rail.current!.children[n] as HTMLElement; setOn(false); setAt(n); el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', inline: 'start', block: 'nearest' }); };
  const settle = () => { const r = rail.current!, edge = r.getBoundingClientRect(); let best = 0, near = Infinity; [...r.children].forEach((e, i) => { const b = e.getBoundingClientRect(), d = Math.abs(l === 'ar' ? b.right - edge.right : b.left - edge.left); if (d < near) { near = d; best = i; } }); if (best !== at) { setAt(best); setOn(false); } };
  return (
    <section ref={box} className="cinema panel-dark overflow-hidden py-7 sm:py-10" aria-labelledby="cinema">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 px-5 sm:px-10"><div><h2 id="cinema" className="text-3xl sm:text-5xl">{c.title}</h2><p className="mt-1">{c.text}</p></div>
        <div className="flex gap-2"><button className="round" aria-label={c.prev} onClick={() => go(at - 1)}><Arrow className="ltr:rotate-180" /></button><button className="round" aria-label={c.next} onClick={() => go(at + 1)}><Arrow className="rtl:rotate-180" /></button></div></div>
      <ul ref={rail} className="rail" onScroll={() => { clearTimeout(rest.current); rest.current = setTimeout(settle, 120); }}>{names.map((n, i) => { const live = i === at && on; return (
        <li key={n} className="frame group" data-live={live || undefined} data-at={i === at || undefined}
          onPointerEnter={(e) => { if (e.pointerType !== 'mouse' || saving()) return; clearTimeout(rest.current); rest.current = setTimeout(() => { setAt(i); setOn(true); }, 200); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') { clearTimeout(rest.current); setOn(false); } }}>
          {shotsOf(n).map((s, k) => (k === 0 || live ? <img key={s} src={`photos/${s}.webp`} srcSet={srcSetOf(s)} sizes="(min-width: 48rem) 68vw, 82vw" alt="" loading="lazy" style={{ objectPosition: photos[s].focus, '--k': k } as React.CSSProperties} className="shot" /> : null))}
          <button className="absolute inset-0 z-1 cursor-pointer rounded-[inherit] outline-offset-[-6px]" aria-label={`${live ? c.stop : c.preview}. ${c.alts[n]}`} aria-pressed={live} onClick={() => { if (i !== at) { go(i); setOn(true); } else setOn(!live); }} />
          <span aria-hidden className="reel z-1">{shotsOf(n).map((s, k) => <i key={s} style={{ '--k': k } as React.CSSProperties} />)}</span>
          {i === at && <button className="btn btn-lime absolute start-5 bottom-5 z-2 gap-2.5 sm:start-8 sm:bottom-8" onClick={() => { setOn(false); setFull(n); }}><Play />{c.play}<span className="sr-only">: {c.alts[n]}</span></button>}
        </li>); })}</ul>
      {full && <Theatre clip={{ kind: 'x', id: clips[full].id, by: clips[full].by, title: c.alts[full] }} onClose={() => { setFull(undefined); requestAnimationFrame(() => rail.current?.querySelector<HTMLElement>('[data-at] .btn')?.focus()); }} />}
    </section>
  );
}
export function Theatre({ clip: k, onClose }: { clip: { kind: 'x' | 'youtube'; id: string; by?: string; title: string }; onClose: () => void }) {
  const { t, locale } = useApp(), c = t.cinema, box = useRef<HTMLDialogElement>(null), frame = useRef<HTMLIFrameElement>(null), [height, setHeight] = useState(680), [off, setOff] = useState(!navigator.onLine);
  useEffect(() => { const look = () => setOff(!navigator.onLine); addEventListener('online', look); return () => removeEventListener('online', look); }, []);
  useEffect(() => { const d = box.current!; d.showModal(); document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; d.close(); }; }, []);
  useEffect(() => { const hear = (e: MessageEvent) => { if (e.origin !== X || e.source !== frame.current?.contentWindow) return; const h = Number(e.data?.['twttr.embed']?.params?.[0]?.height); if (h > 100 && h < 3000) setHeight(Math.ceil(h)); }; addEventListener('message', hear); return () => removeEventListener('message', hear); }, []);
  return (
    <dialog ref={box} aria-label={k.title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === box.current) onClose(); }} className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-[#061413]/94 text-ivory">
      <div className="mx-auto grid w-full max-w-[36rem] gap-3 px-3 py-4"><div className="flex items-center justify-between gap-4"><p className="text-sm">{k.kind === 'x' ? c.source : c.sourceYt} <a href={k.kind === 'x' ? `https://x.com/${k.by ?? 'i'}/status/${k.id}` : `https://www.youtube.com/watch?v=${k.id}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">{c.open}</a></p><button className="round shrink-0" aria-label={c.close} onClick={onClose}><svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
        {off ? <p role="alert" className="note note-warm text-stone">{c.offline} <button className="link min-h-11" onClick={() => setOff(!navigator.onLine)}>{t.again}</button></p> : <iframe ref={frame} title={`${k.title} (${k.kind === 'x' ? 'X' : 'YouTube'})`} src={k.kind === 'x' ? `${X}/embed/Tweet.html?id=${k.id}&lang=${locale}&dnt=true&hideThread=true&theme=dark` : `https://www.youtube-nocookie.com/embed/${k.id}`} style={{ height: k.kind === 'x' ? height : 320 }} className="w-full" allow="autoplay; fullscreen; picture-in-picture" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation" referrerPolicy="strict-origin-when-cross-origin" />}</div>
    </dialog>
  );
}
const Play = () => <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden><path d="M7 4l13 8-13 8Z" /></svg>;
export const Arrow = ({ className }: { className: string }) => <svg viewBox="0 0 24 24" className={`size-5 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
