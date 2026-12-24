import type { FormEvent } from 'react';
import { useQuery, type Me } from '../db';
import { num, today } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { ExperienceCard, ProviderCard, Skeleton, useExperiences, useProviders } from '../components/cards';
import { MountainProfile, type Destination } from '../components/profile';

export function useDestinations() {
  const { locale: l } = useApp();
  return useQuery<Destination>(`select slug, name_${l} as name, summary_${l} as summary, elevation_m, elevation_source from destinations order by sort`);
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
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pt-4 sm:pt-8">
        <h1 className="text-[2.6rem] leading-[1.2] sm:text-7xl">{t.tagline}</h1>
        <form onSubmit={search} className="mt-5 grid max-w-3xl grid-cols-2 items-end gap-3 sm:grid-cols-[1.5fr_1fr_.7fr_auto]" role="search">
          <label className="col-span-2 grid gap-1 font-medium sm:col-span-1">{h.search}
            <select name="dest" className="input"><option value="">{h.any}</option>{destinations?.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select>
          </label>
          <label className="grid gap-1 font-medium">{h.date}<input type="date" name="date" min={today()} className="input" /></label>
          <label className="grid gap-1 font-medium">{t.search.party_}<select name="party" className="input" defaultValue="2">{Array.from({ length: 14 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
          <button className="btn col-span-2 sm:col-span-1">{h.go}</button>
        </form>
      </section>

      <div className="mt-2">{destinations ? <MountainProfile destinations={destinations} selected={at?.slug ?? ''} t={t} /> : <Boot />}</div>

      {at && (
        <section className="relative bg-forest text-ivory" aria-labelledby="place">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 pt-6 pb-12 md:grid-cols-[1fr_1.4fr] md:gap-16 md:pb-16">
            <div>
              <h2 id="place" className="text-4xl text-ivory sm:text-5xl">{at.name}</h2>
              {at.elevation_m && <p className="mt-2 text-xl text-sand"><bdi>{num(at.elevation_m)}</bdi> {h.unit} {h.above}</p>}
              <p className="mt-4 max-w-lg text-lg">{at.summary}</p>
              <p className="mt-5 text-sm text-sand">{h.schematic}{at.elevation_source && <> {h.source}: <a className="underline underline-offset-4" dir="ltr" href={`https://${at.elevation_source}`} target="_blank" rel="noreferrer">{at.elevation_source.split('/')[0]}</a></>}</p>
            </div>
            <div>
              <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6"><h3 className="text-2xl text-ivory">{h.here}</h3><Link to="search" params={{ dest: at.slug }} className="grid min-h-11 content-center text-sand underline underline-offset-4">{h.all}</Link></div>
              {here && (here.length ? <div className="grid gap-8 sm:grid-cols-2 sm:gap-6">{here.map((e) => <ExperienceCard key={e.id} e={e} onDark />)}</div> : <p className="border-s-4 border-copper ps-5 text-lg">{h.none}</p>)}
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-5 py-14 md:py-20">
        <Head title={h.soon} to="search" label={h.all} />
        {soon ? <div className="grid-cards">{soon.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <Skeleton n={3} />}
      </section>

      <section className="mx-auto grid max-w-6xl gap-14 px-5 pb-14 md:grid-cols-2 md:gap-16 md:pb-20">
        <div><Head title={h.guides} to="search" params={{ type: 'guides' }} label={h.allGuides} />{guides ? guides.slice(0, 3).map((p) => <ProviderCard key={p.id} p={p} />) : <Skeleton tall={false} />}</div>
        <div><Head title={h.companies} to="search" params={{ type: 'companies' }} label={h.allCompanies} />{companies ? companies.slice(0, 3).map((p) => <ProviderCard key={p.id} p={p} />) : <Skeleton n={2} tall={false} />}</div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 border-t border-sand px-5 py-14 md:grid-cols-[1fr_1.4fr] md:gap-16 md:py-20">
        <h2 className="text-3xl sm:text-4xl">{h.trustTitle}</h2>
        <ol className="grid gap-7">
          {h.trust.map(([title, text], i) => (
            <li key={title} className="grid grid-cols-[2.5rem_1fr]"><span className="font-display text-3xl leading-none font-semibold text-copper" aria-hidden>{i + 1}</span><div><h3 className="text-xl leading-tight">{title}</h3><p className="mt-1">{text}</p></div></li>
          ))}
        </ol>
      </section>

      {me !== undefined && (!me || me.roles.every((r) => r === 'tourist')) && (
        <section className="bg-sand"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10"><div><h2 className="text-2xl">{h.joinTitle}</h2><p className="mt-1">{h.joinText}</p></div><Link to="account" className="btn">{h.joinCta}</Link></div></section>
      )}
    </>
  );
}
function Head({ title, to, params, label }: { title: string; to: string; params?: Record<string, string>; label: string }) {
  return <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6"><h2 className="text-3xl">{title}</h2><Link to={to} params={params} className="link grid min-h-11 content-center">{label}</Link></div>;
}
function Boot() {
  const { t } = useApp();
  return <div className="grid h-[21rem] place-items-center bg-mist/15 px-8 text-center sm:h-[26rem]" role="status">{t.boot.first}</div>;
}
