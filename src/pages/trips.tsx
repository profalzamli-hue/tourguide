import { useEffect, useState } from 'react';
import { NotFound } from '../app';
import { ActionForm, Field, Submit } from '../components/form';
import { Facts, Narrow } from '../components/ui';
import { query, useQuery } from '../db';
import { day, money, num, people, time, weekday } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { Button, ul, useAct, type Office } from './work';

export type Tier = { hours: number; percent: number };
const uuid = /^[0-9a-f-]{36}$/;
const state = "case when b.status = 'pending_payment' and b.hold_expires_at <= now() then 'expired' else b.status::text end status";
type Party = { name_ar: string; name_en: string; license_number: string };
type Booked = { id: string; reference: string; status: string; starts_at: Date; ends_at: Date; party: number; total_halalas: number; hold_expires_at: Date; terms_accepted_at: Date | null; cancelled_by: string | null; cancel_reason: string | null; slug: string;
  snapshot: { experience: Record<string, any>; version: number; policy: { tiers: Tier[]; approved: boolean }; seller: Party & { kind: string; checked_at: string }; lead: Party | null } };

export function Policy({ tiers, approved }: { tiers: Tier[]; approved: boolean }) {
  const b = useApp().t.book;
  return <div className="text-sm"><ul className="divide-y divide-stone/20">{tiers.map((x) => <li key={x.hours} className="flex justify-between gap-4 py-2"><span>{x.hours ? b.tier.replace('{h}', String(x.hours)) : b.tierLast}</span><span className="shrink-0 font-medium">{x.percent ? `${b.back} ${x.percent}%` : b.none}</span></li>)}</ul>{!approved && <p className="mt-1">{b.policyExample}</p>}</div>;
}
const useTrip = (id: string) => useQuery<Booked>(uuid.test(id) ? `select b.*, ${state}, e.slug from bookings b join experiences e on e.id = b.experience_id where b.id = $1 and b.user_id = auth.uid()` : 'select 1 where false', uuid.test(id) ? [id] : []);
const useSlugless = (id: string) => useQuery<Booked>(uuid.test(id) ? `select b.*, ${state}, '' slug from bookings b where b.id = $1 and b.user_id = auth.uid()` : 'select 1 where false', uuid.test(id) ? [id] : []);
/** The listing may have been hidden since; the booking must still open. */
function useBooking(id: string) { const a = useSlugless(id), b = useTrip(id); return a && b && (b.length ? b : a); }
const Wait = () => <Narrow><p role="status">{useApp().t.loading}</p></Narrow>;

