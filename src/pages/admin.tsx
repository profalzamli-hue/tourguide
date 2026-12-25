import { InvestQueue } from './invest';
import { ReportQueue } from '../components/care';
import { MediaQueue } from '../components/wall';
import { Funnel, ReviewQueue } from '../components/trust';
import { JobQueue } from './jobs';
import type { ReactNode } from 'react';
import { NotFound } from '../app';
import { ActionForm, Area, Choices, failure, read, Select, Submit, type State } from '../components/form';
import { Facts, Narrow } from '../components/ui';
import { changed, run, useRead, type Me } from '../db';
import { day, list, time } from '../i18n';
import { go, href, Link, useApp } from '../router';

const decides = (me: Me) => me.roles.includes('compliance_officer');
export function Admin({ me }: { me: Me }) {
  const { t, locale: l } = useApp();
  const a = t.admin;
  const queue = useRead('application_queue');
  const providers = useRead('licence_list', { p_lang: l });
  const audit = useRead('recent_audit');
  const content = useRead('content_queue', { p_lang: l });
  const renewals = useRead('renewal_queue', { p_lang: l });
  const attention = useRead(decides(me) ? null : 'booking_problems', { p_lang: l });
  const gates = useRead('gate_list', { p_lang: l });
  const row = (key: string, to: string, name: string, sub: string, end: ReactNode) => <li key={key}><Link to={to} className="grid min-h-16 grid-cols-[1fr_auto] items-center gap-4 px-2 py-2 rounded-2xl hover:bg-white"><span><span className="block font-semibold"><bdi>{name}</bdi></span><span className="text-sm text-stone/75">{sub}</span></span>{end}</Link></li>;
  const ul = 'divide-y divide-stone/12';
  const sep = l === 'ar' ? '، ' : ', ';
  return (
    <div className="mx-auto grid max-w-6xl gap-3 px-3 py-6 sm:gap-4 sm:py-10 lg:grid-cols-[1.4fr_1fr]">
      <div className="px-2 pb-3 lg:col-span-2"><h1 className="text-5xl">{a.title}</h1>{!decides(me) && <p className="mt-2">{a.decidesContent}</p>}</div>
      <div className="grid content-start gap-3 sm:gap-4">
        {!decides(me) && <ReportQueue />}
        <section className="panel p-5 sm:p-7"><h2 className="mb-4 text-2xl">{a.queue}</h2>{queue && (queue.length ? <ul className={ul}>{queue.map((q) => row(q.id, `admin/${q.id}`, q.display_name, t.provider[q.kind as 'guide'] + sep + day(q.created_at, l), <span className="link">{a.review}</span>))}</ul> : <p>{a.empty}</p>)}</section>
        {!decides(me) && <section className="panel p-5 sm:p-7"><h2 className="mb-4 text-2xl">{t.book.attention}</h2>{attention && (attention.length ? <ul className={ul}>{attention.map((b) => <li key={b.id} className="py-2.5"><span className="block font-semibold">{b.title}</span><span className="text-sm"><bdi>{b.reference}</bdi>{sep}<span className="text-danger">{b.why === 'licence' ? t.book.attentionLicence : b.why === 'money' ? t.book.attentionMoney : t.trip.attentionNotStarted}</span></span></li>)}</ul> : <p>{t.book.noAttention}</p>)}</section>}
        {!decides(me) && <section className="panel p-5 sm:p-7"><h2 className="mb-4 text-2xl">{a.content}</h2>{content && (content.length ? <ul className={ul}>{content.map((c) => row(c.id, `admin/content/${c.id}`, c.title, `${c.name}${sep}${a.version} ${c.version}`, <span className="link">{a.review}</span>))}</ul> : <p>{a.noContent}</p>)}</section>}
        <MediaQueue />
        {!decides(me) && <ReviewQueue />}
        <InvestQueue canDecide={!decides(me)} />
        <JobQueue canDecide={!decides(me)} />
        <section className="panel p-5 sm:p-7"><h2 className="mb-4 text-2xl">{a.renewals}</h2>{renewals && (renewals.length ? <ul className={ul}>{renewals.map((r) => row(r.id, `admin/renewals/${r.id}`, r.name, `${t.work.newDate}: ${day(r.new_date, l)}`, <span className="link">{a.review}</span>))}</ul> : <p>{a.noRenewals}</p>)}</section>
        <section className="panel p-5 sm:p-7"><h2 className="mb-4 text-2xl">{a.providers}</h2><ul className={ul}>{providers?.map((p) => row(p.id, `admin/providers/${p.id}`, p.name, `${t.provider[p.kind as 'guide']}${sep}${t.provider.expires} ${day(p.expires, l)}`, <span className={p.state === 'verified' ? 'text-forest' : 'font-medium text-danger'}>{a.licence[p.state]}</span>))}</ul></section>
      </div>
      <div className="grid content-start gap-3 sm:gap-4">
        <section className="panel p-5 sm:p-7"><h2 className="text-2xl">{t.board.title}</h2><p className="my-2">{t.board.lead}</p><Link to="board" className="btn">{t.board.enter}</Link></section>
        <Funnel />
        <section className="panel p-5 sm:p-7"><h2 className="mb-2 text-2xl">{a.gates}</h2><p className="mb-4 text-stone/80">{a.gatesText}</p><ul className={ul}>{gates?.map((g) => <li key={g.key} className="grid grid-cols-[1fr_auto] gap-4 py-2.5"><span>{g.title}</span><span className={g.approved_reference ? 'text-forest' : 'text-danger'}>{g.approved_reference ? a.done : a.open}</span></li>)}</ul></section>
        <section className="panel p-5 sm:p-7"><h2 className="mb-4 text-2xl">{a.audit}</h2>{audit && (audit.length ? <ol className={ul}>{audit.map((e) => <li key={e.id} className="py-2.5"><span className="block font-medium">{a.actions[e.action] ?? e.action}</span><span className="text-sm text-stone/75">{e.name && <><bdi>{e.name}</bdi>{sep}</>}<bdi>{day(e.at, l)} {time(e.at, l)}</bdi></span></li>)}</ol> : <p>{a.noAudit}</p>)}</section>
      </div>
    </div>
  );
}

