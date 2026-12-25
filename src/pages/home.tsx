import { useState, type FormEvent } from 'react';
import { useRead, type Me } from '../db';
import { go, href, Link, useApp } from '../router';
import { ExperienceCard, ProviderCard, Skeleton, useExperiences, useProviders } from '../components/cards';
import { DayPick } from '../components/daypick';
import { DayStrip } from '../components/daystrip';
import { Doors } from '../components/doors';
import { Pending } from '../components/review';
import { Hero } from '../components/hero';
import { Roles } from '../components/roles';
import type { Destination } from '../components/profile';

export function useDestinations() {
  const { locale: l } = useApp();
  return useRead<Destination>('destination_list', { p_lang: l });
}

/** The front page is a wall of four courses: find something, see who looks after you, look out at Asir, and the terms. */
export function Home({ me }: { me: Me | null | undefined }) {
  const { t } = useApp(), h = t.home, u = t.ui;
  const near = useExperiences({}, 4), guides = useProviders('guide'), companies = useProviders('company');
  return (
    <>
      <Hero name="hero" className="hero-home" film><h1 className="hero-title">{t.hero.title}</h1><p className="hero-line">{t.slogan}</p></Hero>
      <div className="sheet"><div className="sheet-in pt-0!">
        <Finder />
        <section className="mt-11 sm:mt-16" aria-labelledby="soon"><Head id="soon" title={u.soon} to="search" label={t.svc.open} />{near ? <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">{near.map((e) => <ExperienceCard key={e.id} e={e} />)}</div> : <Skeleton n={4} />}</section>
        <section className="mt-11 sm:mt-16" aria-labelledby="doors"><h2 id="doors" className="text-3xl sm:text-4xl">{u.kinds}</h2><Doors line /></section>
      </div></div>
      <div aria-hidden className="vista" />
      <div className="sheet"><div className="sheet-in grid grid-cols-[minmax(0,1fr)] gap-12 sm:gap-20">
        <DayStrip />
        <Roles brief />
        <section aria-labelledby="hosts"><Head id="hosts" title={u.people} to="search" params={{ type: 'guides' }} label={h.allProviders} /><p className="-mt-3 mb-4">{u.peopleText} <Link to="trust" className="link">{u.how}</Link></p>{guides && companies ? <div className="grid gap-x-12 sm:grid-cols-2">{[...guides.slice(0, 2), ...companies.slice(0, 2)].map((p, i) => <div key={p.id} className={i % 2 ? 'max-sm:hidden' : ''}><ProviderCard p={p} /></div>)}</div> : <Skeleton n={2} tall={false} />}</section>
      </div></div>
      <Link to="aseer" className="vista vista-tall group"><span className="plaque"><span className="font-display text-3xl font-medium group-hover:underline group-hover:underline-offset-8 sm:text-5xl">{u.view}</span><span className="text-lg">{u.viewText}</span></span></Link>
      <div className="sheet"><div className="sheet-in grid gap-8 md:grid-cols-2 md:gap-14">
        <section className="grid content-start justify-items-start gap-3" aria-labelledby="vow"><h2 id="vow" className="text-3xl">{t.vow.title}</h2><p className="text-lg">{u.charterText}</p><Link to="terms" className="btn btn-line">{t.vow.read}</Link><p className="text-sm"><Pending className="me-2" />{t.vow.draft}</p></section>
        {me !== undefined && (!me || me.roles.every((r) => r === 'tourist')) && <section className="grid content-start justify-items-start gap-3 max-md:border-t max-md:border-stone/15 max-md:pt-8"><h2 className="text-3xl">{h.joinTitle}</h2><p className="text-lg">{h.joinText}</p><Link to="jobs" className="btn btn-line">{h.joinCta}</Link></section>}
      </div></div>
    </>
  );
}
/** One question in three parts and one saffron button. It sits in the first white course, right under the picture. */
function Finder() {
  const { t, locale } = useApp(), u = t.ui, places = useDestinations(), [date, setDate] = useState(''), [party, setParty] = useState(2);
  const search = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); go(href(locale, 'search', { dest: String(new FormData(e.currentTarget).get('dest')) || undefined, date: date || undefined, party: String(party) })); };
  return <form onSubmit={search} role="search" className="finder">
    <label className="grid gap-1 font-medium">{t.hero.where}<select name="dest" className="input"><option value="">{t.home.any}</option>{places?.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select></label>
    <div className="grid gap-1"><span className="font-medium">{u.whenLabel}</span><DayPick value={date} set={setDate} /></div>
    <div className="grid gap-1 max-lg:grid-cols-[1fr_auto] max-lg:items-center"><span className="font-medium">{t.search.party_}</span><span className="flex items-center gap-1" role="group" aria-label={t.search.party_}><button type="button" className="step" aria-label={t.exp.less} disabled={party <= 1} onClick={() => setParty(party - 1)}>−</button><output className="w-10 text-center text-lg font-semibold" aria-live="polite">{party}</output><button type="button" className="step" aria-label={t.exp.plus} disabled={party >= 20} onClick={() => setParty(party + 1)}>+</button></span></div>
    <div className="grid gap-1 lg:pt-7"><button className="btn btn-lime text-lg">{u.go}</button><Link to="day" className="link grid min-h-11 content-center text-center">{u.orDay}</Link></div>
    <p className="text-sm lg:col-span-full lg:-mt-8">{t.mid.line}</p>
  </form>;
}
export function Head({ id, title, to, params, label }: { id?: string; title: string; to: string; params?: Record<string, string>; label: string }) {
  return <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6"><h2 id={id} className="text-3xl sm:text-4xl">{title}</h2><Link to={to} params={params} className="link grid min-h-11 content-center">{label}</Link></div>;
}
