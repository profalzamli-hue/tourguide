import { useEffect } from 'react';
import { go, href, useApp } from '../router';
import { dismiss, helped, opened, useOffer, watchTaps } from '../signals';
/** One quiet line of help when a visit shows a snag. It sits above the bottom bar, comes once for each reason, and closes with a tap. */
export function Helper() {
  const { t, locale: l, parts } = useApp(), h = t.helper, k = useOffer();
  useEffect(watchTaps, []);
  if (!k || (k === 'torn' && opened().length < 2) || (k === 'assure' && parts[0] !== 'experiences') || (k === 'doubt' && parts[0] !== 'checkout')) return null;
  const act = { torn: () => { const x = opened().join(','); helped('compare'); go(href(l, 'compare', { x })); }, assure: () => { helped('ask'); document.getElementById('ask')?.scrollIntoView(); document.getElementById('question')?.focus(); },
    doubt: () => { helped('share'); const text = `${h.shareText} ${location.origin}${location.pathname}#/${l}/experiences/${opened().at(-1) ?? ''}`; if (navigator.share) navigator.share({ text }).catch(() => { /* closed */ }); else open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); }, stuck: () => { helped('reload'); location.reload(); } }[k];
  return <aside className="helper" role="status"><p>{h[k][0]}</p><span className="flex items-center gap-3"><button className="link min-h-11" onClick={act}>{h[k][1]}</button><button className="grid size-11 place-items-center" aria-label={h.close} onClick={dismiss}><svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button></span></aside>;
}
