import { run, useRead } from '../db';
import { day, list, time } from '../i18n';
import { useApp } from '../router';
import { Button, useAct } from '../pages/work';
import { ActionForm, Area, Choices, Select, Submit } from './form';

type Photo = { level: 'mine' | 'publish'; places: string[]; days: number | null; first_name: boolean; child: boolean; withdrawn_at: string | null; remove_by: string | null; until: string | null; over: boolean | null };
type Care = { items: string[] | null; hours: number; photo: Photo | null; quiet: boolean };
const useCare = (id: string) => useRead<Care>('trip_care', { p_booking: id })?.[0];
const fold = 'link min-h-11 cursor-pointer content-center';

/** The numbers come before the form, for either side. */
export function Urgent({ id, office, open }: { id: string; office?: boolean; /** The numbers stand open for the traveller; only the report form folds. */ open?: boolean }) {
  const { t, locale: l } = useApp(), c = t.care, act = useAct(), care = useCare(id);
  const mine = useRead<{ id: string; kind: string; note: string; status: string; answer: string | null; at: Date }>('my_reports', { p_booking: id });
  const calls = <ul className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{c.numbers.map(([n, name]) => <li key={n}><a href={`tel:${n}`} className="grid min-h-16 content-center rounded-2xl bg-danger px-3 text-center text-ivory hover:opacity-90"><bdi className="text-2xl font-semibold tabular-nums">{n}</bdi><span className="text-sm">{name}</span></a></li>)}</ul>;
  return (
    <section id="care-urgent" className={`no-print rounded-xl border-2 border-danger/50 bg-white px-5 py-4 ${open ? 'my-4' : 'mt-9'}`} aria-label={c.urgent}>
      {open && <><h2 className="font-sans text-xl font-semibold text-danger">{c.urgent}</h2><p className="mt-1">{c.urgentText}</p>{calls}</>}
      <details><summary className={open ? fold : 'min-h-11 cursor-pointer content-center text-xl font-semibold text-danger'}>{open ? c.more2 : c.urgent}</summary>
        {!open && <><p className="mt-2 font-medium">{c.urgentText}</p>{calls}</>}
        <p className="note note-warm mb-4">{c.trial}</p>
        <p className="mb-4">{office ? c.officeNote : c.privateNote}</p>
        <ActionForm key={mine?.length} className="grid gap-4" errors={t.errors} action={act(async (f) => { if (!f.kind) return { fields: { kind: 'required' } }; await run('send_report', { booking: id, kind: f.kind, note: f.report, quiet: f.quiet === 'yes' }); })}>
          <Choices name="kind" label={c.kind} type="radio" options={Object.entries(c.kinds)} /><Area name="report" label={c.more} />
          {!office && !care?.quiet && <label className="flex items-start gap-3"><input type="checkbox" name="quiet" value="yes" className="mt-1.5 size-5 shrink-0 accent-forest" /><span>{c.quiet}<span className="block text-sm text-stone/80">{c.quietHint}</span></span></label>}
          <Submit>{c.send}</Submit>
        </ActionForm>
      </details>
      {care?.quiet && <p className="mt-2">{c.isQuiet}</p>}
      {!!mine?.length && <div className="mt-3"><h3 className="text-lg font-semibold">{c.mine}</h3><ul className="divide-y divide-stone/12">{mine.map((r) => <li key={r.id} className="py-2.5"><span className="font-medium">{c.kinds[r.kind]}</span><span className="block text-sm">{c.status[r.status]} <bdi className="ms-3">{day(r.at, l)} {time(r.at, l)}</bdi></span>{r.answer && <p className="mt-1 break-words">{c.reply}: <bdi>{r.answer}</bdi></p>}</li>)}</ul></div>}
    </section>
  );
}

