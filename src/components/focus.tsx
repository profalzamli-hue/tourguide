import type { CSSProperties, ReactNode } from 'react';
import { By, photos } from './photo';
import { useApp } from '../router';
/** Our "found it" advertisement: everything is dim and soft but the one thing we are talking about.
 *  Always 4:5. `box` is left, top, width, height in percent of the frame; `at` places the photograph in it. */
export type Focus = { photo: string; at?: string; box: [number, number, number, number] };
export function FocusAd({ of, children, className = '' }: { of: Focus; children: ReactNode; className?: string }) {
  const { locale: l } = useApp(), [x, y, w, h] = of.box, clear: CSSProperties = { clipPath: `inset(${y}% ${100 - x - w}% ${100 - y - h}% ${x}% round .9rem)` };
  const picture = (soft: boolean) => <img src={`photos/${of.photo}.webp`} alt={soft ? '' : photos[of.photo][l]} loading="lazy" className="size-full object-cover" style={{ objectPosition: of.at ?? photos[of.photo].focus }} />;
  return (
    <article className={`focus group relative isolate aspect-[4/5] overflow-hidden rounded-[1.75rem] bg-deep text-ivory ${className}`}>
      <div aria-hidden className="absolute inset-0 blur-[2px] brightness-[.5] saturate-[.75]">{picture(true)}</div>
      <div aria-hidden className="absolute inset-0 bg-linear-to-b from-[#10180a]/75 via-transparent to-[#10180a]/85" />
      <div className="focus-clear absolute inset-0" style={clear}>{picture(false)}</div>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="focus-frame absolute overflow-visible" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} fill="none" stroke="#cfd944" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">{['M0 14V0H12', 'M88 0H100V14', 'M100 86V100H88', 'M12 100H0V86'].map((d) => <path key={d} d={d} vectorEffect="non-scaling-stroke" />)}</svg>
      {children}<By name={of.photo} className="end-4 top-4" />
    </article>
  );
}
export function AdText({ big, children }: { big: string; children?: ReactNode }) {
  return <div className="absolute inset-x-6 bottom-6 grid gap-4 sm:inset-x-7 sm:bottom-7"><h3 className="text-[1.75rem] leading-[1.35] font-light text-ivory! sm:text-[2rem]">{big}</h3>{children}</div>;
}
