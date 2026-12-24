import { AdText, focus, FocusAd } from '../components/focus';
import { ActionForm, Area, Choices, Select, Submit } from '../components/form';
import { PhotoCredit } from '../components/photo';
import green from '../green.webp';
import { Narrow } from '../components/ui';
import { run, useRead, type Me } from '../db';
import { day, list } from '../i18n';
import { Link, useApp } from '../router';
import { useDestinations } from './home';
import { useAct } from './work';

export function Jobs() {
  const { t, locale: l } = useApp(), j = t.jobs;
  const rows = useRead<{ id: string; title: string; is_open: boolean }>('opening_list', { p_lang: l });
  const open = (id: string) => rows?.find((r) => r.id === id)?.is_open;
  return (
    <div className="mx-auto max-w-6xl px-3 py-7 sm:py-12">
      <h1 className="max-w-3xl px-2 text-5xl sm:text-6xl">{j.title}</h1><p className="mt-3 mb-6 max-w-2xl px-2 text-lg">{j.lead}</p>
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        {(['guide', 'support'] as const).map((k) => <section key={k} className="panel p-2.5 sm:p-3">
          <FocusAd of={focus[k]}><AdText small={j.seek} big={j[k].name} below={j[k].line} /></FocusAd>
          <div className="grid gap-5 px-3 py-6 sm:px-6"><ul className="list-disc ps-5 marker:text-copper">{j[k].points.map((p) => <li key={p}>{p}</li>)}</ul>
            {rows && (open(k) ? <Link to={k === 'guide' ? 'account' : 'jobs/support'} className="btn btn-lime justify-self-start">{j[k].cta}</Link> : <p className="note note-warm">{j.closed}</p>)}</div>
        </section>)}
        <section className="panel p-2.5 sm:p-3 md:col-span-2 md:grid md:grid-cols-2 md:items-center">
          <div className="relative grid min-h-72 overflow-hidden rounded-[1.75rem] text-ivory"><img src={green} alt="" className="absolute inset-0 size-full object-cover" /><div aria-hidden className="absolute inset-0 bg-deep/60" /><div className="relative grid content-center gap-2 p-7"><p className="text-xl">{j.seekInvest}</p><h2 className="text-3xl font-light text-lime! sm:text-4xl">{j.invest.name}</h2><p className="text-lg">{j.invest.line}</p></div></div>
          <div className="grid gap-5 px-3 py-6 sm:px-8"><ul className="list-disc ps-5 marker:text-copper">{j.invest.points.map((p) => <li key={p}>{p}</li>)}</ul><Link to="invest" className="btn btn-lime justify-self-start">{j.invest.cta}</Link></div></section>
      </div>
      <p className="note note-warm mt-4">{j.demo}</p>
      <div className="mt-4 grid gap-1 px-2"><PhotoCredit name="ridge" /><PhotoCredit name="village" /></div>
    </div>
  );
}
export function JobForm({ me }: { me: Me }) {
  const { t } = useApp(), j = t.jobs, act = useAct(), places = useDestinations();
  const mine = useRead('my_job', { p_opening: 'support' }), last = mine?.[0];
  if (!mine || !places) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  return (
    <Narrow><p><Link to="jobs" className="link inline-grid min-h-11 content-center">{j.back}</Link></p><h1 className="text-4xl">{j.support.name}</h1>
      {last && <div className={`mt-5 note ${last.status === 'declined' ? 'note-bad' : ''}`}><p className="font-semibold">{j.status[last.status]}</p>{last.note && <p className="break-words">{t.account.reason}: <bdi>{last.note}</bdi></p>}</div>}
      {last?.status !== 'submitted' && last?.status !== 'shortlisted' && <><p className="mt-3 mb-7">{j.formText}</p>
        <ActionForm action={act(async (f) => { const bad: Record<string, string> = {}; if (!f.languages?.length) bad.languages = 'languages'; if (f.about.length < 20) bad.about = 'about'; else if (f.about.length > 800) bad.about = 'too_long'; if (Object.keys(bad).length) return { fields: bad }; await run('send_job', { opening: 'support', base: f.base, langs: f.languages, about: f.about }); })} errors={t.errors}>
          <Select name="base" label={j.base} initial={places[0].slug} options={places.map((p) => [p.slug, p.name])} /><Choices name="languages" label={j.langs} type="checkbox" options={Object.entries(t.languages)} initial={[me.locale]} /><Area name="about" label={j.about} hint={j.aboutHint} /><Submit>{j.send}</Submit>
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
    {rows && (rows.length ? <ul className="divide-y divide-stone/12">{rows.map((r) => <li key={r.id} className="py-4"><p className="font-semibold"><bdi>{r.full_name}</bdi></p><p className="text-sm text-stone/80">{[r.title, r.base, list(r.languages.map((x: string) => t.languages[x]), l), day(r.created_at, l)].join(l === 'ar' ? '، ' : ', ')}</p><p className="my-2 break-words whitespace-pre-line" dir="auto">{r.about}</p>
      <details><summary className="link min-h-11 cursor-pointer content-center">{j.answer}</summary><ActionForm className="mt-3 grid gap-4" action={act(async (f) => { if (!f.decision) return { fields: { decision: 'required' } }; await run('decide_job', { job: r.id, shortlist: f.decision === 'yes', note: f.note }); })} errors={t.errors}><Choices name="decision" label={t.admin.decision} type="radio" options={[['yes', j.yes], ['no', j.no]]} /><Area name="note" label={j.note} hint={j.noteHint} /><Submit quiet>{t.admin.submit}</Submit></ActionForm></details></li>)}</ul> : <p>{j.noQueue}</p>)}
    <ul className="mt-5 divide-y divide-stone/12 border-t border-stone/12">{openings?.map((o) => <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><span className="block">{o.title}</span><span className={`dot ${o.is_open ? '' : 'dot-warm'}`}>{o.is_open ? j.isOpen : j.isClosed}</span></span><ActionForm action={act(() => run('set_opening', { opening: o.id, open: !o.is_open }))} errors={t.errors}><Submit quiet>{o.is_open ? j.close : j.reopen}</Submit></ActionForm></li>)}</ul>
  </section>;
}
