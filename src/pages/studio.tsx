import { useEffect, useRef, useState } from 'react';
import { PhotoCredit, photos, type PhotoGroup } from '../components/photo';
import { Link, useApp } from '../router';

const all = Object.keys(photos), groups: PhotoGroup[] = ['mountains', 'villages', 'homes'];
const leads: Record<PhotoGroup, string> = { mountains: 'hiking', villages: 'heritage', homes: 'craft' };

/** Asir in pictures: a wall, a full-screen show, and a card the visitor makes and keeps. Nothing here is sent anywhere. */
export function Studio() {
  const { t } = useApp(), s = t.studio;
  const [group, setGroup] = useState<PhotoGroup | ''>(''), [open, setOpen] = useState<{ name: string; play: boolean }>(), [chosen, setChosen] = useState('village');
  const card = useRef<HTMLElement>(null), list = all.filter((n) => !group || photos[n].group === group);
  const make = (name: string) => { setChosen(name); setOpen(undefined); requestAnimationFrame(() => { card.current?.scrollIntoView(); card.current?.querySelector('h2')?.focus({ preventScroll: true }); }); };
  return (
    <div className="mx-auto grid max-w-6xl gap-3 px-3 pt-4 pb-3 sm:gap-4">
      <section className="rounded-[1.75rem] bg-deep p-4 text-ivory sm:p-8">
        <div className="grid gap-5 px-2 pt-4 pb-7 sm:pt-8 sm:pb-10"><h1 className="text-5xl text-ivory! sm:text-7xl">{s.title}</h1><p className="max-w-xl text-xl">{s.lead}</p>
          <button className="btn btn-lime w-fit" onClick={() => setOpen({ name: list[0], play: true })}>{s.play}</button></div>
        <div role="group" aria-label={s.filter} className="mb-5 flex flex-wrap gap-2 px-2">{(['', ...groups] as const).map((g) => <button key={g} aria-pressed={group === g} onClick={() => setGroup(g)} className="min-h-11 rounded-full border border-ivory/40 px-4 hover:border-ivory aria-pressed:border-lime aria-pressed:bg-lime aria-pressed:font-semibold aria-pressed:text-stone">{g ? s.groups[g] : s.all}</button>)}</div>
        <ul className="columns-2 gap-3 sm:gap-4 lg:columns-3">{list.map((n) => <Tile key={n} name={n} onOpen={() => setOpen({ name: n, play: false })} />)}</ul>
      </section>
      <section ref={card} className="panel p-5 sm:p-10"><Card name={chosen} onChoose={setChosen} /></section>
      <section className="panel-sky flex flex-wrap items-center justify-between gap-6 p-6 sm:p-10"><div className="max-w-xl"><h2 className="text-2xl">{s.photographer}</h2><p className="mt-1">{s.photographerText}</p></div><Link to="search" className="btn">{t.aseer.choose}</Link></section>
      <p className="px-2 text-sm">{s.rights} <Link to="credits" className="link">{t.aseer.credits}</Link></p>
      {open && <Show list={list} start={open.name} playing={open.play} onClose={() => setOpen(undefined)} onMake={make} />}
    </div>
  );
}

function Tile({ name, onOpen }: { name: string; onOpen: () => void }) {
  const { locale: l } = useApp(), p = photos[name];
  return <li className="mb-3 break-inside-avoid sm:mb-4"><button onClick={onOpen} className="group block w-full text-start"><img src={`photos/${name}.webp`} alt="" width={p.size[0]} height={p.size[1]} loading="lazy" className="h-auto w-full rounded-2xl" /><span className="block px-1 pt-2 pb-1 leading-snug group-hover:underline group-hover:underline-offset-4">{p[l]}</span></button></li>;
}