const jump = (id: string, tries = 40) => { const el = document.getElementById(id), d = el?.querySelector('details'); if (!el || !d) { if (tries) setTimeout(() => jump(id, tries - 1), 50); return; } d.open = true; el.scrollIntoView(); el.querySelector('summary')?.focus({ preventScroll: true }); };
/** The three tools, named and with their state, right under the booking's status. */
export function SafeStrip({ id }: { id: string }) {
  const { t } = useApp(), v = t.vow, c = t.care, k = useCare(id), p = k?.photo;
  if (!k) return null;
  const items: [string, string, string][] = [['care-photo', v.stripPhoto, !p ? c.state.noneMine : p.withdrawn_at ? c.state.noneMine : c.state[p.level]], ['care-health', v.stripHealth, k.items ? c.saved : c.choose]];
  return <section className="no-print mt-4" aria-label={v.strip}><ul className="grid gap-2 sm:grid-cols-2">{items.map(([to, name, state]) => <li key={to}><button type="button" onClick={() => jump(to)} className={`grid h-full min-h-20 w-full content-center rounded-xl px-5 py-3 text-start bg-[#f1f5f4] hover:bg-[#e4efed]`}><span className="text-lg font-semibold">{name}</span><span className="text-sm">{state}</span></button></li>)}</ul></section>;
}

function PhotoState({ p, office }: { p: Photo | null; office?: boolean }) {
  const { t, locale: l } = useApp(), c = t.care, s = c.state, sep = l === 'ar' ? '، ' : ', ';
  if (!p) return <p className={`note ${office ? 'note-bad' : ''}`}><strong className="font-semibold">{office ? s.none : s.noneMine}</strong></p>;
  if (p.withdrawn_at) return <p className="note note-bad"><strong className="font-semibold">{office ? s.withdrawn : s.withdrawnMine}</strong> <bdi>{day(new Date(p.remove_by!), l)} {time(new Date(p.remove_by!), l)}</bdi></p>;
  if (p.over) return <p className="note note-bad"><strong className="font-semibold">{s.over}</strong></p>;
  return <div className="note"><p className="font-semibold">{s[p.level]}{p.level === 'publish' && <>: {list(p.places.map((x) => c.placeNames[x]), l)}{sep}{c.until} <bdi>{day(new Date(p.until!), l)}</bdi></>}</p><p>{p.child ? c.childYes : c.childNo}{p.first_name ? `${sep}${c.firstYes}` : ''}</p>{office && <p>{c.eachOne}</p>}</div>;
}

/** The traveller's side: what the provider should know, and whether pictures may be taken. */
export function TripCare({ id, live, after }: { id: string; live: boolean; after: boolean }) {
  const { t } = useApp(), c = t.care, act = useAct(), k = useCare(id);
  if (!k || (!live && !after && !k.photo)) return null;
  const p = k.photo, on = p && !p.withdrawn_at;
  return <>
    {live && <section id="care-health" className="no-print mt-9"><h2 className="text-2xl">{c.health}</h2><p className="mt-1 mb-3 text-stone/80">{c.healthText.replace('{h}', String(k.hours))}</p>
      {k.items && <div className="note mb-3"><p className="font-semibold">{c.saved}</p><ul className="list-disc ps-5">{k.items.map((x) => <li key={x}>{c.items[x]}</li>)}</ul></div>}
      <details key={k.items?.join() ?? ''}><summary className={fold}>{c.choose}</summary><p className="note note-warm my-3">{c.trial}</p><ActionForm className="grid gap-4" errors={t.errors} action={act(async (f) => { if (!f.items?.length) return { fields: { items: 'required' } }; await run('save_care', { booking: id, items: f.items, agree: f.agree === 'yes' }); })}>
        <Choices name="items" label={c.choose} type="checkbox" options={Object.entries(c.items)} initial={k.items ?? []} />
        <label className="flex items-start gap-3"><input type="checkbox" name="agree" value="yes" className="mt-1.5 size-5 shrink-0 accent-forest" /><span>{c.agree}</span></label><Submit quiet>{c.save}</Submit></ActionForm></details>
      {k.items && <div className="mt-2"><Button run={() => run('save_care', { booking: id, items: [], agree: false })}>{c.clear}</Button></div>}
    </section>}
    <section id="care-photo" className="no-print mt-9"><h2 className="text-2xl">{c.photo}</h2><p className="mt-1 mb-3 text-stone/80">{c.photoText}</p><PhotoState p={p} />
      {(live || after) && <details key={`${p?.level}${p?.withdrawn_at}${p?.until}`} className="mt-2"><summary className={fold}>{c.level}</summary><ActionForm className="mt-3 grid gap-4" errors={t.errors} action={act(async (f) => { if (!f.level) return { fields: { level: 'required' } }; await run('save_photo', { booking: id, level: f.level, places: f.places ?? [], days: f.level === 'publish' ? Number(f.days) : null, first_name: f.first === 'yes', child: f.child === 'yes' }); })}>
        <Choices name="level" label={c.level} type="radio" options={c.levels} initial={on ? [p.level] : []} /><Choices name="places" label={c.places} type="checkbox" options={Object.entries(c.placeNames)} initial={on ? p.places : []} /><Select name="days" label={c.days} initial={String(p?.days ?? 30)} options={c.dayNames} />
        {([['first', c.first, p?.first_name], ['child', c.child, p?.child]] as const).map(([n, text, was]) => <label key={n} className="flex items-start gap-3"><input type="checkbox" name={n} value="yes" defaultChecked={!!on && !!was} className="mt-1.5 size-5 shrink-0 accent-forest" /><span>{text}</span></label>)}<Submit quiet>{c.give}</Submit></ActionForm></details>}
      {on && <details className="mt-1"><summary className={fold}>{c.withdraw}</summary><p className="my-3">{c.withdrawText}</p><Button run={() => run('save_photo', { booking: id, level: 'none', places: [], days: null, first_name: false, child: false })}>{c.withdraw}</Button></details>}
    </section>
  </>;
}

