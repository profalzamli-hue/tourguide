import type { ReactNode } from 'react';
import { By, photos, srcSetOf } from './photo';
/** A full-width opening. The mist of the Sarawat lifts off the picture once, then nothing moves by itself. The picture has its own upright crop for phones. */
export function Hero({ name, children, className = '' }: { name: string; children: ReactNode; className?: string }) {
  const tall = photos[`${name}-tall`], p = photos[name];
  return (
    <section className={`hero ${className}`}>
      <picture>{tall && <source media="(max-width: 47.99rem)" srcSet={`photos/${name}-tall.webp`} width={tall.w} height={tall.h} />}<img src={`photos/${name}.webp`} srcSet={srcSetOf(name)} sizes="100vw" alt="" fetchPriority="high" width={p.w} height={p.h} className="hero-photo" style={{ objectPosition: p.focus }} /></picture>
      <span aria-hidden className="mist" /><span aria-hidden className="mist mist-2" /><span aria-hidden className="hero-shade" />
      <div className="hero-body">{children}</div><By name={name} className="end-4 top-4" />
    </section>
  );
}
