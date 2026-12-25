import { useState } from 'react';
import { useApp } from '../router';
import { PhotoCredit, photos, srcSetOf } from './photo';
import './promise.css';

const places = ['village', 'house', 'tanomah', 'coffeeman'];
const Img = ({ name, sizes, focus }: { name: string; sizes: string; focus?: string }) => <img src={`photos/${name}.webp`} srcSet={srcSetOf(name)} sizes={sizes} width={photos[name].w} height={photos[name].h} alt="" loading="lazy" decoding="async" style={{ objectPosition: focus ?? photos[name].focus }} />;

/** Four curtains over four real places. Pointing or tapping opens one, and one is always open. */
export function Curtains() {
  const v = useApp().t.vow, [at, setAt] = useState(0);
  return <div><div className="vow">{v.words.map(([word, text], i) => <button key={word} type="button" aria-expanded={i === at} onClick={() => setAt(i)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setAt(i); }} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setAt(i); }}><Img name={places[i]} focus={places[i] === 'coffeeman' ? '50% 22%' : undefined} sizes="(min-width: 48rem) 44rem, 96vw" /><span className="vow-word">{word}</span><span className="vow-text">{text}</span></button>)}</div>
    <div className="mt-2 px-2 text-sm text-stone/80"><PhotoCredit name={places[at]} short /></div></div>;
}

/** Three promises to try: a picture that stays covered, a booking as the guide sees it, and the numbers that come first. */
export function TryIt() {
  const { t } = useApp(), v = t.vow, [allow, setAllow] = useState(0), [when, setWhen] = useState(1);
  return <div className="try-block"><div className="try">
    <article><h3>{v.photo}</h3><div className="veil" data-state={['none', 'mine', 'publish'][allow]}><Img name="two" sizes="(min-width: 62rem) 22rem, 92vw" /><p aria-live="polite">{v.photoSays[allow]}</p></div><div className="try-pick" role="group" aria-label={v.photo}>{v.photoPick.map((x, i) => <button key={x} type="button" aria-pressed={i === allow} onClick={() => setAllow(i)}>{x}</button>)}</div><p>{v.photoText}</p></article>
    <article><h3>{v.data}</h3><div className="try-pick" role="group" aria-label={v.data}>{v.dataPick.map((x, i) => <button key={x} type="button" aria-pressed={i === when} onClick={() => setWhen(i)}>{x}</button>)}</div><dl className="pass" aria-live="polite">{v.rows.map(([name, value, from, to]) => <div key={name}><dt>{name}</dt><dd>{when >= Number(from) && when <= Number(to) ? value : <span className="shut">{when > Number(to) && Number(to) > 0 ? v.gone : v.hidden}</span>}</dd></div>)}</dl><p>{v.dataText}</p></article>
    <article><h3>{v.help}</h3><div className="calls">{t.care.numbers.map(([n, name]) => <a key={n} href={`tel:${n}`}><b><bdi>{n}</bdi></b><span>{name}</span></a>)}</div><p>{v.helpText}</p></article>
  </div></div>;
}
