import { useEffect, useState, useRef } from 'react';
import { NotFound } from '../app';
import { ActionForm, Field, Submit } from '../components/form';
import { Facts, Narrow } from '../components/ui';
import { run, useRead } from '../db';
import { day, money, num, people, time, today, weekday } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { SafeStrip, TripCare, Urgent } from '../components/care';
import { TripExtras } from '../components/extras';
import { RequestSeen, type Request } from '../components/request';
import { byDay, riyadhDay, units } from '../unit';
import { BeforeTrip, Messages } from './trip';
import { Button, ul, useAct, type Office } from './work';

export type Tier = { hours: number; percent: number };
const uuid = /^[0-9a-f-]{36}$/;
type Party = { name_ar: string; name_en: string; license_number: string };
type Booked = { id: string; reference: string; status: string; starts_at: Date; ends_at: Date; party: number; total_halalas: number; hold_expires_at: Date; server_now: Date; terms_accepted_at: Date | null; cancelled_by: string | null; cancel_reason: string | null; slug: string; start_code: string | null; can_message: boolean; can_move: boolean; changes: number; refund_cap: number; units: number; request: Request;
  snapshot: { experience: Record<string, any>; version: number; policy: { tiers: Tier[]; approved: boolean }; seller: Party & { kind: string; checked_at: string }; lead: Party | null } };

export function Policy({ tiers, approved }: { tiers: Tier[]; approved: boolean }) {
  const b = useApp().t.book;
  return <div className="text-sm"><ul className="divide-y divide-stone/20">{tiers.map((x) => <li key={x.hours} className="flex justify-between gap-4 py-2"><span>{x.hours ? b.tier.replace('{h}', String(x.hours)) : b.tierLast}</span><span className="shrink-0 font-medium">{x.percent ? `${b.back} ${x.percent}%` : b.none}</span></li>)}</ul>{!approved && <p className="mt-1">{b.policyExample}</p>}</div>;
}
const useBooking = (id: string) => useRead<Booked>('my_trip', { p_booking: id }, uuid.test(id));
const Wait = () => <Narrow><p role="status">{useApp().t.loading}</p></Narrow>;

export function Checkout({ id }: { id: string }) {
  const { t, locale: l } = useApp();
  const b = t.book, act = useAct();
  const rows = useBooking(id);
  const failed = useRead<{ status: string }>('booking_payments', { p_booking: id }, uuid.test(id))?.filter((x) => x.status !== 'not_started');
  const clashes = useRead<{ id: string; title: string }>('my_clashes', { p_lang: l, p_booking: id }, uuid.test(id));
  const [now, setNow] = useState(Date.now());
  const ahead = useRef(0); // the server's clock minus this phone's
  const server = rows?.[0]?.server_now.getTime();
  useEffect(() => { if (server) ahead.current = server - Date.now(); }, [server]);
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const k = rows?.[0], done = k && !['pending_payment', 'expired'].includes(k.status);
  useEffect(() => { if (done) go(href(l, `trips/${id}`), true); }, [done]);
  if (!rows || done) return <Wait />;
  if (!k) return <NotFound />;
  const left = Math.max(0, Math.floor((k.hold_expires_at.getTime() - now - ahead.current) / 1000)), e = k.snapshot.experience;
  if (k.status === 'expired' || !left) return <Narrow><h1 className="text-4xl">{b.expiredTitle}</h1><p className="mt-2 mb-6">{b.expiredText}</p><Link to={k.slug ? `experiences/${k.slug}` : 'search'} className="btn">{b.again}</Link></Narrow>;
  const pay = (ok: boolean) => act(async (f) => { const payment = await run<string>('begin_payment', { booking: id, accept_terms: f.terms === 'yes' }); await run('demo_payment', { payment, succeed: ok }); });
  return (
    <Narrow>
      <h1 className="text-4xl">{b.checkout}</h1>
      <p className="mt-4 flex items-baseline justify-between gap-4 note note-warm"><span>{b.left}</span><bdi className="text-2xl font-semibold tabular-nums" role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</bdi></p>
      {!!clashes?.length && <p className="note note-warm mt-3">{t.svc.clashes} {clashes.map((c) => c.title).join(l === 'ar' ? '، ' : ', ')}.</p>}
      <h2 className="mt-8 mb-3 text-2xl">{e[`title_${l}`]}</h2>
      <Facts rows={[[b.when, `${weekday(k.starts_at, l)} ${time(k.starts_at, l)}`], [b.party, people(k.party, l)], ...(byDay(e.price_unit) ? [[e.price_unit === 'night' ? t.svc.nights : t.svc.days, units(k.units, e.price_unit, t, l)] as [string, string]] : []), [b.seller, k.snapshot.seller[`name_${l}`]], [b.licence, k.snapshot.seller.license_number], [t.mid.via, t.mid.us], ...(k.snapshot.lead ? [[b.lead, k.snapshot.lead[`name_${l}`]] as [string, string]] : []), [b.total, money(k.total_halalas, l)]]} />
      <p className="note mt-4">{t.mid.line}</p>
      <TripExtras id={id} /><RequestSeen value={k.request} />
      <h2 className="mt-8 mb-1 text-xl">{b.policy}</h2><Policy {...k.snapshot.policy} />
      {failed?.at(-1)?.status === 'failed' && <p role="alert" className="mt-6 note note-bad text-danger">{b.failed}</p>}
      <section className="mt-8 border-t border-stone/12 pt-6"><h2 className="text-2xl">{b.payTitle}</h2><p className="mt-1 mb-4">{b.payText}</p>
        <ActionForm action={(s, f) => pay(f.get('outcome') !== 'fail')(s, f)} errors={t.errors} className="grid gap-5">
          <label className="flex items-start gap-3"><input type="checkbox" name="terms" value="yes" className="mt-1.5 size-5 shrink-0 accent-forest" defaultChecked={!!k.terms_accepted_at} key={String(!!k.terms_accepted_at)} /><span>{b.terms}</span></label>
          <div className="flex flex-wrap gap-3"><button className="btn" name="outcome" value="ok">{b.payOk}</button><button className="btn btn-line" name="outcome" value="fail">{b.payFail}</button></div>
        </ActionForm>
      </section>
      <div className="mt-8 border-t border-stone/12 pt-5"><Button run={() => run('cancel_booking', { booking: id, why: null })}>{b.giveUp}</Button></div>
    </Narrow>
  );
}