export function Checkout({ id }: { id: string }) {
  const { t, locale: l } = useApp();
  const b = t.book, act = useAct();
  const rows = useBooking(id);
  const failed = useQuery<{ status: string }>(uuid.test(id) ? 'select status::text from payments where booking_id = $1 order by created_at desc limit 1' : 'select 1 where false', uuid.test(id) ? [id] : []);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const k = rows?.[0], done = k && !['pending_payment', 'expired'].includes(k.status);
  useEffect(() => { if (done) go(href(l, `trips/${id}`), true); }, [done]);
  if (!rows || done) return <Wait />;
  if (!k) return <NotFound />;
  const left = Math.max(0, Math.floor((k.hold_expires_at.getTime() - now) / 1000)), e = k.snapshot.experience;
  if (k.status === 'expired' || !left) return <Narrow><h1 className="text-4xl">{b.expiredTitle}</h1><p className="mt-2 mb-6">{b.expiredText}</p><Link to={k.slug ? `experiences/${k.slug}` : 'search'} className="btn">{b.again}</Link></Narrow>;
  const pay = (ok: boolean) => act(async (f) => { const [p] = await query<{ id: string }>('select begin_payment($1, $2) id', [id, f.terms === 'yes']); await query('select demo_payment($1, $2)', [p.id, ok]); });
  return (
    <Narrow>
      <h1 className="text-4xl">{b.checkout}</h1>
      <p className="mt-4 flex items-baseline justify-between gap-4 border-s-4 border-copper bg-sand/60 px-4 py-3"><span>{b.left}</span><bdi className="text-2xl font-semibold tabular-nums" role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</bdi></p>
      <h2 className="mt-8 mb-3 text-2xl">{e[`title_${l}`]}</h2>
      <Facts rows={[[b.when, `${weekday(k.starts_at, l)} ${time(k.starts_at, l)}`], [b.party, people(k.party, l)], [b.seller, k.snapshot.seller[`name_${l}`]], ...(k.snapshot.lead ? [[b.lead, k.snapshot.lead[`name_${l}`]] as [string, string]] : []), [b.total, money(k.total_halalas, l)]]} />
      <h2 className="mt-8 mb-1 text-xl">{b.policy}</h2><Policy {...k.snapshot.policy} />
      {failed?.[0]?.status === 'failed' && <p role="alert" className="mt-6 border-s-4 border-danger bg-danger/8 px-4 py-3 text-danger">{b.failed}</p>}
      <section className="mt-8 border-t border-sand pt-6"><h2 className="text-2xl">{b.payTitle}</h2><p className="mt-1 mb-4">{b.payText}</p>
        <ActionForm action={(s, f) => pay(f.get('outcome') !== 'fail')(s, f)} errors={t.errors} className="grid gap-5">
          <label className="flex items-start gap-3"><input type="checkbox" name="terms" value="yes" className="mt-1.5 size-5 shrink-0 accent-forest" defaultChecked={!!k.terms_accepted_at} key={String(!!k.terms_accepted_at)} /><span>{b.terms}</span></label>
          <div className="flex flex-wrap gap-3"><button className="btn" name="outcome" value="ok">{b.payOk}</button><button className="btn btn-line" name="outcome" value="fail">{b.payFail}</button></div>
        </ActionForm>
      </section>
      <div className="mt-8 border-t border-sand pt-5"><Button run={() => query("select cancel_booking($1, null)", [id])}>{b.giveUp}</Button></div>
    </Narrow>
  );
}

export function Trips() {
  const { t, locale: l } = useApp();
  const b = t.book;
  const rows = useQuery<{ id: string; status: string; reference: string; starts_at: Date; title: string; party: number; past: boolean }>(`select b.id, b.reference, ${state}, b.starts_at, b.party, b.snapshot -> 'experience' ->> 'title_${l}' title, b.ends_at < now() as past from bookings b where b.user_id = auth.uid() order by b.starts_at`);
  if (!rows) return <Wait />;
  const live = rows.filter((r) => !r.past && ['pending_payment', 'confirmed', 'in_progress'].includes(r.status)), rest = rows.filter((r) => !live.includes(r)).reverse();
  const list = (xs: typeof rows) => <ul className={ul}>{xs.map((r) => <li key={r.id}><Link to={r.status === 'pending_payment' ? `checkout/${r.id}` : `trips/${r.id}`} className="grid min-h-16 grid-cols-[1fr_auto] items-center gap-4 px-2 py-3 hover:bg-sand/50"><span><span className="block font-semibold">{r.title}</span><span className="text-sm text-stone/75">{weekday(r.starts_at, l)} {time(r.starts_at, l)} <span className="ms-3">{people(r.party, l)}</span></span></span><span className={r.status === 'confirmed' ? 'font-medium text-forest' : r.status === 'pending_payment' ? 'link' : 'text-stone/75'}>{r.status === 'pending_payment' ? b.finish : b.status[r.status]}</span></Link></li>)}</ul>;
  return (
    <Narrow><h1 className="mb-7 text-4xl">{b.trips}</h1>
      {!rows.length && <div className="border-s-4 border-copper ps-5"><p className="text-xl font-medium">{b.noTrips}</p><p className="mb-4">{b.noTripsText}</p><Link to="search" className="btn">{b.find}</Link></div>}
      {!!live.length && <section className="mb-10"><h2 className="mb-3 text-2xl">{b.upcoming}</h2>{list(live)}</section>}
      {!!rest.length && <section><h2 className="mb-3 text-2xl">{b.past}</h2>{list(rest)}</section>}
    </Narrow>
  );
}

