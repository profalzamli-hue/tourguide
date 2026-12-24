import { ExperienceCard, Skeleton, useExperiences } from '../components/cards';
import { Clip } from '../components/clip';
import { AdText, focus, FocusAd } from '../components/focus';
import { Photo, PhotoCredit, photos } from '../components/photo';
import { Scene } from '../components/scene';
import { Narrow } from '../components/ui';
import { num } from '../i18n';
import { Link, useApp } from '../router';

/** The campaign page: one place to choose Asir, and only what the product really offers. */
export function Aseer() {
  const { t, locale: l } = useApp(), a = t.aseer;
  const hikes = useExperiences({ category: 'hiking' }, 2), rides = useExperiences({ category: 'cycling' }, 2);
  const trails = hikes && rides && [...hikes, ...rides];
  const tiles: [string, string, string][] = [['hiking', 'ridge', ''], ['cycling', 'valley', ''], ['heritage', 'village', ''], ['photo', 'fog', ''], ['craft', '', 'qatt'], ['food', '', 'souk']];
  return (
    <div className="mx-auto grid max-w-6xl gap-3 px-3 pt-4 pb-3 sm:gap-4">
      <section className="relative grid min-h-[34rem] overflow-hidden rounded-[1.75rem] text-ivory sm:min-h-[40rem]">
        <Photo name="ridge" eager className="absolute inset-0 h-full" /><div aria-hidden className="absolute inset-0 bg-linear-to-t from-[#10180a] via-[#10180a]/45 to-[#10180a]/25" />
        <div className="relative grid content-end gap-5 p-6 sm:p-12">
          <h1 className="max-w-3xl text-5xl text-ivory! sm:text-7xl">{a.title}</h1><p className="max-w-xl text-xl">{a.lead}</p>
          <div className="flex flex-wrap gap-3"><Link to="search" className="btn btn-lime">{a.choose}</Link><Link to="search" params={{ category: 'hiking' }} className="btn btn-line bg-ivory/95!">{a.hike}</Link></div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3" aria-label={a.what}>
        {tiles.map(([c, photo, scene]) => <Link key={c} to="search" params={{ category: c }} className="group relative grid aspect-[4/3] overflow-hidden rounded-[1.75rem] text-ivory">
          {photo ? <Photo name={photo} plain className="absolute inset-0 h-full" /> : <Scene kind={scene} className="absolute inset-0 h-full" />}
          <span aria-hidden className="absolute inset-0 bg-linear-to-t from-[#10180a]/90 via-[#10180a]/35 to-transparent" /><span className="relative self-end p-4 font-display text-xl group-hover:underline group-hover:underline-offset-4 sm:p-6 sm:text-2xl">{t.categories[c]}</span></Link>)}
      </section>

      <section className="pt-8 sm:pt-12"><h2 className="mb-1 px-2 text-3xl font-light sm:text-4xl">{a.trails}</h2><p className="mb-5 max-w-2xl px-2">{a.trailsText}</p>
        {trails ? <div className="grid gap-3 sm:gap-4 md:grid-cols-2">{trails.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <Skeleton n={2} />}
        <ul className="panel mt-3 grid gap-6 p-6 sm:mt-4 sm:grid-cols-3 sm:p-9">{a.levels.map(([h, text], i) => <li key={h}><span aria-hidden className="mb-3 flex gap-1.5">{[0, 1, 2].map((k) => <span key={k} className={`h-2 flex-1 rounded-full ${k <= i ? 'bg-forest' : 'bg-stone/15'}`} />)}</span><h3 className="text-xl">{h}</h3><p>{text}</p></li>)}</ul>
        <p className="mt-3 mb-4 px-2 text-sm">{a.levelsNote}</p><Clip name="village" />
      </section>

      <Clip name="market" className="mt-6" />
      <section className="pt-8 sm:pt-12"><h2 className="mb-5 px-2 text-3xl font-light sm:text-4xl">{a.more}</h2><div className="grid gap-3 sm:gap-4 md:grid-cols-3">
        <FocusAd of={focus.photographer}><AdText {...a.photoAd}><Link to="search" className="btn btn-lime justify-self-start">{a.withTrip}</Link></AdText></FocusAd>
        <FocusAd of={focus.gift}><AdText {...a.giftAd}><Link to="search" className="btn btn-lime justify-self-start">{a.withTrip}</Link></AdText></FocusAd>
        <FocusAd of={focus.dinner}><AdText {...a.dinnerAd}><Link to="experiences/asiri-dinner" className="btn btn-lime justify-self-start">{a.dinnerCta}</Link></AdText></FocusAd>
      </div></section>

      <section className="panel-dark mt-6 grid gap-8 p-6 sm:p-12 md:grid-cols-[1fr_1.4fr]"><h2 className="text-3xl font-light sm:text-5xl">{a.how}</h2>
        <ol className="grid gap-6">{a.steps.map(([h, text], i) => <li key={h} className="grid grid-cols-[3rem_1fr]"><span aria-hidden className="grid size-9 place-items-center rounded-full bg-lime font-display text-lg leading-none text-stone">{num(i + 1)}</span><div><h3 className="text-xl">{h}</h3><p>{text}</p></div></li>)}</ol>
      </section>
      <PhotoCredit name="ridge" className="px-2" /><PhotoCredit name="slopes" className="px-2" />
      <p className="px-2 text-sm"><Link to="credits" className="link">{a.credits}</Link>{l === 'ar' ? '. ' : '. '}{a.demo}</p>
    </div>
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
