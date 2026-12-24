import { NotFound } from '../app';
import { ActionForm, Area, Choices, Select, Submit } from '../components/form';
import { Facts, Narrow } from '../components/ui';
import { query, useQuery, type Me } from '../db';
import { day, duration, list, money, people } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { useAct } from './work';

const uuid = /^[0-9a-f-]{36}$/;
const Back = () => <Link to="admin" className="link">{useApp().t.admin.back}</Link>;

/** Shows only what changed, beside what visitors see now. */
export function ContentReview({ id, me }: { id: string; me: Me }) {
  const { t, locale: l } = useApp();
  const a = t.admin, f = t.work.f, act = useAct();
  const rows = useQuery(uuid.test(id) ? `select v.version, v.status, v.reason, v.content c, o.content old, p.name_${l} provider from experience_versions v join experiences e on e.id = v.experience_id join providers p on p.id = e.provider_id left join experience_versions o on o.experience_id = e.id and o.status = 'published' and o.id <> v.id where v.id = $1` : 'select 1 where false', uuid.test(id) ? [id] : []);
  const names = useQuery<{ id: string; name: string }>(`select id::text, name_${l} name from providers union all select slug, name_${l} from destinations`);
  if (!rows || !names) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  const v = rows[0];
  if (!v) return <NotFound />;
  const name = (x: string | null) => names.find((n) => n.id === x)?.name ?? f.leadNone;
  const items = (x: string[]) => (x.length ? x.join('\n') : '—');
  const show: [string, string, (c: any) => string][] = [
    ['title_ar', f.titleAr, (c) => c.title_ar], ['title_en', f.titleEn, (c) => c.title_en], ['summary_ar', f.summaryAr, (c) => c.summary_ar], ['summary_en', f.summaryEn, (c) => c.summary_en],
    ['destination', f.destination, (c) => name(c.destination)], ['category', f.category, (c) => t.categories[c.category]], ['lead_id', f.lead, (c) => name(c.lead_id)],
    ['price', f.price, (c) => `${money(c.price_halalas, l)} ${t.exp[c.price_unit as 'person']}`], ['duration_min', t.exp.duration, (c) => duration(c.duration_min, l)], ['max_group', f.max, (c) => people(c.max_group, l)], ['effort', f.effort, (c) => t.exp.efforts[c.effort]],
    ['languages', f.languages, (c) => list(c.languages.map((x: string) => t.languages[x]), l)],
    ['includes_ar', f.includesAr, (c) => items(c.includes_ar)], ['includes_en', f.includesEn, (c) => items(c.includes_en)], ['excludes_ar', f.excludesAr, (c) => items(c.excludes_ar)], ['excludes_en', f.excludesEn, (c) => items(c.excludes_en)],
    ['meeting_ar', f.meetingAr, (c) => c.meeting_ar], ['meeting_en', f.meetingEn, (c) => c.meeting_en], ['safety_ar', f.safetyAr, (c) => c.safety_ar], ['safety_en', f.safetyEn, (c) => c.safety_en],
  ];
  const diff = show.filter(([, , get]) => !v.old || get(v.c) !== get(v.old));
  const decide = act(async (x) => {
    if (!x.decision) return { fields: { decision: 'required' } };
    await query('select decide_experience($1, $2, $3)', [id, x.decision === 'publish', x.why]); go(href(l, 'admin')); return null;
  });
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <Back /><p className="mt-6 text-stone/75"><bdi>{v.provider}</bdi>{l === 'ar' ? '، ' : ', '}{a.version} {v.version}</p>
      <h1 className="mb-6 text-4xl">{v.c[`title_${l}`]}</h1>
      {!v.old && <p className="mb-5 border-s-4 border-copper ps-4">{a.firstVersion}</p>}
      <dl className="divide-y divide-sand border-y border-sand">
        {diff.map(([k, label, get]) => <div key={k} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[10rem_1fr]"><dt className="font-medium">{label}</dt><dd className="grid gap-3">
          {v.old && <div className="text-stone/75"><p className="text-sm">{a.now}</p><p className="whitespace-pre-line" dir="auto">{get(v.old)}</p></div>}
          <div className={v.old ? 'border-s-4 border-mist ps-3' : ''}>{v.old && <p className="text-sm text-stone/75">{a.proposed}</p>}<p className="whitespace-pre-line" dir="auto">{get(v.c)}</p></div></dd></div>)}
      </dl>
      {v.status === 'in_review' && (me.roles.includes('admin') ? <section className="mt-10 max-w-xl"><h2 className="mb-1 text-2xl">{a.decision}</h2><p className="mb-5">{a.warning}</p>
        <ActionForm action={decide} errors={t.errors}><Choices name="decision" label={a.decision} type="radio" options={[['publish', a.publish], ['return', a.returnIt]]} /><Area name="why" label={a.returnWhy} hint={a.returnHint} /><Submit>{a.submit}</Submit></ActionForm></section> : <p className="mt-8">{a.contentReadOnly}</p>)}
    </div>
  );
}

export function RenewalReview({ id, me }: { id: string; me: Me }) {
  const { t, locale: l } = useApp();
  const a = t.admin, v = t.provider, act = useAct();
  const rows = useQuery(uuid.test(id) ? `select r.status::text, r.new_expires_on::text new_date, r.created_at, p.kind, p.name_${l} name, p.license_number, p.license_category, p.license_expires_on::text expires from license_renewals r join providers p on p.id = r.provider_id where r.id = $1` : 'select 1 where false', uuid.test(id) ? [id] : []);
  if (!rows) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  const r = rows[0];
  if (!r) return <NotFound />;
  const decide = act(async (x) => {
    if (!x.decision) return { fields: { decision: 'required' } };
    const ok = x.decision === 'approve';
    await query('select decide_renewal($1, $2, $3, $4, $5)', [id, ok, ok ? x.source : null, ok ? x.note : null, ok ? null : x.reason]); go(href(l, 'admin')); return null;
  });
  return (
    <Narrow>
      <Back /><p className="mt-6 text-stone/75">{t.work.renew}{l === 'ar' ? '، ' : ', '}{v[r.kind as 'guide']}</p><h1 className="mb-6 text-4xl"><bdi>{r.name}</bdi></h1>
      <Facts rows={[[v.licence, r.license_number], [v.category, r.license_category], [a.current, day(r.expires, l)], [t.work.newDate, day(r.new_date, l)], [a.submitted, day(r.created_at, l)], [a.decision, a.status[r.status]]]} />
      {r.status === 'submitted' && (me.roles.includes('compliance_officer') ? <section className="mt-10"><h2 className="mb-1 text-2xl">{a.decision}</h2><p className="mb-5">{a.warning}</p>
        <ActionForm action={decide} errors={t.errors}><Choices name="decision" label={a.decision} type="radio" options={[['approve', a.approve], ['reject', a.reject]]} /><Select name="source" label={a.source} initial="demo" options={[['demo', a.sources.demo]]} /><Area name="note" label={a.note} hint={a.noteHint} /><Area name="reason" label={a.reason} hint={a.reasonHint} /><Submit>{a.submit}</Submit></ActionForm></section> : <p className="mt-8">{a.readOnly}</p>)}
    </Narrow>
  );
}
