import { Clip } from '../components/clip';
import { ActionForm, Area, Select, Submit } from '../components/form';
import { Narrow } from '../components/ui';
import green from '../green.webp';
import { run, useRead } from '../db';
import { day, num } from '../i18n';
import { Link, useApp } from '../router';
import { useDestinations } from './home';
import { useAct } from './work';

const guide = 'https://tourism.sa/ar/investor-hub';
/** The shared server takes requests only once its database has migration 0015 (see .env.trial). */
const ready = import.meta.env.VITE_INVEST !== 'closed';
/** Facts with their sources, the official steps, and a request that a person answers. It gives no financial advice and takes no money. */
export function Invest() {
  const { t, locale: l } = useApp(), v = t.invest;
  return (
    <div className="mx-auto grid max-w-6xl gap-3 px-3 pt-4 pb-3 sm:gap-4">
      <section className="relative isolate grid items-center gap-10 overflow-hidden rounded-[1.75rem] bg-deep p-6 pb-12 text-ivory sm:p-12 md:grid-cols-[1.3fr_1fr]">
        <img src={green} alt="" className="absolute inset-0 -z-10 size-full object-cover" /><div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-[#07231f]/90 via-[#07231f]/70 to-[#07231f]/55" />
        <div className="grid gap-5 pt-4"><h1 className="text-5xl text-ivory! sm:text-6xl">{v.title}</h1><p className="max-w-xl text-xl">{v.lead}</p><Link to="invest/request" className="btn btn-lime w-fit">{v.cta}</Link></div>
        <a href={guide} target="_blank" rel="noreferrer" className="group mx-auto grid w-64 gap-4 sm:w-72">
          <span className="relative grid aspect-[3/4] -rotate-3 content-between overflow-hidden rounded-s-md rounded-e-2xl bg-brand p-6 shadow-2xl transition-transform group-hover:rotate-0">
            <img src={green} alt="" className="absolute inset-x-0 bottom-0 h-1/2 w-full object-cover" /><span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-b from-brand to-transparent" /><span aria-hidden className="absolute inset-y-0 start-3 w-px bg-ivory/25" />
            <span className="relative grid gap-3 ps-3"><span className="font-display text-3xl leading-snug">{v.cover}</span><span className="text-sm font-medium">{v.coverBy}</span></span></span>
          <span className="text-center font-semibold underline underline-offset-4">{v.openGuide}</span></a>
      </section>

      <section className="panel p-6 sm:p-10"><h2 className="text-3xl font-light sm:text-4xl">{v.numbers}</h2>
        <dl className="mt-6 grid gap-x-10 gap-y-7 sm:grid-cols-2">{v.facts.map(([n, text, source, url]) => <div key={text}><dt className="font-display text-4xl font-light text-brand sm:text-5xl">{n}</dt><dd className="mt-1">{text} <a className="link text-sm" href={url} target="_blank" rel="noreferrer">{source}</a></dd></div>)}</dl><p className="note note-warm mt-7">{v.numbersNote}</p></section>

      <Clip name="world" />

      <section className="pt-6 sm:pt-10"><h2 className="mb-5 px-2 text-3xl font-light sm:text-4xl">{v.where}</h2><ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">{(['stay', 'trails', 'food', 'transport'] as const).map((k) => <li key={k} className="panel p-6 sm:p-8"><h3 className="text-2xl">{v.fields[k]}</h3><p className="mt-1">{v.about[k]}</p></li>)}</ul></section>

      <section className="panel-dark mt-3 grid gap-8 p-6 sm:p-12 md:grid-cols-[1fr_1.4fr]"><div><h2 className="text-3xl font-light sm:text-5xl">{v.how}</h2><p className="mt-3">{v.howNote}</p></div>
        <ol className="grid gap-6">{v.steps.map(([h, text, url], i) => <li key={h} className="grid grid-cols-[3rem_1fr]"><span aria-hidden className="grid size-9 place-items-center rounded-full bg-lime font-display text-lg leading-none text-stone">{num(i + 1)}</span><div><h3 className="text-xl">{h}</h3><p>{text}</p>{url && <a className="inline-grid min-h-11 content-center underline underline-offset-4" href={url} target="_blank" rel="noreferrer" dir="ltr">{url.split('/')[2]}</a>}</div></li>)}</ol></section>

      <section className="panel-sky flex flex-wrap items-center justify-between gap-6 p-6 sm:p-10"><div className="max-w-xl"><h2 className="text-2xl">{v.ask}</h2><p className="mt-1">{v.askText}</p></div><Link to="invest/request" className="btn">{v.cta}</Link></section>
      <p className="note note-warm">{v.legal}</p><p className="px-2 text-sm" lang={l}>{v.art}</p>
    </div>
  );
}
export function InvestForm() {
  const { t } = useApp(), v = t.invest, act = useAct(), places = useDestinations(), mine = useRead('my_invest', {}, ready), last = mine?.[0];
  if (!mine || !places) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  return (
    <Narrow><p><Link to="invest" className="link inline-grid min-h-11 content-center">{v.back}</Link></p><h1 className="text-4xl">{v.cta}</h1>
      {last && <div className="note mt-5"><p className="font-semibold">{v.status[last.status]}</p>{last.note && <p className="break-words whitespace-pre-line" dir="auto">{last.note}</p>}</div>}
      {!ready ? <p className="note note-warm mt-5">{v.soon}</p> : last?.status !== 'submitted' && <><p className="mt-3 mb-7">{v.formText}</p>
        <ActionForm action={act(async (f) => { if (f.about.length < 20) return { fields: { about: 'about' } }; if (f.about.length > 800) return { fields: { about: 'too_long' } }; await run('send_invest', { field: f.field, stage: f.stage, place: f.place, about: f.about }); })} errors={t.errors}>
          <Select name="field" label={v.field} initial="stay" options={Object.entries(v.fields)} /><Select name="stage" label={v.stage} initial="idea" options={Object.entries(v.stages)} /><Select name="place" label={v.place} initial={places[0].slug} options={places.map((p) => [p.slug, p.name])} /><Area name="about" label={v.idea} hint={v.ideaHint} /><Submit>{v.send}</Submit>
        </ActionForm></>}
    </Narrow>
  );
}
/** For the platform admin: open requests, each answered in the app. */
export function InvestQueue({ canDecide }: { canDecide: boolean }) {
  const { t, locale: l } = useApp(), v = t.invest, act = useAct(), rows = useRead('invest_queue', { p_lang: l }, ready);
  if (!canDecide || !ready) return null;
  return <section className="panel p-5 sm:p-7"><h2 className="mb-4 text-2xl">{v.queue}</h2>
    {rows && (rows.length ? <ul className="divide-y divide-stone/12">{rows.map((r) => <li key={r.id} className="py-4"><p className="font-semibold"><bdi>{r.full_name}</bdi></p><p className="text-sm text-stone/80">{[v.fields[r.field as 'stay'], v.stages[r.stage as 'idea'], r.place, day(r.created_at, l)].join(l === 'ar' ? '، ' : ', ')}</p><p className="my-2 break-words whitespace-pre-line" dir="auto">{r.about}</p>
      <details><summary className="link min-h-11 cursor-pointer content-center">{t.jobs.answer}</summary><ActionForm className="mt-3 grid gap-4" action={act(async (f) => { await run('answer_invest', { request: r.id, note: f.note }); })} errors={t.errors}><Area name="note" label={t.jobs.note} hint={v.noteHint} /><Submit quiet>{v.reply}</Submit></ActionForm></details></li>)}</ul> : <p>{t.jobs.noQueue}</p>)}</section>;
}
