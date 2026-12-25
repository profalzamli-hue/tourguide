import { useEffect, useState, useRef, type ReactNode } from 'react';
import { Pending } from '../components/review';
import { MineTabs } from '../components/mine';
import { MyReview } from '../components/trust';
import { guestCode, tell } from '../guest';
import { afterBooking, atCheckout, bookedNow, felt } from '../signals';
import { NotFound } from '../app';
import { ActionForm, Field, Submit } from '../components/form';
import { Facts, Narrow } from '../components/ui';
import { run, useDown, useRead } from '../db';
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
  return <div className="text-sm"><ul className="divide-y divide-stone/20">{tiers.map((x) => <li key={x.hours} className="flex justify-between gap-4 py-2"><span>{x.hours ? b.tier.replace('{h}', String(x.hours)) : b.tierLast}</span><span className="shrink-0 font-medium">{x.percent ? `${b.back} ${x.percent}%` : b.none}</span></li>)}</ul>{!approved && <p className="mt-1"><Pending className="me-2" />{b.policyExample}</p>}</div>;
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
  useEffect(() => { tell('checkout', l); return atCheckout(); }, []);
  if (!rows || done) return <Wait />;
  if (!k) return <NotFound />;
  const left = Math.max(0, Math.floor((k.hold_expires_at.getTime() - now - ahead.current) / 1000)), e = k.snapshot.experience;
  if (k.status === 'expired' || !left) return <Narrow><h1 className="text-4xl">{b.expiredTitle}</h1><p className="mt-2 mb-6">{b.expiredText}</p><Link to={k.slug ? `experiences/${k.slug}` : 'search'} className="btn">{b.again}</Link></Narrow>;
  const pay = (ok: boolean) => act(async (f) => { const payment = await run<string>('begin_payment', { booking: id, accept_terms: f.terms === 'yes' }); await run('demo_payment', { payment, succeed: ok }); if (ok) bookedNow(); });
  return (
    <Narrow>
      <h1 className="text-3xl sm:text-4xl">{b.checkout}</h1>
      <p className="mt-2 flex items-baseline justify-between gap-4"><span>{b.left}</span><bdi className="text-xl font-semibold tabular-nums" role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</bdi></p>
      {!!clashes?.length && <p className="note note-warm mt-3">{t.svc.clashes} {clashes.map((c) => c.title).join(l === 'ar' ? '، ' : ', ')}.</p>}
      <div className="ticket mt-5"><h2 className="font-sans text-xl font-semibold">{e[`title_${l}`]}</h2><p className="mt-1 text-lg">{weekday(k.starts_at, l)}{!byDay(e.price_unit) && <>{l === 'ar' ? '، ' : ', '}{time(k.starts_at, l)}</>}</p><p>{people(k.party, l)}{byDay(e.price_unit) && <>{l === 'ar' ? '، ' : ', '}{units(k.units, e.price_unit, t, l)}</>}</p>
        <p className="mt-3">{b.seller}: <bdi className="font-medium">{k.snapshot.seller[`name_${l}`]}</bdi>{l === 'ar' ? '، ' : ', '}{t.mid.licence} <bdi>{k.snapshot.seller.license_number}</bdi>{k.snapshot.lead && <span className="block">{b.lead}: <bdi>{k.snapshot.lead[`name_${l}`]}</bdi></span>}<span className="block">{t.mid.via} {t.mid.us}</span><span className="mt-1 block text-sm">{t.mid.line}</span></p>
        <TripExtras id={id} /><RequestSeen value={k.request} />
        <p className="mt-4 flex items-baseline justify-between gap-4 border-t border-stone/15 pt-3 text-xl font-semibold"><span>{b.total}</span><bdi>{money(k.total_halalas, l)}</bdi></p></div>
      <h2 className="mt-7 mb-1 text-2xl">{b.policy}</h2><Policy {...k.snapshot.policy} />
      {failed?.at(-1)?.status === 'failed' && <p role="alert" className="mt-6 note note-bad text-danger">{b.failed}</p>}
      <section className="mt-6">
        <ActionForm action={(s, f) => pay(f.get('outcome') !== 'fail')(s, f)} errors={t.errors} className="grid gap-4">
          <label className="flex items-start gap-3"><input type="checkbox" name="terms" value="yes" className="mt-1.5 size-5 shrink-0 accent-forest" defaultChecked={!!k.terms_accepted_at} key={String(!!k.terms_accepted_at)} /><span>{b.terms}</span></label>
          <button className="btn btn-lime text-lg" name="outcome" value="ok">{b.payOk}</button><p className="-mt-2 text-center text-sm">{b.payText}</p>
          <details><summary className="min-h-11 cursor-pointer content-center text-sm underline underline-offset-4">{t.trip2.team}</summary><button className="btn btn-line mt-1" name="outcome" value="fail">{b.payFail}</button></details>
        </ActionForm>
      </section>
      <div className="mt-4"><Button run={() => run('cancel_booking', { booking: id, why: null })}>{b.giveUp}</Button></div>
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
    <Narrow><MineTabs at="trips" /><h1 className="mb-6 text-3xl sm:text-4xl">{b.trips}</h1>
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

type Meeting = { place_ar: string; place_en: string; lat: number | null; lng: number | null };
const mapOf = (p: Meeting) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
/** The exact place, which only a confirmed booking is given. */
function Where({ place, text }: { place?: Meeting; text: string }) {
  const { t, locale: l } = useApp();
  return <p className="mt-3 border-t border-stone/15 pt-3"><span className="block text-sm">{t.trip2.where}</span>{place?.[`place_${l}`] ?? text}{place?.lat != null && <a href={mapOf(place)} target="_blank" rel="noreferrer" onClick={() => afterBooking('meeting')} className="btn btn-line mt-2 flex w-fit">{t.trip2.map}</a>}</p>;
}
/** One optional question. The answer is added to a sum; it is tied to no booking and no name. */
function Felt({ q }: { q: 'ease' | 'end' }) {
  const { t } = useApp(), f = t.felt, [done, setDone] = useState(() => { try { return !!sessionStorage.getItem(`tg-felt-${q}`); } catch { return false; } });
  if (done) return <p role="status" className="mt-4 text-sm">{f.thanks}</p>;
  return <fieldset className="no-print mt-5 rounded-xl border border-stone/20 p-4"><legend className="px-2 font-medium">{f[q]}</legend><div className="flex flex-wrap gap-2">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="chip" onClick={() => { felt(q, n); setDone(true); try { sessionStorage.setItem(`tg-felt-${q}`, '1'); } catch { /* asked again next time */ } }}>{f.marks[n - 1]}</button>)}</div><p className="mt-2 text-sm">{f.note}</p></fieldset>;
}
/** Without the start code and without the booking number: the family needs neither. */
function Share({ text }: { text: string }) {
  const { t } = useApp();
  return <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" onClick={(e) => { afterBooking('share'); if (navigator.share && matchMedia('(pointer: coarse)').matches) { e.preventDefault(); navigator.share({ text }).catch(() => { /* closed by the person */ }); } }} className="btn btn-line">{t.trip2.share}</a>;
}
export function RecoveryCode() {
  const { t } = useApp(), c = t.trip2, code = guestCode(), [done, setDone] = useState(false);
  if (!code) return null;
  return <section className="no-print mt-4 rounded-xl border border-stone/25 p-5"><h2 className="font-sans text-lg font-semibold">{c.codeTitle}</h2><p className="my-1 text-xl font-semibold tracking-wider select-all"><bdi dir="ltr">{code}</bdi></p><p>{c.codeText}</p><button className="link min-h-11" onClick={() => navigator.clipboard?.writeText(code).then(() => setDone(true), () => { /* it can be selected by hand */ })}>{done ? c.copied : c.copy}</button></section>;
}
/** What the traveller needs at the meeting place stays on the phone, because the mountains often have no signal. */
type Kept = { title: Record<string, any>; starts: number; day: boolean; party: number; ref: string; code: string | null; seller: Party; place?: Meeting };
const keepTrip = (id: string, x: Kept) => { try { const { title_ar, title_en, meeting_ar, meeting_en } = x.title; localStorage.setItem(`tg-trip-${id}`, JSON.stringify({ ...x, title: { title_ar, title_en, meeting_ar, meeting_en } })); } catch { /* no room */ } };
const keptTrip = (id: string): Kept | null => { try { return JSON.parse(localStorage.getItem(`tg-trip-${id}`) ?? 'null'); } catch { return null; } };
/** With no signal the site cannot even ask who this is, so the kept trip shows on its own. */
export const OfflineTrip = ({ id, instead }: { id: string; instead: ReactNode }) => { const down = useDown(), x = keptTrip(id); return down && x ? <Offline x={x} /> : <>{instead}</>; };
function Offline({ x }: { x: Kept }) {
  const { t, locale: l } = useApp(), at = new Date(x.starts);
  return <Narrow><p className="note note-warm">{t.trip2.offline}</p><div className="ticket mt-5"><h1 className="text-2xl">{x.title[`title_${l}`]}</h1><p className="mt-1 text-lg font-medium">{weekday(at, l)}{!x.day && <> {time(at, l)}</>}</p><p>{people(x.party, l)}</p><p>{t.book.seller}: <bdi>{x.seller[`name_${l}`]}</bdi></p><Where place={x.place} text={x.title[`meeting_${l}`]} />{x.code && <p className="mt-3 border-t border-stone/15 pt-3">{t.trip.code}: <bdi className="text-2xl font-semibold">{x.code}</bdi></p>}</div>
    <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{t.care.numbers.map(([n, name]) => <li key={n}><a href={`tel:${n}`} className="grid min-h-16 content-center rounded-xl bg-danger px-3 text-center text-ivory"><bdi className="text-2xl font-semibold">{n}</bdi><span className="text-sm">{name}</span></a></li>)}</ul></Narrow>;
}

