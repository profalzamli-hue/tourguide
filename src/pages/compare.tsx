import { useExperiences, perText, Skeleton } from '../components/cards';
import { ExpPhoto } from '../components/photo';
import { Narrow } from '../components/ui';
import { day, duration, list, money, people } from '../i18n';
import { Link, useApp } from '../router';
/** Two to four experiences side by side, with the same questions answered for each. */
export function Compare() {
  const { t, locale: l, params } = useApp(), c = t.compare, want = (params.get('x') ?? '').split(',').filter(Boolean).slice(0, 4), all = useExperiences({}, 100);
  const rows = all && want.map((s) => all.find((e) => e.slug === s)).filter((e) => !!e);
  if (!rows) return <Narrow><h1 className="mb-6 text-3xl sm:text-5xl">{c.title}</h1><Skeleton n={2} /></Narrow>;
  if (rows.length < 2) return <Narrow><h1 className="text-3xl sm:text-5xl">{c.title}</h1><p className="mt-2 mb-6 text-lg">{c.few}</p><Link to="search" className="btn">{t.svc.open}</Link></Narrow>;
  type E = (typeof rows)[number];
  const lines: [string, (e: E) => string][] = [[c.price, (e) => `${money(e.price_halalas, l)} ${perText(e, t)}`], [c.next, (e) => (e.next_at ? day(e.next_at, l) : t.exp.noDates)], [t.exp.duration, (e) => duration(e.duration_min, l)], [t.exp.effort, (e) => t.exp.efforts[e.effort] ?? '—'], [t.exp.max, (e) => people(e.max_group, l)], [t.steps.fit, (e) => (e.fit?.length ? list(e.fit.map((f) => t.steps.fits[f]), l) : c.ask)], [t.exp.languages, (e) => (e.languages?.length ? list(e.languages.map((x) => t.languages[x]), l) : '—')], [c.place, (e) => e.place], [c.by, (e) => e.provider], [t.reviews.title, (e) => (e.reviews ? `${e.stars} (${e.reviews})` : c.none)]];
  return <div className="mx-auto max-w-6xl px-4.5 py-8 sm:px-8 sm:py-14"><h1 className="text-3xl sm:text-5xl">{c.title}</h1><p className="mt-2 text-lg">{c.lead}</p>
    <div className="compare mt-6" tabIndex={0} role="region" aria-label={c.title}><table data-n={rows.length}><thead><tr><td />{rows.map((e) => <th key={e.id} scope="col"><Link to={`experiences/${e.slug}`} className="grid gap-2"><ExpPhoto scene={e.scene} plain className="aspect-[4/3] rounded-xl" sizes="16rem" /><span className="link">{e.title}</span></Link></th>)}</tr></thead>
      <tbody>{lines.map(([name, of]) => { const cells = rows.map(of), same = new Set(cells).size === 1; return <tr key={name} data-same={same || undefined}><th scope="row">{name}</th>{cells.map((x, i) => <td key={i}>{x}</td>)}</tr>; })}</tbody>
      <tfoot><tr><td />{rows.map((e) => <td key={e.id}><Link to={`experiences/${e.slug}`} className="btn w-full">{t.compare.open}</Link></td>)}</tr></tfoot></table></div></div>;
}
