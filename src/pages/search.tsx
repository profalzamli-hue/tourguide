import { useEffect, useState, type ChangeEvent } from 'react';
import { ExperienceCard, ProviderCard, Skeleton, useExperiences, useProviders, type Args } from '../components/cards';
import { Doors } from '../components/doors';
import { opened, searched } from '../signals';
import { DayPick } from '../components/daypick';
import { day, money, num, people } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { doorOf } from '../unit';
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
  const filtered = ['q', 'dest', 'category', 'lang', 'date', 'party', 'max', 'effort', 'fit'].some((k) => get(k));
  const cat = get('category'), door = cat in t.svc.doors ? cat : cat ? doorOf(cat) : '', inside = door ? Object.keys(t.categories).filter((c) => doorOf(c) === door) : [];
  const rest = Object.fromEntries([...params].filter(([k]) => k !== 'category'));
  const label = 'grid content-start gap-1 font-medium';
  const u = t.ui, exp = type === 'experiences', place = places?.find((d) => d.slug === get('dest'))?.name;
  const [open, setOpen] = useState(false);
  return (
    <div className="mx-auto max-w-6xl px-4.5 py-7 sm:px-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3"><h1 className="text-3xl sm:text-5xl">{t.svc.title}</h1>
        <nav aria-label={s.typeLabel} className="tabs">{types.map((x) => <Link key={x} to="search" params={{ ...Object.fromEntries(params), type: x }} aria-current={x === type ? 'page' : undefined}>{s.types[x]}</Link>)}</nav></div>
      {exp && <><Doors line at={door} params={rest} />{inside.length > 1 && <div role="group" aria-label={s.category} className="mt-2 flex flex-wrap gap-2">{[door, ...inside].map((c) => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => set('category', c)}>{c === door ? t.svc.all : t.categories[c]}</button>)}</div>}<div className="mt-4"><DayPick key={get('date') ? 1 : 0} value={args.date ?? ''} set={(v) => set('date', v)} /></div></>}
      <button className="mt-3 flex min-h-12 w-full items-center justify-between gap-4 rounded-xl bg-[#e4efed] px-4 text-start md:hidden" aria-expanded={open} aria-controls="refine" onClick={() => setOpen(!open)}><span className="truncate">{[place ?? t.home.any, args.party ? people(Number(args.party), locale) : ''].filter(Boolean).join(locale === 'ar' ? '، ' : ', ')}</span><span className="link shrink-0">{open ? u.fold : u.change}</span></button>
      <div id="refine" className={`mt-3 grid grid-cols-2 gap-3 md:grid-cols-4 ${open ? '' : 'max-md:hidden'}`}>
        <label className={`${label} col-span-2 md:col-span-1`}>{s.destination}<select {...on('dest')}><option value="">{t.home.any}</option>{places?.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select></label>
        {exp && <><label className={label}>{s.party_}<select {...on('party')}><option value="">{t.svc.all}</option>{Array.from({ length: 20 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
          <label className={label}>{t.svc.budget}<select {...on('max')}><option value="">{t.svc.anyBudget}</option>{[100, 200, 400, 700, 1000].map((n) => <option key={n} value={n}>{t.svc.upTo} {money(n * 100, locale)}</option>)}</select></label>
          <label className={`${label} col-span-2 md:col-span-1`}>{t.steps.fit}<select {...on('fit')}><option value="">{t.steps.fitAny}</option>{Object.entries(t.steps.fits).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></>}
        <details className="group col-span-2 md:col-span-4" open={['q', 'lang', 'sort', 'effort'].some((k) => get(k)) || undefined}>
          <summary className="link min-h-11 cursor-pointer content-center">{s.more}</summary>
          <div className="grid grid-cols-2 gap-3 pt-2 lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
            <label className={`${label} col-span-2 lg:col-span-1`}>{s.text}<input type="search" {...on('q')} /></label>
            <label className={label}>{s.language}<select {...on('lang')}><option value="">{s.anyLanguage}</option>{Object.entries(t.languages).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            {exp && <><label className={label}>{t.svc.effort}<select {...on('effort')}><option value="">{t.svc.anyEffort}</option>{t.exp.efforts.slice(1).map((v, i) => <option key={v} value={i + 1}>{v}</option>)}</select></label>
              <label className={label}>{s.sort}<select {...on('sort')}><option value="">{s.sorts.soon}</option><option value="price">{s.sorts.price}</option></select></label></>}
          </div>
        </details>
      </div>
      {filtered && <ul className="mt-4 flex flex-wrap gap-2">{([['dest', place], ['date', args.date && day(args.date, locale)], ['party', args.party && people(Number(args.party), locale)], ['fit', t.steps.fits[get('fit')] && `${t.steps.fit}: ${t.steps.fits[get('fit')]}`], ['lang', t.languages[get('lang')]], ['category', t.svc.doors[cat]?.[0] ?? t.categories[cat]], ['max', get('max') && `${t.svc.upTo} ${money(Number(get('max')) * 100, locale)}`], ['effort', t.exp.efforts[Number(get('effort'))]], ['q', get('q')]] as [string, string | undefined][]).filter(([k, v]) => get(k) && v).map(([k, v]) => <li key={k}><button className="choice" onClick={() => set(k, '')} aria-label={`${s.removeFilter}: ${v}`}><bdi>{v}</bdi><span aria-hidden className="text-xl leading-none">×</span></button></li>)}</ul>}
      {exp ? <Experiences args={args} filtered={filtered} most={Number(get('max')) || 0} effort={Number(get('effort')) || 0} fit={get('fit')} /> : <Providers args={args} filtered={filtered} />}
      {exp && opened().length >= 2 && <p className="mt-8"><Link to="compare" params={{ x: opened().join(',') }} className="btn btn-line">{t.compare.opened}</Link></p>}
      {exp && <p className="mt-8">{t.svc.quote} {t.choose.ctaText} <Link to="choose" className="link inline-grid min-h-11 content-center">{t.choose.cta}</Link></p>}
    </div>
  );
}
function Count({ n, filtered }: { n: number; filtered: boolean }) {
  const { t, params } = useApp();
  return (
    <>
      <p role="status" className="mt-4 mb-3 flex flex-wrap items-center gap-x-6">{t.search.count}: {num(n)}{filtered && <Link to="search" params={{ type: params.get('type') ?? undefined }} className="link grid min-h-11 content-center">{t.search.clear}</Link>}</p>
      {n === 0 && <div className="note note-warm"><p className="text-xl font-medium">{t.search.none}</p><p>{t.search.noneHint}</p></div>}
    </>
  );
}
type P = { args: Args; filtered: boolean };
function Experiences({ args, filtered, most, effort, fit }: P & { most: number; effort: number; fit: string }) {
  const { t, params } = useApp();
  const rows = useExperiences(args)?.filter((e) => e.slug !== params.get('not') && (!most || e.price_halalas <= most * 100) && (!effort || e.effort <= effort) && (!fit || e.fit?.includes(fit)));
  const empty = rows?.length === 0, asked = params.toString();
  useEffect(() => { if (rows && asked) searched(rows.length, params.get('sort') === 'price'); }, [asked, !!rows]);
  // Relax one condition at a time and say which one, instead of quietly showing something else.
  const otherDates = useExperiences(empty && args.date ? { ...args, date: '' } : { dest: '-' }, 3);
  const elsewhere = useExperiences(empty && args.dest && otherDates?.length === 0 ? { ...args, date: '', dest: '' } : { dest: '-' }, 3);
  const alt = otherDates?.length ? otherDates : elsewhere;
  return rows ? <><Count n={rows.length} filtered={filtered} /><div className="grid-cards" id="results">{rows.map((e) => <ExperienceCard key={e.id} e={e} params={{ party: args.party, date: args.date }} />)}</div>
    {empty && !!alt?.length && <section className="mt-10"><h2 className="mb-5 text-2xl">{otherDates?.length ? t.search.altDate : t.search.altDest}</h2><div className="grid-cards">{alt.map((e) => <ExperienceCard key={e.id} e={e} />)}</div></section>}</> : <div className="mt-8"><Skeleton /></div>;
}
function Providers({ args, filtered }: P) {
  const { t } = useApp(), guides = useProviders('guide', args), companies = useProviders('company', args);
  if (!guides || !companies) return <div className="mt-8"><Skeleton tall={false} /></div>;
  return <><Count n={guides.length + companies.length} filtered={filtered} />{([[t.search.guides, guides], [t.search.companies, companies]] as const).map(([h, rows]) => !!rows.length && <section key={h} className="mb-8"><h2 className="mb-3 text-2xl">{h}</h2><div className="grid gap-3 md:grid-cols-2">{rows.map((p) => <div key={p.id} className="panel px-5"><ProviderCard p={p} /></div>)}</div></section>)}</>;
}
