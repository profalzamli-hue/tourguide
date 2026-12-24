import type { FormEvent } from 'react';
import { useRead, type Me } from '../db';
import { num, today } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { ExperienceCard, ProviderCard, Skeleton, useExperiences, useProviders } from '../components/cards';
import { Clip } from '../components/clip';
import { Photo } from '../components/photo';
import { MountainProfile, type Destination } from '../components/profile';

export function useDestinations() {
  const { locale: l } = useApp();
  return useRead<Destination>('destination_list', { p_lang: l });
}

export function Home({ me, place }: { me: Me | null | undefined; place?: string }) {
  const { t, locale, params } = useApp();
  const h = t.home;
  const destinations = useDestinations();
  const wanted = place ?? params.get('d');
  const at = destinations && (destinations.find((d) => d.slug === wanted) ?? destinations.find((d) => d.slug === 'al-soudah'));
  const here = useExperiences({ dest: at?.slug ?? '-' }, 2);
  const soon = useExperiences({}, 6);
  const guides = useProviders('guide'), companies = useProviders('company');
  const search = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    go(href(locale, 'search', { dest: String(f.get('dest')), date: String(f.get('date')), party: String(f.get('party')) }));
  };
  const cut = t.tagline.search(locale === 'ar' ? / مع / : / with /), hour = Number(new Date().toLocaleString('en', { hour: 'numeric', hour12: false, timeZone: 'Asia/Riyadh' }));
  return (
    <div className="mx-auto grid max-w-6xl gap-3 px-3 pt-4 pb-3 sm:gap-4 sm:pt-8">
      <section className="grid items-center gap-5 lg:grid-cols-[1fr_1.25fr] lg:gap-8">
        <div className="px-2 pt-4 lg:pt-0">
          {me && <p className="mb-2 text-lg">{hour >= 4 && hour < 12 ? h.morning : h.evening}{locale === 'ar' ? '، ' : ', '}<bdi>{me.full_name}</bdi></p>}
          <h1 className="text-[2.7rem] sm:text-6xl">{t.tagline.slice(0, cut)}<span className="block text-forest">{t.tagline.slice(cut)}</span></h1>
          <form onSubmit={search} className="panel mt-7 grid grid-cols-2 items-end gap-3 p-4 sm:p-5" role="search">
            <label className="col-span-2 grid gap-1 font-medium">{h.search}
              <select name="dest" className="input"><option value="">{h.any}</option>{destinations?.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select>
            </label>
            <label className="grid gap-1 font-medium">{h.date}<input type="date" name="date" min={today()} className="input" /></label>
            <label className="grid gap-1 font-medium">{t.search.party_}<select name="party" className="input" defaultValue="2">{Array.from({ length: 14 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
            <button className="btn btn-lime col-span-2">{h.go}</button>
          </form>
        </div>
        <div className="panel-dark overflow-hidden">
          {destinations ? <><div className="px-6 pt-6 sm:px-8 sm:pt-7"><h2 id="place" className="text-4xl font-light sm:text-5xl">{at?.name}</h2><p className="mt-1 text-sm text-ivory/80">{h.schematic}</p></div><MountainProfile destinations={destinations} selected={at?.slug ?? ''} t={t} /></> : <Boot />}
        </div>
      </section>

      <Clip name="world" />

      {at && (
        <section className="grid gap-3 sm:gap-4 md:grid-cols-3" aria-labelledby="place">
          <div className="panel-sky flex flex-col justify-between gap-8 p-6 sm:p-7">
            {at.elevation_m ? <div><p>{h.above}</p><p className="mt-1 font-display text-6xl font-light"><bdi>{num(at.elevation_m)}</bdi> <span className="text-3xl">{h.unit}</span></p>{at.elevation_source && <p className="mt-2 text-sm">{h.source}: <a className="underline underline-offset-4" dir="ltr" href={`https://${at.elevation_source}`} target="_blank" rel="noreferrer">{at.elevation_source.split('/')[0]}</a></p>}</div> : <p className="font-display text-4xl font-light">{at.name}</p>}
            <div><p className="text-lg">{at.summary}</p><Link to="search" params={{ dest: at.slug }} className="btn mt-5">{h.all}</Link></div>
          </div>
          <div className="md:col-span-2">
            <h3 className="sr-only">{h.here}</h3>
            {here ? here.length ? <div className={`grid h-full gap-3 sm:gap-4 ${here.length > 1 ? 'sm:grid-cols-2' : ''}`}>{here.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <p className="panel grid h-full content-center p-8 text-lg">{h.none}</p> : <Skeleton n={2} />}
          </div>
        </section>
      )}

      <Link to="aseer" className="group relative grid min-h-72 overflow-hidden rounded-[1.75rem] text-ivory sm:min-h-80"><Photo name="slopes" plain className="absolute inset-0 h-full" /><span aria-hidden className="absolute inset-0 bg-linear-to-t from-[#10180a]/95 via-[#10180a]/50 to-[#10180a]/10" /><span className="relative grid content-end gap-2 p-6 sm:p-10"><span className="font-display text-3xl font-light sm:text-5xl">{t.aseer.trails}</span><span className="max-w-xl text-lg">{t.aseer.trailsText}</span><span className="btn btn-lime mt-2 w-fit">{t.aseer.open}</span></span></Link>
      <Link to="studio" className="group panel grid items-center gap-5 p-4 sm:grid-cols-[1fr_1.3fr] sm:p-5"><span className="grid gap-1 px-2 sm:px-5"><span className="font-display text-3xl font-light group-hover:underline group-hover:underline-offset-8 sm:text-4xl">{t.studio.title}</span><span>{t.studio.lead}</span></span><span aria-hidden className="grid grid-cols-3 gap-2">{['dhahran', 'pillar', 'road'].map((n) => <Photo key={n} name={n} plain className="h-36 rounded-2xl sm:h-48" />)}</span></Link>

      <Clip name="winter" />

      <section className="pt-10 sm:pt-14">
        <Head title={h.soon} to="search" label={h.all} />
        {soon ? <div className="grid-cards">{soon.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <Skeleton n={3} />}
      </section>

      <section className="grid gap-3 pt-10 sm:gap-4 sm:pt-14 md:grid-cols-2">
        <div className="panel p-5 sm:p-7"><Head title={h.guides} to="search" params={{ type: 'guides' }} label={h.allGuides} />{guides ? guides.slice(0, 3).map((p) => <ProviderCard key={p.id} p={p} />) : <Skeleton tall={false} />}</div>
        <div className="panel p-5 sm:p-7"><Head title={h.companies} to="search" params={{ type: 'companies' }} label={h.allCompanies} />{companies ? companies.slice(0, 3).map((p) => <ProviderCard key={p.id} p={p} />) : <Skeleton n={2} tall={false} />}</div>
      </section>

      <section className="panel grid gap-8 p-6 sm:p-10 md:grid-cols-[1fr_1.5fr] md:gap-14">
        <h2 className="text-3xl font-light sm:text-4xl">{h.trustTitle}</h2>
        <ol className="grid gap-7">
          {h.trust.map(([title, text], i) => (
            <li key={title} className="grid grid-cols-[3rem_1fr]"><span className="grid size-9 place-items-center rounded-full bg-lime font-display text-lg leading-none" aria-hidden>{i + 1}</span><div><h3 className="text-xl leading-tight">{title}</h3><p className="mt-1">{text}</p></div></li>
          ))}
        </ol>
      </section>

      <Link to="invest" className="group panel flex flex-wrap items-center justify-between gap-5 p-6 sm:p-10"><span className="grid max-w-xl gap-1"><span className="font-display text-2xl group-hover:underline group-hover:underline-offset-8 sm:text-3xl">{t.invest.title}</span><span>{t.invest.lead}</span></span><span className="btn btn-lime">{t.invest.nav}</span></Link>

      {me !== undefined && (!me || me.roles.every((r) => r === 'tourist')) && (
        <section className="panel-sky flex flex-wrap items-center justify-between gap-6 p-6 sm:p-10"><div><h2 className="text-2xl">{h.joinTitle}</h2><p className="mt-1">{h.joinText}</p></div><Link to="jobs" className="btn">{h.joinCta}</Link></section>
      )}
    </div>
  );
}
function Head({ title, to, params, label }: { title: string; to: string; params?: Record<string, string>; label: string }) {
  return <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 px-1"><h2 className="text-2xl font-light sm:text-3xl">{title}</h2><Link to={to} params={params} className="link grid min-h-11 content-center">{label}</Link></div>;
}
function Boot() {
  const { t } = useApp();
  return <div className="grid h-[24rem] place-items-center px-8 text-center sm:h-[30rem]" role="status">{t.boot.first}</div>;
}
