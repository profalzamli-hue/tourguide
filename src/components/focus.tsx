import type { CSSProperties, ReactNode } from 'react';
import { photos } from './photo';
import { Scene } from './scene';
import { useApp } from '../router';
/** Our "found it" advertisement: everything is dim and soft but the one thing we are talking about.
 *  Always 4:5, so the frame stays on its subject. `box` is left, top, width, height in percent. */
export type Focus = { photo?: string; scene?: string; at?: string; zoom?: [number, string]; box: [number, number, number, number] };
export const focus = {
  guide: { photo: 'ridge', at: '55% 50%', box: [27, 42, 46, 25] }, support: { photo: 'village', at: '0% 50%', zoom: [1.9, '0% 53%'], box: [28, 42.5, 22, 18] },
  photographer: { photo: 'slopes', at: '30% 50%', box: [14, 37, 72, 29] }, gift: { scene: 'gift', box: [22, 35, 56, 35] }, dinner: { scene: 'dinner', box: [15, 35, 70, 35] },
} satisfies Record<string, Focus>;
export function FocusAd({ of, children, className = '' }: { of: Focus; children: ReactNode; className?: string }) {
  const { locale: l } = useApp(), [x, y, w, h] = of.box, clear: CSSProperties = { clipPath: `inset(${y}% ${100 - x - w}% ${100 - y - h}% ${x}%)` };
  const picture = (soft: boolean) => (of.photo ? <img src={`photos/${of.photo}.webp`} alt={soft ? '' : photos[of.photo][l]} loading="lazy" className="size-full object-cover" style={{ objectPosition: of.at, ...(of.zoom && { scale: of.zoom[0], transformOrigin: of.zoom[1] }) }} /> : <Scene kind={of.scene!} className="h-full" />);
  return (
    <article className={`relative isolate aspect-[4/5] overflow-hidden rounded-[1.75rem] bg-deep text-ivory ${className}`}>
      <div aria-hidden className="absolute -inset-3 blur-[5px] brightness-[.5] saturate-[.6]">{picture(true)}</div>
      <div className="absolute inset-0" style={clear}>{picture(false)}</div>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute overflow-visible" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} fill="none" stroke="#cfd944" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">{['M0 18V0H16', 'M84 0H100V18', 'M100 82V100H84', 'M16 100H0V82'].map((d) => <path key={d} d={d} vectorEffect="non-scaling-stroke" />)}</svg>
      {children}
    </article>
  );
}
export function AdText({ small, big, below, children }: { small: string; big: string; below: string; children?: ReactNode }) {
  return <><header className="absolute inset-x-6 top-6 sm:inset-x-8 sm:top-8"><p className="text-xl">{small}</p><h2 className="mt-1 text-[1.85rem] leading-[1.35] font-light text-lime! sm:text-4xl">{big}</h2></header><div className="absolute inset-x-6 bottom-6 grid gap-3 sm:inset-x-8 sm:bottom-8"><p className="text-lg leading-snug">{below}</p>{children}</div></>;
}