export function Trip({ id }: { id: string }) {
  const { t, locale: l } = useApp();
  const b = t.book, x = t.exp, act = useAct();
  const rows = useBooking(id), ok = uuid.test(id);
  const pays = useRead<{ id: string; status: string; amount_halalas: number }>('booking_payments', { p_booking: id }, ok)?.filter((x) => x.status !== 'not_started');
  const backs = useRead<{ id: string; status: string; reason: string; amount_halalas: number }>('booking_refunds', { p_booking: id }, ok);
  const quote = useRead<{ refund_halalas: number }>('cancellation_quote', { booking: id }, ok)?.[0];
  const place = useRead<Meeting>('trip_meeting', { p_booking: id }, ok)?.[0], down = useDown(), k = rows?.[0];
  useEffect(() => { if (k && ['confirmed', 'in_progress'].includes(k.status)) keepTrip(id, { title: k.snapshot.experience, starts: +k.starts_at, day: byDay(k.snapshot.experience.price_unit), party: k.party, ref: k.reference, code: k.start_code, seller: k.snapshot.seller, place }); }, [k, place]);
  if (!rows) return down && keptTrip(id) ? <Offline x={keptTrip(id)!} /> : <Wait />;
  if (!k) return <NotFound />;
  const live = ['confirmed', 'in_progress'].includes(k.status), theDay = live && riyadhDay(k.starts_at) <= today(), sep = l === 'ar' ? '، ' : ', ';
  const s = k.snapshot, e = s.experience, canCancel = k.status === 'confirmed' && k.starts_at.getTime() > Date.now();
  return (
    <Narrow>
      {theDay && <Urgent id={id} open />}
      <p className="font-medium text-forest">{b.status[k.status]}</p>
      <h1 className="text-3xl sm:text-4xl">{k.status === 'confirmed' ? b.confirmedTitle : e[`title_${l}`]}</h1>
      {k.cancelled_by && <p className="note note-warm mt-3">{b.by[k.cancelled_by]}{k.cancel_reason !== '-' && <>. {t.account.reason}: <bdi>{k.cancel_reason}</bdi></>}</p>}
      <div className="ticket mt-5"><h2 className="font-sans text-xl font-semibold">{e[`title_${l}`]}</h2><p className="mt-1 text-lg font-medium">{weekday(k.starts_at, l)}{!byDay(e.price_unit) && <>{sep}{time(k.starts_at, l)}</>}</p><p>{people(k.party, l)}{byDay(e.price_unit) && <>{sep}{units(k.units, e.price_unit, t, l)}</>}{sep}<bdi className="font-medium">{money(k.total_halalas, l)}</bdi></p><p>{b.seller}: <bdi>{s.seller[`name_${l}`]}</bdi></p>
        {live && <Where place={place} text={e[`meeting_${l}`]} />}
        {k.status === 'confirmed' && <div className="no-print mt-4 flex flex-wrap gap-x-5"><Share text={[t.trip2.shareText, e[`title_${l}`], `${weekday(k.starts_at, l)}${byDay(e.price_unit) ? '' : `${sep}${time(k.starts_at, l)}`}`, place?.[`place_${l}`] ?? e[`meeting_${l}`], place?.lat ? mapOf(place) : '', `${b.seller}: ${s.seller[`name_${l}`]}`].filter(Boolean).join('\n')} /></div>}</div>
      {live && !theDay && <Urgent id={id} open />}
      {k.status === 'confirmed' && <BeforeTrip id={id} code={k.start_code} canMove={k.can_move} changes={k.changes} />}
      <RecoveryCode />
      {live && <Felt q="ease" />}
      {live && <SafeStrip id={id} />}
      {k.status === 'in_progress' && <p className="mt-4">{t.trip.running}</p>}
      {k.status === 'cancelled' && k.cancelled_by === 'provider' && <p className="mt-3">{t.day.declined} <Link to="search" params={{ category: e.category, not: k.slug ?? undefined, date: riyadhDay(k.starts_at) >= today() ? riyadhDay(k.starts_at) : undefined }} className="link">{t.day.replace}</Link></p>}
      {k.status === 'completed' && <><MyReview id={id} /><Felt q="end" />{k.slug && <Link to={`experiences/${k.slug}`} className="btn mt-4">{t.trip2.again}</Link>}</>}
      <TripExtras id={id} stopped={k.status === 'cancelled'} /><RequestSeen value={k.request} />
      <Messages id={id} open={k.can_message} />
      <TripCare id={id} live={live} after={k.status === 'completed'} />
      {k.can_message && !live && <Urgent id={id} />}
      <h2 className="mt-9 text-2xl">{b.passport}</h2><p className="mt-1 mb-4 text-stone/80">{b.passportText} {t.mid.line}</p>
      <Facts rows={[[b.ref, k.reference], [t.work.experience, e[`title_${l}`]], [b.when, `${weekday(k.starts_at, l)} ${time(k.starts_at, l)}`], [b.party, people(k.party, l)], ...(byDay(e.price_unit) ? [[e.price_unit === 'night' ? t.svc.nights : t.svc.days, units(k.units, e.price_unit, t, l)] as [string, string]] : []), [x.meeting, e[`meeting_${l}`]], [b.seller, s.seller[`name_${l}`]], [b.licence, s.seller.license_number], [b.checked, day(new Date(s.seller.checked_at), l)], [t.mid.via, t.mid.us],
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