export function Trips() {
  const { t, locale: l } = useApp();
  const b = t.book;
  const rows = useRead<{ id: string; status: string; reference: string; starts_at: Date; title: string; party: number; past: boolean; seller: string; total_halalas: number; cancelled_by: string | null }>('my_trips', { p_lang: l });
  if (!rows) return <Wait />;
  const live = rows.filter((r) => !r.past && ['pending_payment', 'confirmed', 'in_progress'].includes(r.status)), rest = rows.filter((r) => !live.includes(r)).reverse();
  const list = (xs: typeof rows) => <ul className={ul}>{xs.map((r) => <li key={r.id}><Link to={r.status === 'pending_payment' ? `checkout/${r.id}` : `trips/${r.id}`} className="grid min-h-16 grid-cols-[1fr_auto] items-center gap-4 px-2 py-3 rounded-2xl hover:bg-white"><span><span className="block font-semibold">{r.title}</span><span className="text-sm text-stone/75">{weekday(r.starts_at, l)} {time(r.starts_at, l)} <span className="ms-3">{people(r.party, l)}</span></span></span><span className={r.status === 'confirmed' ? 'font-medium text-forest' : r.status === 'pending_payment' ? 'link' : 'text-stone/75'}>{r.status === 'pending_payment' ? b.finish : b.status[r.status]}</span></Link></li>)}</ul>;
  return (
    <Narrow><h1 className="mb-7 text-4xl">{b.trips}</h1>
      {!rows.length && <div className="note note-warm"><p className="text-xl font-medium">{b.noTrips}</p><p className="mb-4">{b.noTripsText}</p><Link to="search" className="btn">{b.find}</Link></div>}
      {!!live.length && <section className="mb-10 grid gap-5"><h2 className="text-2xl">{b.upcoming}</h2>{[...live.reduce((m, r) => m.set(riyadhDay(r.starts_at), [...(m.get(riyadhDay(r.starts_at)) ?? []), r]), new Map<string, typeof rows>())].map(([d, xs]) => <div key={d}>{xs.length > 1 && <p className="mb-2 flex flex-wrap justify-between gap-x-4 px-2"><span className="font-medium">{t.day.group}: {weekday(xs[0].starts_at, l)}</span><bdi>{money(xs.reduce((n, r) => n + r.total_halalas, 0), l)}</bdi></p>}{list(xs)}</div>)}</section>}
      {!!rest.length && <section><h2 className="mb-3 text-2xl">{b.past}</h2>{list(rest)}</section>}
    </Narrow>
  );
}

