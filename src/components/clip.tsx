import { useEffect, useRef, useState } from 'react';
import { Photo } from './photo';
import green from '../green.webp';
import { useApp } from '../router';
/** Videos published on X by their owners. They play in X's own embedded post, with the owner's name on it; we copy nothing,
 *  and nothing is loaded from X until the visitor asks for it. The picture behind the button is ours, not a frame of the video. */
export const clips = {
  world: { id: '2134936561989071047', by: 'ardara_sa', photo: '' }, market: { id: '2130050415060541666', by: 'ardara_sa', photo: 'coffee' },
  winter: { id: '2126280588885991665', by: 'Discoveraseer', photo: 'fog' }, village: { id: '2100897194643497382', by: 'asda_aseer', photo: 'ridge' },
} as const;
const X = 'https://platform.twitter.com';
export function Clip({ name, className = '' }: { name: keyof typeof clips; className?: string }) {
  const { t, locale } = useApp(), c = clips[name], text = t.clips[name], [on, setOn] = useState(false), [height, setHeight] = useState(760), frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (!on) return;
    frame.current?.focus();
    const hear = (e: MessageEvent) => { if (e.origin !== X || e.source !== frame.current?.contentWindow) return; const h = Number(e.data?.['twttr.embed']?.params?.[0]?.height); if (h > 100 && h < 3000) setHeight(Math.ceil(h)); };
    addEventListener('message', hear); return () => removeEventListener('message', hear);
  }, [on]);
  if (on) return <section aria-label={text.title} className={`grid justify-items-center ${className}`}><iframe ref={frame} title={`${text.title} (X)`} src={`${X}/embed/Tweet.html?id=${c.id}&lang=${locale}&dnt=true&hideThread=true&theme=light`} style={{ height }} className="w-full max-w-[550px]" allow="fullscreen; picture-in-picture" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation" referrerPolicy="strict-origin-when-cross-origin" /></section>;
  return (
    <section className={`relative isolate grid min-h-80 overflow-hidden rounded-[1.75rem] text-ivory ${className}`}>
      {c.photo ? <Photo name={c.photo} plain className="absolute inset-0 -z-10 h-full" /> : <img src={green} alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover" />}
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-[#10180a]/95 via-[#10180a]/60 to-[#10180a]/25" />
      <div className="grid content-end gap-2 p-6 sm:p-9"><h2 className="max-w-2xl text-3xl font-light text-ivory! sm:text-4xl">{text.title}</h2><p className="max-w-xl">{text.text}</p>
        <button className="btn btn-lime mt-2 w-fit gap-2.5" onClick={() => setOn(true)}><svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden><path d="M7 4l13 8-13 8Z" /></svg>{t.clips.play}<span className="sr-only">: {text.title}</span></button>
        <p className="text-sm text-ivory/85">{t.clips.from} <bdi dir="ltr">@{c.by}</bdi></p></div>
    </section>
  );
}
/** All the videos in one place: one large, the others a tap away. */
export function Clips() {
  const { t } = useApp(), [at, setAt] = useState<keyof typeof clips>('world');
  return (
    <section className="grid gap-3 sm:gap-4 lg:grid-cols-[1.9fr_1fr]" aria-label={t.home.watch}>
      <Clip key={at} name={at} className="lg:min-h-[27rem]" />
      <div className="panel p-4 sm:p-5"><h2 className="px-1 text-2xl font-light">{t.home.watch}</h2><p className="mb-3 px-1">{t.home.watchText}</p><ul className="grid gap-1" aria-label={t.clips.pick}>{(Object.keys(clips) as (keyof typeof clips)[]).map((k) => <li key={k}><button aria-pressed={k === at} onClick={() => setAt(k)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-start hover:bg-white aria-pressed:bg-deep aria-pressed:text-ivory"><span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-lime text-stone"><svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor"><path d="M7 4l13 8-13 8Z" /></svg></span>{t.clips[k].title}</button></li>)}</ul></div>
    </section>
  );
}
