import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { useApp } from '../router';
import { By, photos, srcSetOf } from './photo';
/** The front moves for fifteen seconds: three licensed photographs, five seconds each, then the first one stays.
 *  When the owner of a film gives written permission and the file, put its first fifteen seconds in public/ and name it here: it takes the photographs' place, without sound. */
const FILM = '', SHOTS = ['hero', 'green', 'tanomah'], EACH = 5000;
function Film({ at, onAt }: { at: number; onAt: (n: number) => void }) {
  const { t } = useApp(), [run, setRun] = useState(false);
  useEffect(() => { const c = (navigator as { connection?: { saveData?: boolean } }).connection; if (matchMedia('(prefers-reduced-motion: reduce)').matches || c?.saveData) return; const s = setTimeout(() => setRun(true), 1200); return () => clearTimeout(s); }, []);
  useEffect(() => { if (!run || FILM) return; const s = setTimeout(() => { if (at + 1 < SHOTS.length) onAt(at + 1); else { onAt(0); setRun(false); } }, EACH); return () => clearTimeout(s); }, [run, at]);
  if (!run) return at ? <Shot name={SHOTS[at]} still /> : null;
  return <>{FILM ? <video className="hero-photo" src={FILM} autoPlay muted playsInline onEnded={() => setRun(false)} /> : SHOTS.map((n, i) => (i && i <= at + 1 ? <Shot key={n} name={n} on={i === at} /> : null))}<button className="film-stop" onClick={() => setRun(false)}>{t.hero.stop}</button></>;
}
const Shot = ({ name, on = false, still = false }: { name: string; on?: boolean; still?: boolean }) => <img src={`photos/${name}.webp`} srcSet={srcSetOf(name)} sizes="100vw" alt="" className="film-shot" data-on={on || still || undefined} data-still={still || undefined} style={{ objectPosition: photos[name].focus, transitionDuration: '1.2s' } as CSSProperties} />;
/** A full-width opening. The mist of the Sarawat lifts off the picture once, then nothing moves by itself. The picture has its own upright crop for phones. */
export function Hero({ name, children, className = '', film = false }: { name: string; children: ReactNode; className?: string; film?: boolean }) {
  const tall = photos[`${name}-tall`], p = photos[name], [at, setAt] = useState(0);
  return (
    <section className={`hero ${className}`}>
      <picture>{tall && <source media="(max-width: 47.99rem)" srcSet={`photos/${name}-tall.webp`} width={tall.w} height={tall.h} />}<img src={`photos/${name}.webp`} srcSet={srcSetOf(name)} sizes="100vw" alt="" fetchPriority="high" width={p.w} height={p.h} className="hero-photo" style={{ objectPosition: p.focus }} /></picture>
      {film && <Film at={at} onAt={setAt} />}<span aria-hidden className="mist" /><span aria-hidden className="mist mist-2" /><span aria-hidden className="hero-shade" />
      <div className="hero-body">{children}</div><By name={film ? SHOTS[at] : name} className="end-4 top-4" />
    </section>
  );
}