/** The provider's side: read only. */
export function OfficeCare({ id }: { id: string }) {
  const { t } = useApp(), c = t.care, k = useCare(id);
  if (!k) return null;
  return <section className="mt-8 grid gap-3">{k.items && <div className="note note-warm"><h3 className="text-xl">{c.forProvider}</h3><ul className="my-2 list-disc ps-5 font-medium">{k.items.map((x) => <li key={x}>{c.items[x]}</li>)}</ul><p className="text-sm">{c.forProviderText.replace('{h}', String(k.hours))}</p></div>}<h3 className="text-xl">{c.photo}</h3><PhotoState p={k.photo} office /></section>;
}

export function ReportQueue() {
  const { t, locale: l } = useApp(), c = t.care, act = useAct(), sep = l === 'ar' ? '، ' : ', ';
  const rows = useRead<{ id: string; kind: string; note: string; status: string; answer: string | null; side: string; at: Date; reference: string; title: string; quiet: boolean }>('report_queue', { p_lang: l });
  return <section className={`panel p-5 sm:p-7 ${rows?.length ? 'ring-2 ring-danger/60' : ''}`}><h2 className="mb-2 text-2xl">{c.queue}</h2>{!!rows?.length && <p className="mb-3 text-sm">{c.queueText}</p>}
    {rows && (rows.length ? <ul className="divide-y divide-stone/12">{rows.map((r) => <li key={r.id} className="py-4"><p className="font-semibold text-danger">{c.kinds[r.kind]}</p><p className="text-sm">{[c.from[r.side], r.title, c.status[r.status]].join(sep)} <bdi>{r.reference}</bdi> <bdi className="ms-3">{day(r.at, l)} {time(r.at, l)}</bdi></p>{r.quiet && <p className="text-sm font-medium">{c.queueQuiet}</p>}{r.note && <p className="my-2 break-words whitespace-pre-line" dir="auto">{r.note}</p>}
      {r.status === 'open' && <div className="mt-2"><Button run={() => run('answer_report', { report: r.id, answer: null, close: false })}>{c.seen}</Button></div>}
      <details><summary className={fold}>{c.close}</summary><ActionForm className="mt-3 grid gap-4" action={act((f) => run('answer_report', { report: r.id, answer: f.note, close: true }))} errors={t.errors}><Area name="note" label={c.answer} initial={r.answer ?? ''} /><Submit quiet>{c.close}</Submit></ActionForm></details></li>)}</ul> : <p>{c.noQueue}</p>)}</section>;
}
