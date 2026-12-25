import { Curtains } from '../components/promise';
import { useEffect, type FormEvent } from 'react';
import { useRead, type Me } from '../db';
import { num, today } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { shopText } from '../shop';
import { ExperienceCard, ProviderCard, Skeleton, useExperiences, useProviders } from '../components/cards';
import { Cinema } from '../components/clip';
import { DayStrip } from '../components/daystrip';
import { Doors } from '../components/doors';
import { Hero } from '../components/hero';
import { DateInput } from '../components/form';
import { Roles } from '../components/roles';
import { Photo } from '../components/photo';
import { MountainProfile, type Destination } from '../components/profile';

export function useDestinations() {
  const { locale: l } = useApp();
  return useRead<Destination>('destination_list', { p_lang: l });
}

export function Home({ me, place }: { me: Me | null | undefined; place?: string }) {
  const { t, locale, params } = useApp(), h = t.home, r = t.hero;
  const destinations = useDestinations();
  const wanted = place ?? params.get('d');
  const at = destinations && (destinations.find((d) => d.slug === wanted) ?? destinations.find((d) => d.slug === 'al-soudah'));
  const here = useExperiences({ dest: at?.slug ?? '-' }, 2);
  const guides = useProviders('guide'), companies = useProviders('company');
  const search = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); go(href(locale, 'search', { dest: String(f.get('dest')), date: String(f.get('date')), party: String(f.get('party')) })); };
  useEffect(() => { if (place && at?.slug === place) document.title = `${at.name} | ${t.title}`; }, [place, at?.name]);
  useEffect(() => { if (place) document.getElementById('terrain')?.scrollIntoView(); }, [place, !!destinations]);
  return (
    <>
      <Hero name="hero" className="hero-home">
        <h1 className="hero-title">{r.title}</h1><p className="hero-line">{t.slogan}</p><p className="mt-1 max-w-xl text-base sm:text-lg">{t.mid.line}</p>
        <div className="mt-6 flex flex-wrap gap-3"><Link to="day" className="btn btn-lime px-8! text-lg">{r.plan}</Link><Link to="search" className="btn hero-ghost text-lg">{r.browse}</Link></div>
        <form onSubmit={search} role="search" className="planner">
          <label>{r.where}<select name="dest" className="input"><option value="">{h.any}</option>{destinations?.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select></label>
          <label>{r.when}<DateInput name="date" min={today()} hint={t.choose.any} /></label>
          <label>{t.search.party_}<select name="party" className="input" defaultValue="2">{Array.from({ length: 14 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
          <button className="btn">{r.go}</button>
        </form>
      </Hero>
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-3 px-3 py-3 sm:gap-4">
        <section className="pt-8 sm:pt-12" aria-labelledby="doors"><div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-2 px-2"><div><h2 id="doors" className="text-3xl font-light sm:text-5xl">{t.svc.title}</h2><p className="mt-1 max-w-2xl text-lg">{t.svc.lead}</p></div><Link to="search" className="link inline-grid min-h-11 content-center">{t.svc.open}</Link></div><Doors /></section>
        <div className="mt-8 sm:mt-14"><DayStrip /></div>
        <div className="mt-6 sm:mt-10"><Roles /></div>
        <section className="mt-9 sm:mt-14" aria-labelledby="vow"><div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 px-2"><div><h2 id="vow" className="text-3xl font-light sm:text-5xl">{t.vow.title}</h2><p className="mt-1 text-lg">{t.vow.lead}</p></div><div className="flex flex-wrap items-center gap-x-4 gap-y-2"><Link to="terms" className="btn">{t.vow.read}</Link><span className="text-sm">{t.vow.draft}</span></div></div><Curtains /></section>
        <section id="terrain" className="grid gap-3 pt-9 sm:gap-4 sm:pt-14" aria-labelledby="terrain-title">
          <div className="px-2"><h2 id="terrain-title" className="text-3xl font-light sm:text-5xl">{r.terrain}</h2><p className="mt-1 text-lg">{r.terrainText} {h.schematic}</p></div>
          <div className="panel-dark overflow-hidden pt-4">{destinations ? <MountainProfile destinations={destinations} selected={at?.slug ?? ''} t={t} /> : <div className="h-80" role="status" aria-label={t.loading} />}</div>
          {at && <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
            <div className="panel-sky flex flex-col justify-between gap-6 p-6 sm:p-7" aria-live="polite"><div><h3 className="text-3xl font-light">{at.name}</h3>{at.elevation_m && <><p className="mt-3">{h.above}</p><p className="font-display text-5xl font-light"><bdi>{num(at.elevation_m)}</bdi> <span className="text-2xl">{h.unit}</span></p>{at.elevation_source && <p className="mt-1 text-sm">{h.source}: <a className="underline underline-offset-4" dir="ltr" href={`https://${at.elevation_source}`} target="_blank" rel="noreferrer">{at.elevation_source.split('/')[0]}</a></p>}</>}</div><div><p className="text-lg">{at.summary}</p><Link to="search" params={{ dest: at.slug }} className="btn mt-5">{h.all}</Link></div></div>
            <div className="md:col-span-2"><h3 className="sr-only">{h.here}</h3>{here ? here.length ? <div className="grid h-full gap-3 sm:grid-cols-2 sm:gap-4">{here.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <p className="panel grid h-full content-center p-8 text-lg">{h.none}</p> : <Skeleton n={2} />}</div></div>}
        </section>
        <div className="mt-6 sm:mt-10"><Cinema /></div>
        <Link to="studio" className="group panel mt-6 grid items-center gap-5 p-3 sm:mt-10 sm:grid-cols-[1fr_1.4fr] sm:p-4"><span className="grid gap-2 px-3 pt-2 sm:px-6"><span className="font-display text-3xl font-light group-hover:underline group-hover:underline-offset-8 sm:text-4xl">{t.studio.title}</span><span className="text-lg">{t.studio.lead}</span></span><span aria-hidden className="grid grid-cols-[1fr_1fr_2.2fr] gap-2">{studioThree.map((n) => <Photo key={n} name={n} plain className="h-40 rounded-2xl sm:h-60" sizes="26rem" />)}</span></Link>
        <Link to="shop" className="group panel-dark mt-3 grid items-center gap-5 p-3 sm:mt-4 sm:grid-cols-[1.4fr_1fr] sm:p-4"><span className="grid grid-cols-3 gap-2 sm:gap-3">{['panel', 'box', 'honey'].map((k) => <img key={k} src={`shop/s/${k}.webp`} alt="" width="480" height="480" loading="lazy" className="aspect-square w-full rounded-[1.3rem] object-cover" />)}</span><span className="grid gap-2 px-3 pb-2 sm:px-6"><span className="font-display text-3xl font-light group-hover:underline group-hover:underline-offset-8 sm:text-4xl">{shopText(locale).title}</span><span className="text-lg">{shopText(locale).homeText}</span></span></Link>
        <section className="panel mt-6 grid gap-8 p-5 sm:mt-10 sm:p-9 lg:grid-cols-[1.2fr_1fr] lg:gap-14"><div><Head title={h.providers} to="search" params={{ type: 'guides' }} label={h.allProviders} />{guides && companies ? <div className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{[...guides.slice(0, 2), ...companies.slice(0, 2)].map((p) => <ProviderCard key={p.id} p={p} />)}</div> : <Skeleton n={2} tall={false} />}</div>
          <div><h2 className="mb-4 text-2xl font-light sm:text-3xl">{h.trustTitle}</h2><ol className="grid gap-5">{h.trust.map(([title, text], i) => <li key={title} className="grid grid-cols-[3rem_1fr]"><span className="grid size-9 place-items-center rounded-full bg-lime font-display text-lg leading-none" aria-hidden>{i + 1}</span><div><h3 className="text-xl leading-tight">{title}</h3><p className="mt-1">{text}</p></div></li>)}</ol></div></section>
        {me !== undefined && (!me || me.roles.every((r) => r === 'tourist')) && <section className="panel-sky mt-3 flex flex-wrap items-center justify-between gap-6 p-6 sm:p-10"><div><h2 className="text-2xl sm:text-3xl">{h.joinTitle}</h2><p className="mt-1">{h.joinText}</p></div><Link to="jobs" className="btn">{h.joinCta}</Link></section>}
      </div>
    </>
  );
}
const studioThree = ['ardah', 'falls', 'two'];
function Head({ title, to, params, label }: { title: string; to: string; params?: Record<string, string>; label: string }) {
  return <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 px-1"><h2 className="text-2xl font-light sm:text-3xl">{title}</h2><Link to={to} params={params} className="link grid min-h-11 content-center">{label}</Link></div>;
}