const Back = () => <Link to="admin" className="link">{useApp().t.admin.back}</Link>;
const uuid = /^[0-9a-f-]{36}$/;

export function Review({ id, me }: { id: string; me: Me }) {
  const { t, locale: l } = useApp();
  const a = t.admin, v = t.provider;
  const rows = useRead('application_page', { p_lang: l, p_application: id }, uuid.test(id));
  if (!rows) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  const r = rows[0];
  if (!r) return <NotFound />;
  const decide = async (_: State, form: FormData): Promise<State> => {
    const f = read(form), ok = f.decision === 'approve';
    if (!f.decision) return { error: 'check', fields: { decision: 'required' }, values: f };
    try { await run('decide_application', { app_id: id, approve: ok, source: ok ? f.source : null, note: ok ? f.note : null, reason: ok ? null : f.reason }); changed(); go(href(l, 'admin')); return {}; } catch (e) { return failure(e, f, t.errors); }
  };
  const facts: [string, string][] = [[a.applicant, r.full_name], [a.submitted, day(r.created_at, l)], [v.licence, r.license_number], [v.category, r.license_category], [v.expires, day(r.expires, l)], [v.base, r.base]];
  if (r.registration_number) facts.push([t.account.cr, r.registration_number]);
  facts.push([v.speaks, list(r.languages.map((x: string) => t.languages[x]), l)]);
  if (r.bio) facts.push([t.apply.bio, r.bio]);
  facts.push([t.mid.ownFact, r.own_service ? t.mid.ownYes : t.mid.ownNo]);
  if (r.status !== 'submitted') facts.push([a.decision, a.status[r.status]]);
  if (r.verification_source) facts.push([a.source, a.sources[r.verification_source]], [a.note, r.verification_note]);
  if (r.decision_reason) facts.push([a.reason, r.decision_reason]);
  return (
    <Narrow>
      <Back /><p className="mt-6 text-stone/75">{v[r.kind as 'guide']}</p><h1 className="mb-6 text-4xl break-words"><bdi>{r.display_name}</bdi></h1>
      <Facts rows={facts} />
      {r.status === 'submitted' && (decides(me) ? (
        <section className="mt-10"><h2 className="mb-1 text-2xl">{a.decision}</h2><p className="mb-5">{a.warning}</p>
          <ActionForm action={decide} errors={t.errors}>
            <Choices name="decision" label={a.decision} type="radio" options={[['approve', a.approve], ['reject', a.reject]]} />
            <Select name="source" label={a.source} initial="demo" options={[['demo', a.sources.demo]]} />
            <Area name="note" label={a.note} hint={a.noteHint} /><Area name="reason" label={a.reason} hint={a.reasonHint} /><Submit>{a.submit}</Submit>
          </ActionForm>
        </section>
      ) : <p className="mt-8">{a.readOnly}</p>)}
    </Narrow>
  );
}

export function ProviderReview({ id, me }: { id: string; me: Me }) {
  const { t, locale: l } = useApp();
  const a = t.admin, v = t.provider;
  const rows = useRead('licence_page', { p_lang: l, p_provider: id }, uuid.test(id));
  if (!rows) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  const p = rows[0];
  if (!p) return <NotFound />;
  const off = p.license_status === 'suspended';
  const act = async (_: State, form: FormData): Promise<State> => {
    const f = read(form);
    try { await run('set_license_status', { provider: id, suspend: !off, reason: f.why }); changed(); return {}; } catch (e) { return failure(e, f, t.errors); }
  };
  return (
    <Narrow>
      <Back /><p className="mt-6 text-stone/75">{v[p.kind as 'guide']}</p><h1 className="mb-6 text-4xl"><bdi>{p.name}</bdi></h1>
      <Facts rows={[[v.licence, p.license_number], [v.category, p.license_category], [v.expires, day(p.expires, l)], [v.checked, day(p.last_verified_at, l)], [v.base, p.base], [a.decision, a.licence[p.state]], ...(off ? [[a.why, p.status_reason] as [string, string]] : [])]} />
      {decides(me) ? <section className="mt-10"><h2 className="text-2xl">{off ? a.reinstate : a.suspend}</h2><p className="mb-5">{off ? a.reinstateText : a.suspendText}</p><ActionForm key={String(off)} action={act} errors={t.errors}><Area name="why" label={a.why} hint={a.whyHint} /><Submit>{off ? a.reinstate : a.suspend}</Submit></ActionForm></section> : <p className="mt-8">{a.readOnly}</p>}
    </Narrow>
  );
}
