import type { CSSProperties, ReactNode } from 'react';
import { By, photos, srcSetOf } from './photo';
import { useApp } from '../router';
/** Our "found it" advertisement: everything is dim and soft but the one thing we are talking about.
 *  Always 4:5. `box` is left, top, width, height in percent of the frame; `at` places the photograph in it. */
export type Focus = { photo: string; at?: string; box: [number, number, number, number] };
export function FocusAd({ of, children, className = '' }: { of: Focus; children: ReactNode; className?: string }) {
  const { locale: l } = useApp(), [x, y, w, h] = of.box, clear: CSSProperties = { clipPath: `inset(${y}% ${100 - x - w}% ${100 - y - h}% ${x}% round .9rem)` };
  const picture = (soft: boolean) => <img src={`photos/${of.photo}.webp`} srcSet={srcSetOf(of.photo)} sizes={soft ? '20rem' : '(min-width: 48rem) 40rem, 100vw'} alt={soft ? '' : photos[of.photo][l]} loading="lazy" className="size-full object-cover" style={{ objectPosition: of.at ?? photos[of.photo].focus }} />;
  return (
    <article className={`focus group relative isolate aspect-[4/5] max-[24rem]:aspect-[2/3] md:max-xl:aspect-[1/2] overflow-hidden rounded-[1.75rem] bg-deep text-ivory ${className}`}>
      <div aria-hidden className="absolute inset-0 blur-[2px] brightness-[.5] saturate-[.75]">{picture(true)}</div>
      <div aria-hidden className="absolute inset-0 bg-linear-to-b from-[#10180a]/75 via-transparent to-[#10180a]/85" />
      <div className="focus-clear absolute inset-0" style={clear}>{picture(false)}</div>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="focus-frame absolute overflow-visible" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} fill="none" stroke="#cfd944" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">{['M0 14V0H12', 'M88 0H100V14', 'M100 86V100H88', 'M12 100H0V86'].map((d) => <path key={d} d={d} vectorEffect="non-scaling-stroke" />)}</svg>
      {children}<By name={of.photo} className="end-4 top-4" />
    </article>
  );
}
export function AdText({ big, price, children }: { big: string; price?: string; children?: ReactNode }) {
  return <div className="absolute inset-x-6 bottom-6 grid gap-3 sm:inset-x-7 sm:bottom-7 md:max-xl:inset-x-5"><h3 className="text-[1.75rem] leading-[1.35] font-light text-ivory! sm:text-[2rem] md:max-xl:text-[1.35rem]">{big}</h3>{price && <p className="-mt-2 text-ivory/90">{price}</p>}{children}</div>;
}
