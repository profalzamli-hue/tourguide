import { NotFound } from '../app';
import { ActionForm, Area, Choices, Select, Submit, Tick } from '../components/form';
import { By, Photo, photos } from '../components/photo';
import { PartnerTabs } from '../components/mine';
import { Decisions } from '../components/review';
import { Roles } from '../components/roles';
import { Narrow } from '../components/ui';
import { run, useRead, type Me } from '../db';
import { day, list } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { useDestinations } from './home';
import { useAct } from './work';

type Path = 'guide' | 'company' | 'service' | 'photographer' | 'storyteller' | 'support' | 'invest';
const paths: [Path, string, 'kindPartner' | 'kindJob' | 'kindInvest'][] = [['guide', 'guide', 'kindPartner'], ['company', 'soudah', 'kindPartner'], ['service', 'resort', 'kindPartner'], ['photographer', 'photographer', 'kindPartner'], ['storyteller', 'samar', 'kindPartner'], ['support', 'village', 'kindJob'], ['invest', 'terraces', 'kindInvest']];
export function Jobs() {
  const { t, locale: l, params } = useApp(), w = t.work2, at = paths.find(([k]) => k === params.get('path')) ?? paths[0], [k, picture] = at, p = w.paths[k];
  const open = useRead<{ id: string; is_open: boolean }>('opening_list', { p_lang: l })?.find((r) => r.id === k)?.is_open;
  const to = k === 'invest' ? 'invest' : k === 'guide' || k === 'company' ? 'apply' : `jobs/${k}`, closed = open === false;
  return (
    <div className="mx-auto max-w-6xl px-3 py-7 sm:py-12">
      <PartnerTabs at="jobs" /><h1 className="max-w-4xl text-3xl sm:text-5xl">{w.title}</h1><p className="mt-3 mb-6 max-w-2xl text-lg">{w.lead}</p>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-[19rem_1fr]">
        <nav aria-label={t.nav2.jobs} className="grid content-start gap-5">{(['kindPartner', 'kindJob', 'kindInvest'] as const).map((kind) => <div key={kind}><h2 className="mb-2 font-sans text-lg font-semibold">{w[kind]}</h2><ul className="grid grid-cols-2 gap-2 lg:grid-cols-1">{paths.filter(([, , n]) => n === kind).map(([x]) => <li key={x} className="max-lg:only:col-span-2"><a href={href(l, 'jobs', { path: x })} onClick={(e) => { e.preventDefault(); go(href(l, 'jobs', { path: x }), true); }} aria-current={x === k ? 'true' : undefined} className="path"><span className="leading-snug font-medium">{w.paths[x].name}</span></a></li>)}</ul></div>)}</nav>
        <article className="panel overflow-hidden" aria-live="polite">
          <div className="relative isolate grid min-h-72 content-end text-ivory sm:min-h-96"><Photo key={picture} name={photos[picture] ? picture : 'ridge'} plain className="show-in absolute inset-0 -z-10 h-full" sizes="(min-width: 64rem) 62rem, 96vw" /><span aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-[#061413]/95 via-[#061413]/40 to-transparent" /><div className="p-6 sm:p-9"><h2 className="text-3xl text-ivory! sm:text-5xl">{p.name}</h2><p className="mt-2 max-w-2xl text-xl">{p.line}</p></div><By name={photos[picture] ? picture : 'ridge'} className="end-4 top-4" /></div>
          <div className="grid gap-7 p-6 sm:p-9 md:grid-cols-3">{([[w.needs, p.needs], [w.papers, p.papers]] as [string, string[]][]).map(([h, xs]) => <section key={h}><h3 className="mb-2 text-xl">{h}</h3><ul className="list-disc ps-5 marker:text-copper">{xs.map((x) => <li key={x}>{x}</li>)}</ul></section>)}<section><h3 className="mb-2 text-xl">{w.next}</h3><ol className="list-decimal ps-5 marker:font-semibold marker:text-forest">{p.next.map((x) => <li key={x}>{x}</li>)}</ol></section></div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 pb-7 sm:px-9">{closed ? <p className="note note-warm">{t.jobs.closed}</p> : <Link to={to} params={k === 'guide' || k === 'company' ? { kind: k } : undefined} className="btn btn-lime">{k === 'invest' ? t.jobs.invest.cta : w.apply}</Link>}{k !== 'support' && k !== 'invest' && <Link to="terms" params={{ for: k === 'guide' ? 'guide' : 'company' }} className="link inline-grid min-h-11 content-center">{t.nav2.termsRead}</Link>}<p className="min-w-56 flex-1 text-sm">{w.track} {w.demo}</p></div>
        </article>
      </div>
      <div className="mt-4"><Roles to="partner" /></div>
      <div className="mt-10 max-w-3xl"><Decisions only={['commission', 'payout', 'answer', 'licence']} /></div>
    </div>
  );
}
export function JobForm({ me, opening }: { me: Me; opening: string }) {
  const { t } = useApp(), j = t.jobs, act = useAct(), places = useDestinations(), known = opening in t.work2.paths && !['guide', 'company', 'invest'].includes(opening);
  const mine = useRead('my_job', { p_opening: opening }, known), last = mine?.[0];
  if (!known) return <NotFound />;
  if (!mine || !places) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  return (
    <Narrow><p><Link to="jobs" params={{ path: opening }} className="link inline-grid min-h-11 content-center">{j.back}</Link></p><h1 className="text-4xl">{t.work2.paths[opening as Path].name}</h1>
      {last && <div className={`mt-5 note ${last.status === 'declined' ? 'note-bad' : ''}`}><p className="font-semibold">{j.status[last.status]}</p>{last.note && <p className="break-words">{t.account.reason}: <bdi>{last.note}</bdi></p>}</div>}
      {last?.status !== 'submitted' && last?.status !== 'shortlisted' && <><p className="mt-3 mb-7">{j.formText}</p>
        <ActionForm action={act(async (f) => { const bad: Record<string, string> = {}; if (!f.languages?.length) bad.languages = 'languages'; if (f.about.length < 20) bad.about = 'about'; else if (f.about.length > 800) bad.about = 'too_long'; if (opening !== 'support' && f.own !== 'yes') bad.own = 'own_service'; if (Object.keys(bad).length) return { fields: bad }; await run('send_job', { opening, base: f.base, langs: f.languages, about: f.about, own: f.own === 'yes' }); })} errors={t.errors}>
          <Select name="base" label={j.base} initial={places[0].slug} options={places.map((p) => [p.slug, p.name])} /><Choices name="languages" label={j.langs} type="checkbox" options={Object.entries(t.languages)} initial={[me.locale]} /><Area name="about" label={j.about} hint={j.aboutHint} />{opening !== 'support' && <Tick name="own" label={t.mid.own} />}<Submit>{j.send}</Submit>
        </ActionForm></>}
    </Narrow>
  );
}
/** For the platform admin: who asked for a job, and whether each opening takes requests. */
export function JobQueue({ canDecide }: { canDecide: boolean }) {
  const { t, locale: l } = useApp(), j = t.jobs, act = useAct();
  const rows = useRead('job_queue', { p_lang: l }), openings = useRead('opening_list', { p_lang: l });
  if (!canDecide) return null;
  return <section className="panel p-5 sm:p-7"><h2 className="mb-4 text-2xl">{j.queue}</h2>
    {rows && (rows.length ? <ul className="divide-y divide-stone/12">{rows.map((r) => <li key={r.id} className="py-4"><p className="font-semibold"><bdi>{r.full_name}</bdi></p><p className="text-sm text-stone/80">{[r.title, r.base, list(r.languages.map((x: string) => t.languages[x]), l), day(r.created_at, l)].join(l === 'ar' ? '، ' : ', ')}</p><p className="my-2 break-words whitespace-pre-line" dir="auto">{r.about}</p>{r.partner && <p className="text-sm">{t.mid.ownFact}: {r.own_service ? t.mid.ownYes : t.mid.ownNo}</p>}
      <details><summary className="link min-h-11 cursor-pointer content-center">{j.answer}</summary><ActionForm className="mt-3 grid gap-4" action={act(async (f) => { if (!f.decision) return { fields: { decision: 'required' } }; await run('decide_job', { job: r.id, shortlist: f.decision === 'yes', note: f.note }); })} errors={t.errors}><Choices name="decision" label={t.admin.decision} type="radio" options={[['yes', j.yes], ['no', j.no]]} /><Area name="note" label={j.note} hint={j.noteHint} /><Submit quiet>{t.admin.submit}</Submit></ActionForm></details></li>)}</ul> : <p>{j.noQueue}</p>)}
    <ul className="mt-5 divide-y divide-stone/12 border-t border-stone/12">{openings?.map((o) => <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><span className="block">{o.title}</span><span className={`dot ${o.is_open ? '' : 'dot-warm'}`}>{o.is_open ? j.isOpen : j.isClosed}</span></span><ActionForm action={act(() => run('set_opening', { opening: o.id, open: !o.is_open }))} errors={t.errors}><Submit quiet>{o.is_open ? j.close : j.reopen}</Submit></ActionForm></li>)}</ul>
  </section>;
}