function Timeline({ id }: { id: string }) {
  const { t, locale: l } = useApp();
  const b = t.book, rows = useRead<{ id: number; at: Date; actor: string; event: string; details: { amount?: number } }>('booking_history', { p_booking: id });
  return <ol className={ul}>{rows?.map((e) => <li key={e.id} className="py-2.5"><span className="block font-medium">{b.events[e.event]}{e.details.amount ? <> <bdi>{money(e.details.amount, l)}</bdi></> : null}</span><span className="text-sm text-stone/75">{b.actors[e.actor]} <bdi className="ms-3">{day(e.at, l)} {time(e.at, l)}</bdi></span></li>)}</ol>;
}

export function Trip({ id }: { id: string }) {
  const { t, locale: l } = useApp();
  const b = t.book, x = t.exp, act = useAct();
  const rows = useBooking(id), ok = uuid.test(id);
  const pays = useRead<{ id: string; status: string; amount_halalas: number }>('booking_payments', { p_booking: id }, ok)?.filter((x) => x.status !== 'not_started');
  const backs = useRead<{ id: string; status: string; reason: string; amount_halalas: number }>('booking_refunds', { p_booking: id }, ok);
  const quote = useRead<{ refund_halalas: number }>('cancellation_quote', { booking: id }, ok)?.[0];
  if (!rows) return <Wait />;
  const k = rows[0];
  if (!k) return <NotFound />;
  const s = k.snapshot, e = s.experience, canCancel = k.status === 'confirmed' && k.starts_at.getTime() > Date.now();
  return (
    <Narrow>
      <p className="text-stone/75">{b.ref} <bdi className="font-medium">{k.reference}</bdi></p>
      <h1 className="text-4xl">{k.status === 'confirmed' ? b.confirmedTitle : e[`title_${l}`]}</h1>
      <p className={`mt-4 note ${k.status === 'confirmed' ? '' : 'note-warm'}`}><span className="font-semibold">{b.status[k.status]}</span>{k.cancelled_by && <span className="block">{b.by[k.cancelled_by]}{k.cancel_reason !== '-' && <>. {t.account.reason}: <bdi>{k.cancel_reason}</bdi></>}</span>}</p>
      {['confirmed', 'in_progress'].includes(k.status) && <SafeStrip id={id} />}
      {k.status === 'confirmed' && <BeforeTrip id={id} code={k.start_code} canMove={k.can_move} changes={k.changes} />}
      {k.status === 'in_progress' && <p className="mt-4">{t.trip.running}</p>}
      {k.status === 'cancelled' && k.cancelled_by === 'provider' && <p className="mt-3">{t.day.declined} <Link to="search" params={{ category: e.category, not: k.slug ?? undefined, date: riyadhDay(k.starts_at) >= today() ? riyadhDay(k.starts_at) : undefined }} className="link">{t.day.replace}</Link></p>}
      <TripExtras id={id} stopped={k.status === 'cancelled'} /><RequestSeen value={k.request} />
      <Messages id={id} open={k.can_message} />
      <TripCare id={id} live={['confirmed', 'in_progress'].includes(k.status)} after={k.status === 'completed'} />
      {k.can_message && <Urgent id={id} />}
      <h2 className="mt-9 text-2xl">{b.passport}</h2><p className="mt-1 mb-4 text-stone/80">{b.passportText} {t.mid.line}</p>
      <Facts rows={[[t.work.experience, e[`title_${l}`]], [b.when, `${weekday(k.starts_at, l)} ${time(k.starts_at, l)}`], [b.party, people(k.party, l)], ...(byDay(e.price_unit) ? [[e.price_unit === 'night' ? t.svc.nights : t.svc.days, units(k.units, e.price_unit, t, l)] as [string, string]] : []), [x.meeting, e[`meeting_${l}`]], [b.seller, s.seller[`name_${l}`]], [b.licence, s.seller.license_number], [b.checked, day(new Date(s.seller.checked_at), l)], [t.mid.via, t.mid.us],
        ...(s.lead ? [[b.lead, s.lead[`name_${l}`]] as [string, string]] : []), [b.version, num(s.version)], [x.includes, e[`includes_${l}`].join(l === 'ar' ? '، ' : ', ') || '—'], [x.excludes, e[`excludes_${l}`].join(l === 'ar' ? '، ' : ', ') || '—'], [x.safety, e[`safety_${l}`]], [b.total, money(k.total_halalas, l)]]} />
      <h3 className="mt-6 mb-1 text-xl">{b.policy}</h3><Policy {...s.policy} />{k.refund_cap < 100 && <p className="mt-2 font-medium">{t.trip.cap.replace('{p}', String(k.refund_cap))}</p>}
      {(!!pays?.length || !!backs?.length) && <section className="mt-9"><h2 className="mb-3 text-2xl">{b.money}</h2><ul className={ul}>
        {pays?.map((p) => <li key={p.id} className="flex justify-between gap-4 py-2.5"><span>{b.payStatus[p.status]}</span><bdi className="font-medium">{money(p.amount_halalas, l)}</bdi></li>)}
        {backs?.map((r) => <li key={r.id} className="py-2.5"><span className="flex justify-between gap-4"><span>{b.refund}: {b.refundStatus[r.status]}</span><bdi className="font-medium">{money(r.amount_halalas, l)}</bdi></span><span className="text-sm text-stone/75">{b.refundWhy[r.reason]}</span>{r.status === 'pending' && <div className="no-print mt-2"><Button run={() => run('demo_refund', { refund: r.id })}>{b.settle}</Button></div>}</li>)}
      </ul></section>}
      <section className="mt-9"><h2 className="mb-3 text-2xl">{b.timeline}</h2><Timeline id={id} /></section>
      <div className="no-print mt-9 grid gap-8 border-t border-stone/12 pt-6">
        <button className="btn btn-line justify-self-start" onClick={() => print()}>{b.print}</button>
        {canCancel && quote && <details><summary className="link min-h-11 cursor-pointer content-center">{b.cancel}</summary><p className="mt-3 mb-4 text-lg">{b.cancelQuote}: <bdi className="font-semibold">{money(quote.refund_halalas, l)}</bdi></p><ActionForm action={act((f) => run('cancel_booking', { booking: id, why: f.why }))} errors={t.errors}><Field name="why" label={b.cancelWhy} hint={b.optional} /><Submit quiet>{b.cancelGo}</Submit></ActionForm></details>}
      </div>
    </Narrow>
  );
}

