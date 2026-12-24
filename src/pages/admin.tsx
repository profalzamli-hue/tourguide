import type { ReactNode } from 'react';
import { NotFound } from '../app';
import { ActionForm, Area, Choices, failure, read, Select, Submit, type State } from '../components/form';
import { Facts, Narrow } from '../components/ui';
import { changed, query, useQuery, type Me } from '../db';
import { day, list, time } from '../i18n';
import { go, href, Link, useApp } from '../router';

const decides = (me: Me) => me.roles.includes('compliance_officer');
const state = "case when p.license_status = 'suspended' then 'suspended' when p.license_expires_on < today_riyadh() then 'expired' else 'verified' end";

export function Admin({ me }: { me: Me }) {
  const { t, locale: l } = useApp();
  const a = t.admin;
  const queue = useQuery("select id, kind, display_name, created_at from provider_applications where status = 'submitted' order by created_at limit 100");
  const providers = useQuery(`select p.id, p.kind, p.name_${l} name, p.license_expires_on::text expires, ${state} state from providers p order by p.license_expires_on`);
  const audit = useQuery('select l.id, l.at, l.action, p.full_name as name from audit_log l left join profiles p on p.id = l.actor order by l.id desc limit 30');
  const content = useQuery(`select v.id, v.content ->> 'title_${l}' title, v.version, p.name_${l} name from experience_versions v join experiences e on e.id = v.experience_id join providers p on p.id = e.provider_id where v.status = 'in_review' order by v.updated_at`);
  const renewals = useQuery(`select r.id, r.new_expires_on::text new_date, p.name_${l} name from license_renewals r join providers p on p.id = r.provider_id where r.status = 'submitted' order by r.created_at`);
  const attention = useQuery(decides(me) ? null : `select b.id, b.reference, b.snapshot -> 'experience' ->> 'title_${l}' title, not (is_live(b.provider_id) and (b.lead_id is null or is_live(b.lead_id))) licence from bookings b
    where (b.status = 'confirmed' and b.starts_at > now() and not (is_live(b.provider_id) and (b.lead_id is null or is_live(b.lead_id)))) or exists (select 1 from payments p where p.booking_id = b.id and p.status = 'reconciliation_required') order by b.starts_at`);
  const gates = useQuery(`select key, title_${l} title, approved_reference from launch_gates order by sort`);
  const row = (key: string, to: string, name: string, sub: string, end: ReactNode) => <li key={key}><Link to={to} className="grid min-h-16 grid-cols-[1fr_auto] items-center gap-4 px-2 py-2 hover:bg-sand/50"><span><span className="block font-semibold"><bdi>{name}</bdi></span><span className="text-sm text-stone/75">{sub}</span></span>{end}</Link></li>;
  const ul = 'divide-y divide-sand border-y border-sand';
  const sep = l === 'ar' ? '، ' : ', ';
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-5 py-10 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
      <div className="lg:col-span-2"><h1 className="text-4xl">{a.title}</h1>{!decides(me) && <p className="mt-2">{a.decidesContent}</p>}</div>
      <div className="grid content-start gap-12">
        <section><h2 className="mb-4 text-2xl">{a.queue}</h2>{queue && (queue.length ? <ul className={ul}>{queue.map((q) => row(q.id, `admin/${q.id}`, q.display_name, t.provider[q.kind as 'guide'] + sep + day(q.created_at, l), <span className="link">{a.review}</span>))}</ul> : <p>{a.empty}</p>)}</section>
        {!decides(me) && <section><h2 className="mb-4 text-2xl">{t.book.attention}</h2>{attention && (attention.length ? <ul className={ul}>{attention.map((b) => <li key={b.id} className="py-2.5"><span className="block font-semibold">{b.title}</span><span className="text-sm"><bdi>{b.reference}</bdi>{sep}<span className="text-danger">{b.licence ? t.book.attentionLicence : t.book.attentionMoney}</span></span></li>)}</ul> : <p>{t.book.noAttention}</p>)}</section>}
        {!decides(me) && <section><h2 className="mb-4 text-2xl">{a.content}</h2>{content && (content.length ? <ul className={ul}>{content.map((c) => row(c.id, `admin/content/${c.id}`, c.title, `${c.name}${sep}${a.version} ${c.version}`, <span className="link">{a.review}</span>))}</ul> : <p>{a.noContent}</p>)}</section>}
        <section><h2 className="mb-4 text-2xl">{a.renewals}</h2>{renewals && (renewals.length ? <ul className={ul}>{renewals.map((r) => row(r.id, `admin/renewals/${r.id}`, r.name, `${t.work.newDate}: ${day(r.new_date, l)}`, <span className="link">{a.review}</span>))}</ul> : <p>{a.noRenewals}</p>)}</section>
        <section><h2 className="mb-4 text-2xl">{a.providers}</h2><ul className={ul}>{providers?.map((p) => row(p.id, `admin/providers/${p.id}`, p.name, `${t.provider[p.kind as 'guide']}${sep}${t.provider.expires} ${day(p.expires, l)}`, <span className={p.state === 'verified' ? 'text-forest' : 'font-medium text-danger'}>{a.licence[p.state]}</span>))}</ul></section>
      </div>
      <div className="grid content-start gap-12">
        <section><h2 className="mb-2 text-2xl">{a.gates}</h2><p className="mb-4 text-stone/80">{a.gatesText}</p><ul className={ul}>{gates?.map((g) => <li key={g.key} className="grid grid-cols-[1fr_auto] gap-4 py-2.5"><span>{g.title}</span><span className={g.approved_reference ? 'text-forest' : 'text-danger'}>{g.approved_reference ? a.done : a.open}</span></li>)}</ul></section>
        <section><h2 className="mb-4 text-2xl">{a.audit}</h2>{audit && (audit.length ? <ol className={ul}>{audit.map((e) => <li key={e.id} className="py-2.5"><span className="block font-medium">{a.actions[e.action] ?? e.action}</span><span className="text-sm text-stone/75">{e.name && <><bdi>{e.name}</bdi>{sep}</>}<bdi>{day(e.at, l)} {time(e.at, l)}</bdi></span></li>)}</ol> : <p>{a.noAudit}</p>)}</section>
      </div>
    </div>
  );
}

