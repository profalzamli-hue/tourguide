import { MyQuestions } from '../components/trust';
import { useEffect, type ReactNode } from 'react';
import { NotFound } from '../app';
import { ActionForm, Area, Field, Select, Submit } from '../components/form';
import { OfficeCare, Urgent } from '../components/care';
import { TripExtras } from '../components/extras';
import { RequestSeen } from '../components/request';
import { Facts, Narrow } from '../components/ui';
import { changed, run, useRead } from '../db';
import { day, people, time, weekday } from '../i18n';
import { Link, useApp } from '../router';
import { Button, ul, useAct, type Office } from './work';

const uuid = /^[0-9a-f-]{36}$/;
/** Opening a booking marks its notices as read. */
export function useSeen(id: string, fresh: boolean) { useEffect(() => { if (fresh) run('read_notices', { booking: id }).then(changed, () => {}); }, [id, fresh]); }
const useFresh = (id: string) => { const { locale: l } = useApp(); return !!useRead<Notice>('notice_list', { p_lang: l })?.some((n) => n.fresh && n.booking_id === id); };

export function Messages({ id, open }: { id: string; open: boolean }) {
  const { t, locale: l } = useApp(), m = t.trip, act = useAct();
  const rows = useRead<{ id: number; sender: string; body: string; at: Date; mine: boolean }>('trip_messages', { p_booking: id }, uuid.test(id));
  useSeen(id, useFresh(id));
  if (!rows || (!open && !rows.length)) return null;
  return (
    <section className="no-print mt-9" aria-labelledby="messages"><h2 id="messages" className="mb-1 text-2xl">{m.messages}</h2><p className="mb-4 text-stone/80">{m.messagesText}</p>
      {!!rows.length && <ol className="mb-5 grid gap-3">{rows.map((x) => <li key={x.id} className={`max-w-[85%] rounded-3xl px-5 py-3 ${x.mine ? 'bg-[#e4efed]' : 'justify-self-end bg-[#fdf0d2]'}`}><p className="break-words whitespace-pre-wrap" dir="auto">{x.body}</p><p className="mt-1 text-sm text-stone/80">{x.mine ? m.you : t.book.actors[x.sender]} <bdi className="ms-3">{day(x.at, l)} {time(x.at, l)}</bdi></p></li>)}</ol>}
      {open ? <ActionForm key={rows.at(-1)?.id ?? 0} action={act((f) => run('send_message', { booking: id, body: f.body }))} errors={t.errors}><Area name="body" label={m.write} /><Submit quiet>{m.send}</Submit></ActionForm> : <p>{m.closed}</p>}
    </section>
  );
}

/** What the traveller needs before and during the day itself. */
export function BeforeTrip({ id, code, canMove, changes }: { id: string; code: string | null; canMove: boolean; changes: number }) {
  const { t, locale: l } = useApp(), m = t.trip, act = useAct();
  const times = useRead<{ id: number; starts_at: Date; n: number }>(canMove ? 'other_times' : null, { p_booking: id });
  return <>
    {code && <section className="panel-dark mt-4 px-5 py-5"><h2 className="font-sans text-lg font-semibold">{m.code}</h2><p className="my-2 text-5xl font-semibold tracking-[.14em] text-lime"><bdi>{code}</bdi></p><p>{m.codeText}</p></section>}
    <div className="no-print mt-4 grid gap-2">
      {canMove && times && <details><summary className="link min-h-11 cursor-pointer content-center">{m.move}</summary><p className="my-3">{m.moveText}{changes ? ` ${m.moveLast}` : ''}</p>
        {times.length ? <ActionForm action={act((f) => run('move_booking', { booking: id, slot: Number(f.slot) }))} errors={t.errors}><Select name="slot" label={m.newDate} initial={String(times[0].id)} options={times.map((s) => [String(s.id), `${weekday(s.starts_at, l)} ${time(s.starts_at, l)}`])} /><Submit quiet>{m.moveGo}</Submit></ActionForm> : <p>{m.noTimes}</p>}</details>}
      {code && <details><summary className="link min-h-11 cursor-pointer content-center">{m.demoDay}</summary><p className="my-3">{m.demoDayText}</p><Button run={() => run('demo_trip_day', { booking: id })}>{m.demoDayGo}</Button></details>}
    </div>
  </>;
}