function Timeline({ id }: { id: string }) {
  const { t, locale: l } = useApp();
  const b = t.book, rows = useQuery<{ id: number; at: Date; actor: string; event: string; details: { amount?: number } }>('select id, at, actor, event, details from booking_events where booking_id = $1 order by id', [id]);
  return <ol className={ul}>{rows?.map((e) => <li key={e.id} className="py-2.5"><span className="block font-medium">{b.events[e.event]}{e.details.amount ? <> <bdi>{money(e.details.amount, l)}</bdi></> : null}</span><span className="text-sm text-stone/75">{b.actors[e.actor]} <bdi className="ms-3">{day(e.at, l)} {time(e.at, l)}</bdi></span></li>)}</ol>;
}

export function Trip({ id }: { id: string }) {
  const { t, locale: l } = useApp();
  const b = t.book, x = t.exp, act = useAct();
  const rows = useBooking(id), ok = uuid.test(id);
  const pays = useQuery<{ id: string; status: string; amount_halalas: number }>(ok ? "select id, status::text, amount_halalas from payments where booking_id = $1 and status <> 'not_started' order by created_at" : 'select 1 where false', ok ? [id] : []);
  const backs = useQuery<{ id: string; status: string; reason: string; amount_halalas: number }>(ok ? 'select id, status::text, reason, amount_halalas from refunds where booking_id = $1 order by created_at' : 'select 1 where false', ok ? [id] : []);
  const quote = useQuery<{ refund_halalas: number }>(ok ? 'select refund_halalas from cancellation_quote($1)' : 'select 1 where false', ok ? [id] : [])?.[0];
  if (!rows) return <Wait />;
  const k = rows[0];
  if (!k) return <NotFound />;
  const s = k.snapshot, e = s.experience, canCancel = k.status === 'confirmed' && k.starts_at.getTime() > Date.now();
  return (
    <Narrow>
      <p className="text-stone/75">{b.ref} <bdi className="font-medium">{k.reference}</bdi></p>
      <h1 className="text-4xl">{k.status === 'confirmed' ? b.confirmedTitle : e[`title_${l}`]}</h1>
      <p className={`mt-4 border-s-4 px-4 py-3 ${k.status === 'confirmed' ? 'border-mist bg-mist/15' : 'border-copper bg-sand/60'}`}><span className="font-semibold">{b.status[k.status]}</span>{k.cancelled_by && <span className="block">{b.by[k.cancelled_by]}{k.cancel_reason !== '-' && <>. {t.account.reason}: <bdi>{k.cancel_reason}</bdi></>}</span>}</p>
      <h2 className="mt-9 text-2xl">{b.passport}</h2><p className="mt-1 mb-4 text-stone/80">{b.passportText}</p>
      <Facts rows={[[t.work.experience, e[`title_${l}`]], [b.when, `${weekday(k.starts_at, l)} ${time(k.starts_at, l)}`], [b.party, people(k.party, l)], [x.meeting, e[`meeting_${l}`]], [b.seller, s.seller[`name_${l}`]], [b.licence, s.seller.license_number], [b.checked, day(new Date(s.seller.checked_at), l)],
        ...(s.lead ? [[b.lead, s.lead[`name_${l}`]] as [string, string]] : []), [b.version, num(s.version)], [x.includes, e[`includes_${l}`].join(l === 'ar' ? '، ' : ', ') || '—'], [x.excludes, e[`excludes_${l}`].join(l === 'ar' ? '، ' : ', ') || '—'], [x.safety, e[`safety_${l}`]], [b.total, money(k.total_halalas, l)]]} />
      <h3 className="mt-6 mb-1 text-xl">{b.policy}</h3><Policy {...s.policy} />
      {(!!pays?.length || !!backs?.length) && <section className="mt-9"><h2 className="mb-3 text-2xl">{b.money}</h2><ul className={ul}>
        {pays?.map((p) => <li key={p.id} className="flex justify-between gap-4 py-2.5"><span>{b.payStatus[p.status]}</span><bdi className="font-medium">{money(p.amount_halalas, l)}</bdi></li>)}
        {backs?.map((r) => <li key={r.id} className="py-2.5"><span className="flex justify-between gap-4"><span>{b.refund}: {b.refundStatus[r.status]}</span><bdi className="font-medium">{money(r.amount_halalas, l)}</bdi></span><span className="text-sm text-stone/75">{b.refundWhy[r.reason]}</span>{r.status === 'pending' && <div className="no-print mt-2"><Button run={() => query('select demo_refund($1)', [r.id])}>{b.settle}</Button></div>}</li>)}
      </ul></section>}
      <section className="mt-9"><h2 className="mb-3 text-2xl">{b.timeline}</h2><Timeline id={id} /></section>
      <div className="no-print mt-9 grid gap-8 border-t border-sand pt-6">
        <button className="btn btn-line justify-self-start" onClick={() => print()}>{b.print}</button>
        {canCancel && quote && <details><summary className="link min-h-11 cursor-pointer content-center">{b.cancel}</summary><p className="mt-3 mb-4 text-lg">{b.cancelQuote}: <bdi className="font-semibold">{money(quote.refund_halalas, l)}</bdi></p><ActionForm action={act((f) => query('select cancel_booking($1, $2)', [id, f.why]))} errors={t.errors}><Field name="why" label={b.cancelWhy} hint={b.optional} /><Submit quiet>{b.cancelGo}</Submit></ActionForm></details>}
      </div>
    </Narrow>
  );
}

