import { ExpPhoto } from './photo';
import { Link, useApp } from '../router';
const picture: Record<string, string> = { outdoors: 'ridge', culture: 'souk', table: 'dinner', camera: 'camera', transport: 'car', stays: 'resort', evenings: 'fire', gifts: 'gift' };
/** The eight ways in. On the services page the same doors sit in one line above the results. */
export function Doors({ line, at, params }: { line?: boolean; at?: string; params?: Record<string, string> }) {
  const { t } = useApp();
  return <ul className={line ? 'doors-line' : 'doors'} aria-label={t.svc.doorsLabel}>{Object.entries(t.svc.doors).map(([k, [name, text]]) => <li key={k}><Link to="search" params={{ ...params, category: at === k ? undefined : k }} aria-current={at === k ? 'true' : undefined} className="door group"><ExpPhoto scene={picture[k]} plain className="absolute inset-0 h-full" sizes={line ? '14rem' : '(min-width: 64rem) 22rem, 46vw'} /><span aria-hidden className="door-shade" /><span className="door-text"><span className="leading-snug font-semibold group-hover:underline group-hover:underline-offset-4">{name}</span>{!line && <span className="text-sm text-ivory/90 max-sm:hidden">{text}</span>}</span></Link></li>)}</ul>;
}
