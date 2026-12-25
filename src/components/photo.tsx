import { useApp } from '../router';
import { Scene } from './scene';
import data from '../photos.json';
/** Every photograph, with its photographer, its page and its licence (docs/PHOTOS.md is written from the same file).
 *  `place` is true only when the photo was taken in Asir. `head` and `note` belong to the pictures shown in the studio. */
export type PhotoGroup = 'mountains' | 'villages' | 'homes';
type Both = { ar: string; en: string };
/** A picture with no page is an illustration, and says so wherever it is shown. */
export type PhotoInfo = Both & { w: number; h: number; place: boolean; author: string; author_en?: string; page: string; licence: string; licence_url: string; focus: string; group?: PhotoGroup; trip?: string; head?: Both; note?: Both };
export const photos = data as unknown as Record<string, PhotoInfo>;
/** Which photograph stands for a trip or a service. The picture follows the activity. */
const forScene: Record<string, string> = {
  towers: 'rijal', qatt: 'pillar', juniper: 'juniper', fog: 'fog', ridge: 'two', valley: 'cycling', souk: 'souk', dinner: 'dinner', feast: 'feast', oldtown: 'abha', summits: 'habala', spices: 'honey', terraces: 'dawn', trails: 'hiking',
  museum: 'museum', breakfast: 'breakfast', cooking: 'cooking', camera: 'photographer', film: 'video', car: 'car', fourwheel: 'fourwheel', driver: 'driver', airport: 'airport', resort: 'resort', house: 'house', fire: 'samar', majlis: 'majlis', gift: 'gift', flowers: 'flowers',
};
export const authorOf = (p: PhotoInfo, l: 'ar' | 'en') => (l === 'en' && p.author_en) || p.author;
export const photoOf = (scene: string): string | undefined => (photos[forScene[scene]] ? forScene[scene] : undefined);
/** The small copy for small places, the full one where it is needed. */
export const srcSetOf = (name: string) => `photos/s/${name}.webp ${Math.min(640, photos[name].w)}w, photos/${name}.webp ${photos[name].w}w`;
export function Photo({ name, className = '', plain, eager, sizes = '(min-width: 64rem) 30rem, 92vw', focus }: { name: string; className?: string; plain?: boolean; eager?: boolean; sizes?: string; focus?: string }) {
  const { locale: l } = useApp(), p = photos[name];
  return <img src={`photos/${name}.webp`} srcSet={srcSetOf(name)} sizes={sizes} alt={plain ? '' : p[l]} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} width={p.w} height={p.h} className={`block w-full object-cover ${className}`} style={{ objectPosition: focus ?? p.focus }} />;
}
/** The picture of a trip or a service: its photograph, or our own drawing when there is none. */
export function ExpPhoto({ scene, className = '', plain, label, sizes, eager }: { scene: string; className?: string; plain?: boolean; label?: string; sizes?: string; eager?: boolean }) {
  const name = photoOf(scene);
  return name ? <Photo name={name} plain={plain} className={className} sizes={sizes} eager={eager} /> : <Scene kind={scene} label={label} className={className} />;
}
/** The photographer's name, quietly on the picture. */
export function By({ name, className = '' }: { name: string; className?: string }) {
  const { t, locale: l } = useApp(), p = photos[name];
  if (!p.author) return null;
  return <a href={p.page} target="_blank" rel="noreferrer" className={`by ${className}`}>{t.hero.by}: <bdi>{authorOf(p, l)}</bdi></a>;
}
export function PhotoCredit({ name, className = '', short }: { name: string; className?: string; short?: boolean }) {
  const { t, locale: l } = useApp(), p = photos[name];
  if (!p.page) return <p className={`text-sm ${className}`}>{!short && `${p[l]}. `}{t.studio.made}</p>;
  return <p className={`text-sm ${className}`}>{!short && `${p[l]}. `}{t.aseer.photo}: <a className="underline underline-offset-4" href={p.page} target="_blank" rel="noreferrer"><bdi>{authorOf(p, l)}</bdi></a>{l === 'ar' ? '، ' : ', '}<a className="underline underline-offset-4" href={p.licence_url} target="_blank" rel="noreferrer"><bdi>{p.licence}</bdi></a>{!p.place && <span className="block">{t.hero.elsewhere}</span>}</p>;
}
