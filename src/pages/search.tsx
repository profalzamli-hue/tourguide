import type { ChangeEvent } from 'react';
import { ExperienceCard, ProviderCard, Skeleton, useExperiences, useProviders, type Args } from '../components/cards';
import { Clip } from '../components/clip';
import { DateInput } from '../components/form';
import { day, num, people, today } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { useDestinations } from './home';

const types = ['experiences', 'guides'] as const;
export function Search() {
  const { t, locale, params } = useApp();
  const s = t.search;
  const type = params.get('type') === 'companies' || params.get('type') === 'guides' ? 'guides' as const : 'experiences' as const;
  // The address holds every choice, so results can be shared and the back button restores them.
  const get = (k: string) => params.get(k) ?? '';
  const args: Args = { text: get('q'), dest: get('dest'), category: get('category'), lang: get('lang'), date: /^\d{4}-\d\d-\d\d$/.test(get('date')) ? get('date') : '', party: /^[1-9]\d?$/.test(get('party')) ? get('party') : '', sort: get('sort') };
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); go(href(locale, 'search', p), true); };
  const on = (k: string) => ({ name: k, value: get(k), className: 'input', onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(k, e.target.value) });
  const places = useDestinations();
  const filtered = ['q', 'dest', 'category', 'lang', 'date', 'party'].some((k) => get(k));
  const label = 'grid content-start gap-1 font-medium';
  return (
    <div className="mx-auto max-w-6xl px-3 py-7 sm:py-12">
      <h1 className="px-2 text-5xl">{s.title}</h1>
      <nav aria-label={s.typeLabel} className="tabs mt-5">
        {types.map((x) => <Link key={x} to="search" params={{ ...Object.fromEntries(params), type: x }} aria-current={x === type ? 'page' : undefined}>{s.types[x]}</Link>)}
      </nav>
      <div className="panel mt-3 grid grid-cols-2 gap-3 p-4 sm:p-6 md:grid-cols-4">
        <label className={`${label} ${type === 'experiences' ? 'md:col-span-2' : 'col-span-2 md:col-span-4'}`}>{s.destination}<select {...on('dest')}><option value="">{t.home.any}</option>{places?.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select></label>
        {type === 'experiences' && <label className={`${label} md:col-span-2`}>{t.home.date}<DateInput min={today()} hint={t.choose.any} {...on('date')} /></label>}
        <details className="group col-span-2 md:col-span-4" open={['q', 'category', 'lang', 'sort'].some((k) => get(k)) || matchMedia('(min-width: 64rem)').matches || undefined}>
          <summary className="link min-h-11 cursor-pointer content-center">{s.more}</summary>
          <div className="grid grid-cols-2 gap-3 pt-2 lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
            <label className={`${label} col-span-2 lg:col-span-1`}>{s.text}<input type="search" {...on('q')} /></label>
            <label className={label}>{s.language}<select {...on('lang')}><option value="">{s.anyLanguage}</option>{Object.entries(t.languages).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            {type === 'experiences' && <>
              <label className={label}>{s.category}<select {...on('category')}><option value="">{s.anyCategory}</option>{Object.entries(t.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label className={label}>{s.party}<input type="number" inputMode="numeric" min={1} max={50} {...on('party')} /></label>
              <label className={label}>{s.sort}<select {...on('sort')}><option value="">{s.sorts.soon}</option><option value="price">{s.sorts.price}</option></select></label>
            </>}
          </div>
        </details>
      </div>
      {filtered && <ul className="mt-5 flex flex-wrap gap-2">{([['dest', places?.find((d) => d.slug === get('dest'))?.name], ['date', args.date && day(args.date, locale)], ['party', args.party && people(Number(args.party), locale)], ['lang', t.languages[get('lang')]], ['category', t.categories[get('category')]], ['q', get('q')]] as [string, string | undefined][]).filter(([k, v]) => get(k) && v).map(([k, v]) => <li key={k}><button className="choice" onClick={() => set(k, '')} aria-label={`${s.removeFilter}: ${v}`}><bdi>{v}</bdi><span aria-hidden className="text-xl leading-none">×</span></button></li>)}</ul>}
      {type === 'experiences' ? <Experiences args={args} filtered={filtered} /> : <Providers args={args} filtered={filtered} />}
      {type === 'experiences' && ['hiking', 'cycling'].includes(get('category')) && <Clip name="village" className="mt-8" />}
    </div>
  );
}
function Count({ n, filtered }: { n: number; filtered: boolean }) {
  const { t, params } = useApp();
  return (
    <>
      <p role="status" className="mt-6 mb-3 flex px-2 flex-wrap items-center gap-x-6">{t.search.count}: {num(n)}{filtered && <Link to="search" params={{ type: params.get('type') ?? undefined }} className="link grid min-h-11 content-center">{t.search.clear}</Link>}</p>
      {n === 0 && <div className="note note-warm"><p className="text-xl font-medium">{t.search.none}</p><p>{t.search.noneHint}</p></div>}
    </>
  );
}
type P = { args: Args; filtered: boolean };
function Experiences({ args, filtered }: P) {
  const { t } = useApp();
  const rows = useExperiences(args);
  const empty = rows?.length === 0;
  // Relax one condition at a time and say which one, instead of quietly showing something else.
  const otherDates = useExperiences(empty && args.date ? { ...args, date: '' } : { dest: '-' }, 3);
  const elsewhere = useExperiences(empty && args.dest && otherDates?.length === 0 ? { ...args, date: '', dest: '' } : { dest: '-' }, 3);
  const alt = otherDates?.length ? otherDates : elsewhere;
  return rows ? <><Count n={rows.length} filtered={filtered} /><div className="grid-cards">{rows.map((e) => <ExperienceCard key={e.id} e={e} />)}</div>
    {empty && !!alt?.length && <section className="mt-10"><h2 className="mb-5 text-2xl">{otherDates?.length ? t.search.altDate : t.search.altDest}</h2><div className="grid-cards">{alt.map((e) => <ExperienceCard key={e.id} e={e} />)}</div></section>}</> : <div className="mt-8"><Skeleton /></div>;
}
function Providers({ args, filtered }: P) {
  const { t } = useApp(), guides = useProviders('guide', args), companies = useProviders('company', args);
  if (!guides || !companies) return <div className="mt-8"><Skeleton tall={false} /></div>;
  return <><Count n={guides.length + companies.length} filtered={filtered} />{([[t.search.guides, guides], [t.search.companies, companies]] as const).map(([h, rows]) => !!rows.length && <section key={h} className="mb-8"><h2 className="mb-3 px-2 text-2xl">{h}</h2><div className="grid gap-3 md:grid-cols-2">{rows.map((p) => <div key={p.id} className="panel px-5"><ProviderCard p={p} /></div>)}</div></section>)}</>;
}