export function OfficeBookings({ p }: { p: Office }) {
  const { t, locale: l } = useApp();
  const b = t.book, act = useAct();
  const rows = useQuery(`select b.id, b.reference, b.status::text, b.starts_at, b.party, b.guest_name, b.provider_id, b.cancelled_by, b.cancel_reason, b.snapshot -> 'experience' ->> 'title_${l}' title from bookings b where (b.provider_id = $1 or b.lead_id = $1) and b.user_id <> auth.uid() order by b.status <> 'confirmed', b.starts_at limit 100`, [p.id]);
  return (
    <div className="max-w-3xl"><p className="mb-6">{b.officeText}</p>
      {rows && (rows.length ? <ul className={ul}>{rows.map((r) => (
        <li key={r.id} className="py-4"><div className="grid grid-cols-[1fr_auto] gap-4"><span><span className="block font-semibold">{r.title}</span><span className="block">{weekday(r.starts_at, l)} {time(r.starts_at, l)}</span><span className="text-sm text-stone/75"><bdi>{r.guest_name}</bdi> <span className="ms-3">{people(r.party, l)}</span> <bdi className="ms-3">{r.reference}</bdi></span></span><span className={r.status === 'confirmed' ? 'font-medium text-forest' : 'text-stone/75'}>{b.status[r.status]}</span></div>
          {r.cancelled_by && <p className="mt-1 text-sm">{b.by[r.cancelled_by]}{r.cancel_reason !== '-' && <>. {t.account.reason}: <bdi>{r.cancel_reason}</bdi></>}</p>}
          {r.status === 'confirmed' && p.editor && r.provider_id === p.id && r.starts_at > new Date() && <details className="mt-1"><summary className="link min-h-11 cursor-pointer content-center">{b.providerCancel}</summary><p className="my-3">{b.providerCancelText}</p><ActionForm action={act((f) => query('select cancel_booking($1, $2)', [r.id, f.why]))} errors={t.errors}><Field name="why" label={b.cancelWhy} hint={b.whyShown} /><Submit quiet>{b.cancelGo}</Submit></ActionForm></details>}
        </li>))}</ul> : <p>{b.noBookings}</p>)}
    </div>
  );
}