function Show({ list, start, playing, onClose, onMake }: { list: string[]; start: string; playing: boolean; onClose: () => void; onMake: (name: string) => void }) {
  const { t, locale: l } = useApp(), s = t.studio, box = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(Math.max(0, list.indexOf(start))), [play, setPlay] = useState(playing);
  const name = list[at], p = photos[name], step = (by: number) => setAt((i) => (i + by + list.length) % list.length);
  useEffect(() => { const d = box.current!; d.showModal(); document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; d.close(); }; }, []);
  useEffect(() => { new Image().src = `photos/${list[(at + 1) % list.length]}.webp`; if (!play) return; const timer = setTimeout(() => step(1), 5000); return () => clearTimeout(timer); }, [at, play]);
  const round = 'grid size-12 place-items-center rounded-full border border-ivory/50 hover:border-ivory hover:bg-white/10';
  return (
    <dialog ref={box} aria-label={s.title} onCancel={(e) => { e.preventDefault(); onClose(); }} className="m-0 h-dvh max-h-none w-screen max-w-none bg-[#0b1007] text-ivory"
      onKeyDown={(e) => { const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (by) { setPlay(false); step(l === 'ar' ? -by : by); } }}>
      <div className="grid h-full grid-rows-[1fr_auto]">
        <img key={name} src={`photos/${name}.webp`} alt={p[l]} className="show-in size-full min-h-0 object-contain" />
        <div className="grid gap-3 p-4 pb-6 sm:grid-cols-[1fr_auto] sm:items-end sm:px-8">
          <div aria-live={play ? 'off' : 'polite'}><p className="font-display text-xl">{p[l]}</p><PhotoCredit name={name} short className="text-ivory/85" /></div>
          <div className="flex flex-wrap items-center gap-2">
            <button className={round} aria-label={s.prev} onClick={() => { setPlay(false); step(-1); }}><Arrow className="ltr:rotate-180" /></button>
            <button className={round} aria-label={play ? s.pause : s.resume} onClick={() => setPlay(!play)}><svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden><path d={play ? 'M7 5h3.500v14H7ZM13.500 5H17v14h-3.500Z' : 'M8 5l11 7-11 7Z'} /></svg></button>
            <button className={round} aria-label={s.next} onClick={() => { setPlay(false); step(1); }}><Arrow className="rtl:rotate-180" /></button>
            <button className="btn btn-lime" onClick={() => onMake(name)}>{s.makeOf}</button>
            <Link to="search" params={{ category: leads[p.group] }} className="grid min-h-11 content-center px-2 underline underline-offset-4">{s.trips[p.group]}</Link>
            <button className="min-h-11 px-2 underline underline-offset-4" onClick={onClose}>{s.close}</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
const Arrow = ({ className }: { className: string }) => <svg viewBox="0 0 24 24" className={`size-5 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>;

const SIZE = 1080;
/** The card is drawn in the page itself, so the visitor's own photo never leaves the device. */
function Card({ name, onChoose }: { name: string; onChoose: (n: string) => void }) {
  const { t, locale: l } = useApp(), s = t.studio, canvas = useRef<HTMLCanvasElement>(null);
  const [words, setWords] = useState(s.sample), [own, setOwn] = useState<ImageBitmap>(), [bad, setBad] = useState(false), [saved, setSaved] = useState(false);
  useEffect(() => setOwn(undefined), [name]);
  useEffect(() => {
    let live = true;
    void (async () => {
      let picture: CanvasImageSource & { width: number; height: number };
      if (own) picture = own; else { const i = new Image(); i.src = `photos/${name}.webp`; try { await i.decode(); } catch { return; } picture = i; }
      await Promise.all([document.fonts.load("500 80px 'Alexandria Variable'", words || 'ع'), document.fonts.load("400 28px 'IBM Plex Sans Arabic'", 'عA')]).catch(() => {});
      const g = canvas.current?.getContext('2d'); if (!live || !g) return;
      const k = Math.max(SIZE / picture.width, SIZE / picture.height), w = picture.width * k, h = picture.height * k, edge = l === 'ar' ? SIZE - 80 : 80, far = SIZE - edge;
      g.drawImage(picture, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
      const shade = g.createLinearGradient(0, SIZE * 0.3, 0, SIZE); shade.addColorStop(0, 'rgb(16 24 10 / 0)'); shade.addColorStop(0.6, 'rgb(16 24 10 / .72)'); shade.addColorStop(1, 'rgb(16 24 10 / .94)'); g.fillStyle = shade; g.fillRect(0, 0, SIZE, SIZE);
      g.direction = l === 'ar' ? 'rtl' : 'ltr'; g.textAlign = 'start'; g.fillStyle = '#fbfcf6'; g.font = "500 78px 'Alexandria Variable'";
      const lines = wrap(g, words.trim(), SIZE - 160); lines.forEach((line, i) => g.fillText(line, edge, SIZE - 190 - (lines.length - 1 - i) * 112));
      g.fillStyle = '#cfd944'; g.fillRect(80, SIZE - 134, SIZE - 160, 3);
      g.font = "400 30px 'IBM Plex Sans Arabic'"; g.fillStyle = '#fbfcf6'; g.fillText(s.mark, edge, SIZE - 78);
      if (!own) { g.textAlign = 'end'; g.font = "400 24px 'IBM Plex Sans Arabic'"; g.fillText(s.by, far, SIZE - 78); }
    })();
    return () => { live = false; };
  }, [name, own, words, l]);
  const save = () => canvas.current!.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], 'asir-card.jpg', { type: 'image/jpeg' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); setSaved(true); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000); setSaved(true);
  }, 'image/jpeg', 0.92);
  return (
    <div className="grid gap-7 md:grid-cols-2 md:gap-12">
      <canvas ref={canvas} width={SIZE} height={SIZE} role="img" aria-label={`${s.preview}: ${own ? s.ownPhoto : photos[name][l]}`} className="aspect-square w-full rounded-3xl bg-sand" />
      <div className="grid content-start gap-5"><div><h2 tabIndex={-1} className="text-3xl font-light outline-none sm:text-4xl">{s.card}</h2><p className="mt-1">{s.cardText}</p></div>
        <label className="grid gap-1.5 font-medium">{s.words}<input className="input font-normal" maxLength={60} value={words} onChange={(e) => { setWords(e.target.value); setSaved(false); }} /></label>
        <fieldset><legend className="mb-2 font-medium">{s.pick}</legend><div className="grid grid-cols-6 gap-2">{all.map((n) => <label key={n} className="relative block cursor-pointer"><input type="radio" name="card-photo" className="peer absolute inset-0 size-full cursor-pointer opacity-0" checked={!own && n === name} onChange={() => { setOwn(undefined); setSaved(false); onChoose(n); }} /><img src={`photos/${n}.webp`} alt={photos[n][l]} loading="lazy" className="aspect-square w-full rounded-xl object-cover outline-offset-2 peer-checked:outline-3 peer-checked:outline-forest peer-focus-visible:outline-3 peer-focus-visible:outline-copper" /></label>)}</div></fieldset>
        <div className="grid gap-1"><label className="btn btn-line w-fit cursor-pointer focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-copper">{s.own}<input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setOwn(await createImageBitmap(f)); setBad(false); setSaved(false); } catch { setBad(true); } }} /></label><p className="text-sm">{s.ownText}</p>{bad && <p role="alert" className="note note-bad">{s.ownBad}</p>}</div>
        <div className="flex flex-wrap items-center gap-4"><button className="btn" onClick={save}>{s.save}</button><span role="status">{saved && s.saved}</span></div>
      </div>
    </div>
  );
}
function wrap(g: CanvasRenderingContext2D, text: string, room: number) {
  const lines: string[] = [];
  for (let word of text.split(/\s+/)) {
    while (g.measureText(word).width > room) { let n = word.length; while (g.measureText(word.slice(0, n)).width > room) n--; lines.push(word.slice(0, n)); word = word.slice(n); }
    const last = lines.at(-1); if (last && g.measureText(`${last} ${word}`).width <= room) lines[lines.length - 1] = `${last} ${word}`; else lines.push(word);
  }
  return lines.slice(0, 4);
}