export function OfficeBookings({ p }: { p: Office }) {
  const { t, locale: l } = useApp();
  const b = t.book, act = useAct();
  const rows = useRead('office_bookings', { p_lang: l, p_provider: p.id });
  return (
    <div className="max-w-3xl"><p className="mb-6">{b.officeText}</p>
      {rows && (rows.length ? <ul className={ul}>{rows.map((r) => (
        <li key={r.id} className="py-4"><div className="grid grid-cols-[1fr_auto] gap-4"><span><span className="block font-semibold">{r.title}</span><span className="block">{weekday(r.starts_at, l)} {time(r.starts_at, l)}</span><span className="text-sm text-stone/75"><bdi>{r.guest_name}</bdi> <span className="ms-3">{people(r.party, l)}</span> <bdi className="ms-3">{r.reference}</bdi></span></span><span className={r.status === 'confirmed' ? 'font-medium text-forest' : 'text-stone/75'}>{b.status[r.status]}</span></div>
          <Link to={`work/bookings/${r.id}`} className="link inline-grid min-h-11 content-center">{t.trip.open}<span className="sr-only"> {r.reference}</span></Link>
          {r.cancelled_by && <p className="mt-1 text-sm">{b.by[r.cancelled_by]}{r.cancel_reason !== '-' && <>. {t.account.reason}: <bdi>{r.cancel_reason}</bdi></>}</p>}
          {r.status === 'confirmed' && p.editor && r.provider_id === p.id && r.starts_at > new Date() && <details className="mt-1"><summary className="link min-h-11 cursor-pointer content-center">{b.providerCancel}</summary><p className="my-3">{b.providerCancelText}</p><ActionForm action={act((f) => run('cancel_booking', { booking: r.id, why: f.why }))} errors={t.errors}><Field name="why" label={b.cancelWhy} hint={b.whyShown} /><Submit quiet>{b.cancelGo}</Submit></ActionForm></details>}
        </li>))}</ul> : <p>{b.noBookings}</p>)}
    </div>
  );
}
