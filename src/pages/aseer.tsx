import { ExperienceCard, Skeleton, useExperiences } from '../components/cards';
import { Cinema } from '../components/clip';
import { AdText, FocusAd } from '../components/focus';
import { Hero } from '../components/hero';
import { Photo, PhotoCredit, photos } from '../components/photo';
import { Narrow } from '../components/ui';
import { useRead } from '../db';
import { money } from '../i18n';
import { perText } from '../unit';
import { Link, useApp } from '../router';

/** Where a visitor chooses: a question, then the experiences that answer it, already in sight below. */
export function Aseer() {
  const { t, locale: l } = useApp(), a = t.aseer, r = t.hero, m = t.memory;
  const near = useExperiences({}, 60), starts = ['juniper-walk', 'stone-houses', 'highland-breakfast', 'tuesday-market'];
  const first = near && starts.map((s) => near.find((e) => e.slug === s)).filter((e) => !!e);
  const trails = near?.filter((e) => e.category === 'hiking' || e.category === 'cycling');
  const added = { photographer: useRead<{ extra_halalas: number }>('extra_offers', { p_lang: l, p_kind: 'photographer' }), gift: useRead<{ extra_halalas: number }>('extra_offers', { p_lang: l, p_kind: 'gift' }) };
  const from = (k: 'photographer' | 'gift') => { const all = [...(added[k] ?? []).map((x) => x.extra_halalas), ...(near ?? []).filter((e) => e.category === k).map((e) => e.price_halalas)]; return near && all.length ? `${t.svc.since} ${money(Math.min(...all), l)}` : undefined; };
  const table = near?.find((e) => e.slug === 'asiri-dinner');
  const choose = () => { document.getElementById('begin')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); document.getElementById('begin-title')?.focus({ preventScroll: true }); };
  return (
    <>
      <Hero name="cover" className="hero-aseer"><h1 className="hero-title hero-ask">{r.question}</h1><p className="hero-line">{r.questionText}</p><div className="mt-6"><button className="btn btn-lime px-8! text-lg" onClick={choose}>{r.choose}</button></div></Hero>
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-3 px-3 pb-3 sm:gap-4">
        <section id="begin" className="scroll-mt-24 pt-6 sm:pt-9" aria-labelledby="begin-title"><div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 px-2"><h2 id="begin-title" tabIndex={-1} className="text-2xl font-light outline-none sm:text-4xl">{r.choices}</h2><Link to="search" className="link inline-grid min-h-11 content-center">{t.svc.open}</Link></div>
          {first ? <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">{first.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <Skeleton n={4} />}</section>
        <section className="pt-9 sm:pt-14" aria-labelledby="trails"><h2 id="trails" className="mb-1 px-2 text-3xl font-light sm:text-5xl">{a.trails}</h2><p className="mb-5 max-w-2xl px-2 text-lg">{a.trailsText}</p>
          {trails ? <div className="grid gap-3 sm:gap-4 md:grid-cols-2">{trails.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <Skeleton n={2} />}
          <ul className="panel mt-3 grid gap-6 p-6 sm:mt-4 sm:grid-cols-3 sm:p-9">{a.levels.map(([h, text], i) => <li key={h}><span aria-hidden className="mb-3 flex gap-1.5">{[0, 1, 2].map((k) => <span key={k} className={`h-2 flex-1 rounded-full ${k <= i ? 'bg-forest' : 'bg-stone/15'}`} />)}</span><h3 className="text-xl">{h}</h3><p>{text}</p></li>)}</ul><p className="mt-3 px-2 text-sm">{a.levelsNote}</p></section>
        <section className="pt-9 sm:pt-14" aria-labelledby="memory"><h2 id="memory" className="mb-5 px-2 text-3xl font-light sm:text-5xl">{a.more}</h2><div className="grid gap-3 sm:gap-4 md:grid-cols-3">
          <FocusAd of={{ photo: 'photographer', box: [18, 26, 64, 36] }}><AdText big={m.photo} price={from('photographer')}><Link to="add/photographer" className="btn btn-lime justify-self-start">{m.photoGo}</Link></AdText></FocusAd>
          <FocusAd of={{ photo: 'gift', box: [18, 16, 64, 38] }}><AdText big={m.gift} price={from('gift')}><Link to="add/gift" className="btn btn-lime justify-self-start">{m.giftGo}</Link></AdText></FocusAd>
          <FocusAd of={{ photo: 'dinner', box: [18, 16, 64, 38] }}><AdText big={m.dinner} price={table && `${money(table.price_halalas, l)} ${perText(table, t)}`}><Link to="experiences/asiri-dinner" className="btn btn-lime justify-self-start">{m.dinnerGo}</Link></AdText></FocusAd></div></section>
        <div className="mt-8 sm:mt-12"><Cinema start="village" /></div>
        <p className="px-2 pt-2 text-sm"><Link to="credits" className="link inline-grid min-h-11 content-center">{a.credits}</Link></p>
      </div>
    </>
  );
}
const facts: [string, string][] = [
  ['المواطن: حصون قرية رُجال وزخرفتها', 'https://www.almowaten.net/?p=2153126'], ['سبق: رجال ألمع في القائمة التمهيدية لليونسكو', 'https://sabq.org/article/Hci4Z8u'], ['سعوديبيديا: القَط العسيري', 'https://saudipedia.com/القط-العسيري'],
  ['عكاظ: حصون النماص', 'https://www.okaz.com.sa/local/na/2259720'], ['الوطن: بلدة ظهران الجنوب القديمة', 'https://www.alwatan.com.sa/article/1111455'], ['سبق: غرامة إطعام قرود البابون', 'https://sabq.org/article/9RYOHSE'],
];
export function Credits() {
  const { aseer: a, studio: s } = useApp().t;
  return <Narrow><h1 className="text-4xl">{a.credits}</h1><p className="mt-2 mb-7">{a.creditsText}</p><ul className="grid gap-6">{Object.keys(photos).map((n) => <li key={n}><Photo name={n} className="aspect-[16/9] rounded-3xl" /><PhotoCredit name={n} className="mt-2" /></li>)}</ul>
    <h2 className="mt-10 mb-2 text-2xl">{s.facts}</h2><ul className="grid">{facts.map(([name, url]) => <li key={url}><a className="link inline-grid min-h-11 content-center" href={url} target="_blank" rel="noreferrer">{name}</a></li>)}</ul></Narrow>;
}