export function OfficeBooking({ p, id }: { p: Office; id: string }) {
  const { t, locale: l } = useApp(), b = t.book, m = t.trip, act = useAct();
  const rows = useRead('office_booking', { p_lang: l, p_provider: p.id, p_booking: id }, uuid.test(id));
  if (!rows) return <p role="status">{t.loading}</p>;
  const r = rows[0];
  if (!r) return <NotFound />;
  const start = act(async (f) => { const code = String(f.code).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).trim(); if (!/^\d{6}$/.test(code)) return { fields: { code: 'start_code' } }; const x = await run<string>('start_trip', { booking: id, code }); if (x !== 'started') throw new Error(x); });
  return (
    <div className="max-w-3xl">
      <p><Link to="work/bookings" className="link inline-grid min-h-11 content-center">{m.back}</Link></p>
      <h2 className="text-3xl">{r.title}</h2>
      <p className="mt-3 mb-5 note font-semibold">{b.status[r.status]}</p>
      <Facts rows={[[b.when, `${weekday(r.starts_at, l)} ${time(r.starts_at, l)}`], [m.guest, r.guest_name], [b.party, people(r.party, l)], [t.exp.meeting, r.meeting], [b.ref, r.reference], ...(r.started_at ? [[m.startedAt, `${day(r.started_at, l)} ${time(r.started_at, l)}`] as [string, string]] : []), ...(r.finished_at ? [[m.finishedAt, `${day(r.finished_at, l)} ${time(r.finished_at, l)}`] as [string, string]] : [])]} />
      {p.editor && r.status === 'confirmed' && <section className="mt-8"><h3 className="mb-1 text-xl">{m.start}</h3>{r.can_start ? <><p className="mb-4">{m.startText}</p><ActionForm action={start} errors={t.errors}><Field name="code" label={m.enterCode} inputMode="numeric" ltr autoComplete="off" /><Submit>{m.startGo}</Submit></ActionForm></> : <p>{m.startLater}</p>}
        {r.can_mark && <details className="mt-4"><summary className="link min-h-11 cursor-pointer content-center">{m.noShow}</summary><p className="my-3">{m.noShowText}</p><Button run={() => run('mark_no_show', { booking: id })}>{m.noShowGo}</Button></details>}</section>}
      {p.editor && r.status === 'in_progress' && <section className="mt-8"><p className="mb-4">{m.finishText}</p><ActionForm action={act(() => run('finish_trip', { booking: id }))} errors={t.errors}><Submit>{m.finishGo}</Submit></ActionForm></section>}
      <RequestSeen value={r.request} title={t.req.seen} />
      <TripExtras id={id} office={p.editor && ['confirmed', 'in_progress', 'completed'].includes(r.status)} />
      {p.editor && ['confirmed', 'in_progress', 'completed'].includes(r.status) && <OfficeCare id={id} />}
      <Messages id={id} open={r.can_message && p.editor} />
      {p.editor && ['confirmed', 'in_progress', 'completed'].includes(r.status) && <Urgent id={id} office />}
    </div>
  );
}

type Notice = { id: number; kind: string; booking_id: string; at: Date; fresh: boolean; mine: boolean; starts_at: Date; title: string };
export function Notices() {
  const { t, locale: l } = useApp(), m = t.trip;
  const rows = useRead<Notice>('notice_list', { p_lang: l }), office = useRead<{ id: string }>('my_office', { p_lang: l })?.[0], asked = useRead<{ answer: string | null }>(office ? 'office_questions' : null, { p_lang: l, p_provider: office?.id })?.some((q) => !q.answer);
  if (!rows) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  return (
    <Narrow><h1 className="mb-7 text-3xl sm:text-4xl">{m.notices}</h1><MyQuestions />{asked && <p className="note mb-6"><Link to="work/bookings" className="link">{t.ask.office}</Link></p>}
      {rows.some((n) => n.fresh) && <div className="mb-5"><Button run={() => run('read_notices', { booking: null })}>{m.readAll}</Button></div>}
      {rows.length ? <ul className={ul}>{rows.map((n) => <li key={n.id}><Link to={n.mine ? `trips/${n.booking_id}` : `work/bookings/${n.booking_id}`} className={`my-1 block rounded-2xl px-4 py-3 hover:bg-white ${n.fresh ? 'bg-[#e4efed]' : ''}`}>
        <span className={`block ${n.fresh ? 'font-semibold' : ''}`}>{m.kinds[n.kind]}{n.fresh && <span className="sr-only"> ({m.fresh})</span>}</span><span className="block">{n.title}</span><span className="text-sm text-stone/80">{day(n.at, l)} {time(n.at, l)}</span></Link></li>)}</ul> : <p>{m.noNotices}</p>}
    </Narrow>
  );
}
export function Bell(): ReactNode {
  const { t, parts } = useApp(), n = useRead<{ n: number }>('fresh_notices')?.[0]?.n ?? 0;
  return <Link to="notices" aria-current={parts[0] === 'notices' ? 'page' : undefined} className="relative grid size-11 place-items-center rounded-full hover:bg-sand/60">
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 17V11a6 6 0 0 1 12 0v6l1.500 2h-15ZM10 21.500h4" /></svg>
    <span className="sr-only">{t.trip.notices}{n ? ` (${n} ${t.trip.fresh})` : ''}</span>{!!n && <span aria-hidden className="absolute end-1 top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-xs font-semibold text-ivory">{n > 9 ? '9+' : n}</span>}
  </Link>;
}
