import { useEffect, type MouseEvent } from 'react';
import { Wordmark } from '../components/logo';
import { authorOf, By, Photo, photos } from '../components/photo';
import { mag, type Chapter } from '../guide-text';
import { num } from '../i18n';
import { Link, useApp } from '../router';
import './guide.css';

/** The guest's magazine: read here, or kept as a PDF made from this same page (scripts/guide.mjs). */
export function GuidePage() {
  const { locale: l, t } = useApp(), m = mag[l];
  useEffect(() => { document.documentElement.dataset.mag = ''; return () => { delete document.documentElement.dataset.mag; }; }, []);
  const jump = (e: MouseEvent<HTMLAnchorElement>) => { e.preventDefault(); const to = document.getElementById(e.currentTarget.hash.slice(1)); to?.scrollIntoView(); to?.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true }); };
  const pic = (n: string) => (photos[n] ? n : 'village');
  const Go = ({ to, className, children }: { to: string; className?: string; children: string }) => { const [path, q] = to.split('?'); return <Link to={path} params={q ? Object.fromEntries(new URLSearchParams(q)) : undefined} className={className}>{children}</Link>; };
  // The cover, the letter and this list come first, so the first chapter is page 4 in the PDF; the numbers are the same on the screen.
  const rows = [...m.chapters.map((c) => [c.id, c.time, c.title]), ['manners', '', m.manners.title], ['support', '', m.support.title], ['partners', '', m.partners.title]].map((r, i) => [...r, num(i + 4)]);
  return (
    <article className="mag" lang={l}>
      <section className="mag-cover" aria-labelledby="mag-name">
        <Photo name={pic('hero-tall')} plain eager sizes="100vw" className="mag-cover-photo mag-tall" /><Photo name={pic('hero')} plain eager sizes="100vw" className="mag-cover-photo mag-wide" /><span aria-hidden className="mag-cover-shade" />
        <div className="mag-mast"><Wordmark className="h-auto w-40 sm:w-52" arrow="#e2b877" /><p>{m.issue}</p></div>
        <div className="mag-cover-text"><h1 id="mag-name" tabIndex={-1}>{m.name}</h1><p>{m.slogan}</p><div className="no-print mt-7 flex flex-wrap gap-3"><a href="#mag-contents" onClick={jump} className="btn btn-lime">{m.open}</a><a href={`guide/asir-${l}.pdf`} download className="btn hero-ghost">{m.pdf}</a></div></div>
        <By name={pic('hero')} className="end-4 bottom-4" />
      </section>
      <section className="mag-page mag-letter"><div>{m.opening.map((p, i) => <p key={i} className={i ? '' : 'mag-lead'}>{p}</p>)}<p className="mag-honest">{m.honest}</p></div></section>
      <section id="mag-contents" className="mag-page mag-contents" aria-labelledby="mag-c"><h2 id="mag-c" tabIndex={-1}>{m.contents}</h2><ol>{rows.map(([id, time, title, page]) => <li key={id}><a href={`#mag-${id}`} onClick={jump}><span>{title}</span><small>{time}<b>{page}</b></small></a></li>)}</ol></section>
      {m.chapters.map((c, i) => <Piece key={c.id} c={c} n={i + 4} />)}
      <section id="mag-manners" className="mag-page mag-manners"><figure className="relative"><Photo name={pic('ardah')} sizes="(min-width: 64rem) 76rem, 92vw" className="mag-band" /><By name={pic('ardah')} className="end-3 bottom-3" /></figure><h2 tabIndex={-1}>{m.manners.title}</h2><ul>{m.manners.list.map(([h, p]) => <li key={h}><h3>{h}</h3><p>{p}</p></li>)}</ul></section>
      <section id="mag-support" className="mag-page mag-two"><div><h2 tabIndex={-1}>{m.support.title}</h2><p className="mag-sub">{m.support.text}</p><dl>{m.support.list.map(([h, p]) => <div key={h}><dt>{h}</dt><dd>{p}</dd></div>)}</dl></div><aside><h3>{m.soon.title}</h3><ul>{m.soon.list.map((x) => <li key={x}>{x}</li>)}</ul></aside></section>
      <section id="mag-partners" className="mag-page mag-partners"><h2 tabIndex={-1}>{m.partners.title}</h2><p className="mag-sub">{m.partners.lead}</p><dl>{m.partners.list.map(([h, p]) => <div key={h}><dt>{h}</dt><dd>{p}</dd></div>)}</dl><Link to="jobs" className="link inline-grid min-h-11 content-center">{m.partners.go}</Link></section>
      <section className="mag-end"><Photo name={pic('dawn')} plain sizes="100vw" className="mag-cover-photo" /><span aria-hidden className="mag-cover-shade" /><div className="mag-cover-text"><h2>{m.end}</h2><div className="mt-7"><Link to="day" className="btn btn-lime">{m.endGo}</Link></div></div></section>
      <section className="mag-page mag-colophon"><p>{m.colophon}</p><h3>{m.credit}</h3><ul>{[...new Set(['hero', ...m.chapters.map((c) => c.photo), 'ardah', 'dawn'].map(pic))].map((n) => <li key={n}>{photos[n][l]}: <a href={photos[n].page || undefined} target="_blank" rel="noreferrer"><bdi>{authorOf(photos[n], l) || t.studio.madeShort}</bdi></a>{photos[n].licence && <>, <bdi>{photos[n].licence}</bdi></>}</li>)}</ul></section>
    </article>
  );
  function Piece({ c, n }: { c: Chapter; n: number }) {
    const name = pic(c.photo);
    return (
      <section id={`mag-${c.id}`} className={`mag-piece ${c.side ? 'mag-side' : 'mag-top'}`} data-shot={c.shot ? '' : undefined}>
        <figure><Photo name={name} sizes="(min-width: 64rem) 60vw, 100vw" /><By name={name} className="end-3 bottom-3" /></figure>
        <div className="mag-text"><p className="mag-time">{c.time}</p><h2 tabIndex={-1}>{c.title}</h2><p className="mag-scene">{c.scene}</p>
          <ol className="mag-steps">{c.steps.map(([press, see]) => <li key={press}><p><span className="sr-only">{m.press}: </span><strong>{press}</strong></p><p><span className="mag-see">{m.see}: </span>{see}{/[.؟?]$/.test(see) ? '' : '.'}</p></li>)}</ol>
          <p className="mag-alt"><strong>{m.alt}: </strong>{c.alt}</p>
          <p className="mag-foot"><Go to={c.go[1]} className="link inline-grid min-h-11 content-center">{c.go[0]}</Go><a href="#mag-contents" onClick={jump} className="mag-folio" aria-label={`${m.top}، ${num(n)}`}>{num(n)}</a></p></div>
        {c.shot && <img className="mag-shot" src={`guide/${l}-${c.shot}.webp`} width={390} height={760} loading="lazy" alt={`${m.see}: ${c.steps[0][1]}`} />}
      </section>
    );
  }
}