const Back = () => <Link to="admin" className="link">{useApp().t.admin.back}</Link>;
const uuid = /^[0-9a-f-]{36}$/;

export function Review({ id, me }: { id: string; me: Me }) {
  const { t, locale: l } = useApp();
  const a = t.admin, v = t.provider;
  const rows = useQuery(uuid.test(id) ? `select a.*, a.license_expires_on::text expires, p.full_name, d.name_${l} base from provider_applications a join profiles p on p.id = a.user_id join destinations d on d.slug = a.base_destination where a.id = $1` : 'select 1 where false', uuid.test(id) ? [id] : []);
  if (!rows) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  const r = rows[0];
  if (!r) return <NotFound />;
  const decide = async (_: State, form: FormData): Promise<State> => {
    const f = read(form), ok = f.decision === 'approve';
    if (!f.decision) return { error: 'check', fields: { decision: 'required' }, values: f };
    try { await query('select decide_application($1, $2, $3, $4, $5)', [id, ok, ok ? f.source : null, ok ? f.note : null, ok ? null : f.reason]); changed(); go(href(l, 'admin')); return {}; } catch (e) { return failure(e, f, t.errors); }
  };
  const facts: [string, string][] = [[a.applicant, r.full_name], [a.submitted, day(r.created_at, l)], [v.licence, r.license_number], [v.category, r.license_category], [v.expires, day(r.expires, l)], [v.base, r.base]];
  if (r.registration_number) facts.push([t.account.cr, r.registration_number]);
  facts.push([v.speaks, list(r.languages.map((x: string) => t.languages[x]), l)]);
  if (r.bio) facts.push([t.apply.bio, r.bio]);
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
  const rows = useQuery(uuid.test(id) ? `select p.*, p.name_${l} name, p.license_expires_on::text expires, d.name_${l} base, ${state} state from providers p join destinations d on d.slug = p.base_destination where p.id = $1` : 'select 1 where false', uuid.test(id) ? [id] : []);
  if (!rows) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  const p = rows[0];
  if (!p) return <NotFound />;
  const off = p.license_status === 'suspended';
  const act = async (_: State, form: FormData): Promise<State> => {
    const f = read(form);
    try { await query('select set_license_status($1, $2, $3)', [id, !off, f.why]); changed(); return {}; } catch (e) { return failure(e, f, t.errors); }
  };
  return (
    <Narrow>
      <Back /><p className="mt-6 text-stone/75">{v[p.kind as 'guide']}</p><h1 className="mb-6 text-4xl"><bdi>{p.name}</bdi></h1>
      <Facts rows={[[v.licence, p.license_number], [v.category, p.license_category], [v.expires, day(p.expires, l)], [v.checked, day(p.last_verified_at, l)], [v.base, p.base], [a.decision, a.licence[p.state]], ...(off ? [[a.why, p.status_reason] as [string, string]] : [])]} />
      {decides(me) ? <section className="mt-10"><h2 className="text-2xl">{off ? a.reinstate : a.suspend}</h2><p className="mb-5">{off ? a.reinstateText : a.suspendText}</p><ActionForm key={String(off)} action={act} errors={t.errors}><Area name="why" label={a.why} hint={a.whyHint} /><Submit>{off ? a.reinstate : a.suspend}</Submit></ActionForm></section> : <p className="mt-8">{a.readOnly}</p>}
    </Narrow>
  );
}
