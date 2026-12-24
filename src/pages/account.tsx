import { useEffect } from 'react';
import { ActionForm, Area, Choices, failure, Field, read, Select, Submit, type State } from '../components/form';
import { Facts, Narrow } from '../components/ui';
import { changed, query, session, useQuery, type Me } from '../db';
import { day, today, type Locale } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { useDestinations } from './home';

export function Login() {
  const { t, locale, parts } = useApp();
  const a = t.auth;
  const accounts = useQuery<{ id: string; full_name: string; role: string }>('select * from demo_accounts()');
  const enter = (id: string) => { session.set(id); if (parts[0] === 'login') go(href(locale, 'account')); };
  const signup = async (_: State, form: FormData): Promise<State> => {
    const v = read(form), name = String(v.name);
    if (name.length < 2 || name.length > 80) return { error: 'check', fields: { name: 'name' }, values: v };
    try { enter((await query<{ id: string }>('select demo_signup($1, $2) as id', [name, locale], null))[0].id); return {}; } catch (e) { return failure(e, v, t.errors); }
  };
  return (
    <Narrow>
      <h1 className="text-4xl">{a.title}</h1>
      <p className="mt-2 mb-8">{a.text}</p>
      <h2 className="mb-2 text-2xl">{a.choose}</h2>
      <ul className="divide-y divide-sand border-y border-sand">
        {accounts?.map((x) => <li key={x.id}><button onClick={() => enter(x.id)} className="w-full px-2 py-3 text-start hover:bg-sand/50"><span className="block font-semibold text-forest"><bdi>{x.full_name}</bdi></span><span className="text-sm text-stone/75">{t.roles[x.role]}: {a.about[x.role]}</span></button></li>)}
      </ul>
      <h2 className="mt-10 mb-3 text-2xl">{a.own}</h2>
      <ActionForm action={signup} errors={t.errors}><Field name="name" label={a.name} /><Submit>{a.create}</Submit></ActionForm>
    </Narrow>
  );
}

export function Account({ me }: { me: Me }) {
  const { t, locale: l } = useApp();
  const a = t.account;
  const roles = me.roles.filter((r) => r !== 'tourist');
  const staff = roles.some((r) => r === 'admin' || r === 'compliance_officer');
  const app = useQuery("select status, decision_reason, created_at from provider_applications where user_id = $1 order by created_at desc limit 1", [me.id])?.[0];
  const p = useQuery(`select p.*, p.name_${l} name, d.name_${l} base, p.license_expires_on::text expires, is_live(p.id) live, o.registration_number cr from providers p join destinations d on d.slug = p.base_destination left join organizations o on o.provider_id = p.id where p.owner_id = $1`, [me.id])?.[0];
  const offers = useQuery<{ slug: string; title: string; status: string }>(p ? `select slug, title_${l} title, status::text from experiences where provider_id = $1 order by status, slug` : null, [p?.id]);
  const save = async (_: State, form: FormData): Promise<State> => {
    const v = read(form), name = String(v.name);
    if (name.length < 2 || name.length > 80) return { error: 'check', fields: { name: 'name' }, values: v };
    try {
      await query('update profiles set full_name = $1, locale = $2 where id = $3', [name, v.language, me.id]); changed();
      if (v.language !== l) go(href(v.language as Locale, 'account'));
      return { ok: true, values: v };
    } catch (e) { return failure(e, v, t.errors); }
  };
  const v = t.provider;
  return (
    <Narrow>
      <p className="text-stone/75">{t.roles[roles[0] ?? 'tourist']}</p>
      <h1 className="mb-8 text-4xl break-words"><bdi>{me.full_name}</bdi></h1>
      {staff && <section className="mb-12"><p className="mb-4">{a.adminText}</p><Link to="admin" className="btn">{a.openAdmin}</Link></section>}
      {!roles.length && app?.status === 'submitted' && <section className="mb-12 border-s-4 border-copper bg-sand/60 px-5 py-4"><h2 className="text-2xl">{a.pendingTitle}</h2><p>{a.pendingText} {day(app.created_at, l)}. {a.pendingNext}</p></section>}
      {!roles.length && app?.status !== 'submitted' && (
        <section className="mb-12">
          {app?.status === 'rejected' && <div className="mb-8 border-s-4 border-danger bg-danger/8 px-5 py-4"><h2 className="text-2xl">{a.rejectedTitle}</h2><p className="break-words">{a.reason}: <bdi>{app.decision_reason}</bdi></p><p>{a.again}</p></div>}
          <h2 className="text-2xl">{a.applyTitle}</h2><p className="mt-1 mb-4">{a.applyText}</p>
          <div className="flex flex-wrap gap-3"><Link to="apply" params={{ kind: 'guide' }} className="btn">{a.applyGuide}</Link><Link to="apply" params={{ kind: 'company' }} className="btn btn-line">{a.applyCompany}</Link></div>
        </section>
      )}
      {p && (
        <section className="mb-12">
          <h2 className="mb-3 text-2xl">{p.kind === 'guide' ? a.guideTitle : a.companyTitle}</h2>
          <div className={`mb-5 border-s-4 px-4 py-3 ${p.live ? 'border-mist bg-mist/15' : 'border-danger bg-danger/8'}`}>
            <p>{p.live ? a.live : p.license_status === 'suspended' ? a.suspended : a.expired}</p>
            {p.live ? <Link to={`${p.kind === 'guide' ? 'guides' : 'companies'}/${p.slug}`} className="link">{a.view}</Link> : p.license_status === 'suspended' && <p>{a.reason}: <bdi>{p.status_reason}</bdi></p>}
          </div>
          <Facts rows={[[v.licence, p.license_number], [v.category, p.license_category], [v.expires, day(p.expires, l)], [v.checked, day(p.last_verified_at, l)], [v.base, p.base], ...(p.cr ? [[a.cr, p.cr] as [string, string]] : [])]} />
          <h3 className="mt-7 mb-2 text-xl">{v.offers}</h3>
          {offers?.length ? <ul className="divide-y divide-sand border-y border-sand">{offers.map((o) => <li key={o.slug} className="flex justify-between gap-4 py-2.5">{p.live && o.status === 'published' ? <Link to={`experiences/${o.slug}`} className="link">{o.title}</Link> : <span>{o.title}</span>}<span className="text-stone/75">{t.expStatus[o.status]}</span></li>)}</ul> : <p>{v.noOffers}</p>}
          <p className="mt-4 text-stone/75">{a.next}</p>
        </section>
      )}
      <section>
        <h2 className="mb-4 text-2xl">{a.settings}</h2>
        <ActionForm action={save} errors={t.errors} saved={a.saved}><Field name="name" label={t.auth.name} initial={me.full_name} /><Select name="language" label={a.language} initial={me.locale} options={[['ar', 'العربية'], ['en', 'English']]} /><Submit>{a.save}</Submit></ActionForm>
        <div className="mt-10 border-t border-sand pt-4"><button className="link min-h-11" onClick={() => { session.set(null); go(href(l)); }}>{t.auth.logout}</button></div>
      </section>
    </Narrow>
  );
}

export function Apply({ me }: { me: Me }) {
  const { t, locale: l, params } = useApp();
  const a = t.apply, company = params.get('kind') === 'company';
  const places = useDestinations();
  const open = useQuery("select 1 from provider_applications where user_id = $1 and status = 'submitted'", [me.id]);
  const blocked = me.roles.some((r) => r !== 'tourist') || !!open?.length;
  useEffect(() => { if (blocked) go(href(l, 'account'), true); }, [blocked]);
  const send = async (_: State, form: FormData): Promise<State> => {
    const v = { languages: [], ...read(form) } as unknown as Record<string, string> & { languages: string[] };
    const lic = v.license_number.toUpperCase(), f: Record<string, string> = {};
    if (v.display_name.length < 2 || v.display_name.length > 80) f.display_name = 'name';
    if (!/^[0-9A-Z/-]{4,30}$/.test(lic)) f.license_number = 'licence';
    if (v.license_category.length < 2 || v.license_category.length > 80) f.license_category = 'required';
    if (!v.license_expires_on) f.license_expires_on = 'required'; else if (v.license_expires_on < today()) f.license_expires_on = 'license_expired';
    if (company && !/^\d{10}$/.test(v.registration_number)) f.registration_number = 'cr';
    if (!v.languages.length) f.languages = 'languages';
    if (v.bio.length > 600) f.bio = 'too_long';
    if (Object.keys(f).length) return { error: 'check', fields: f, values: v };
    try {
      await query(`insert into provider_applications (kind, display_name, license_number, license_category, license_expires_on, registration_number, languages, base_destination, bio) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [company ? 'company' : 'guide', v.display_name, lic, v.license_category, v.license_expires_on, company ? v.registration_number : null, v.languages, v.base_destination, v.bio]);
      changed(); go(href(l, 'account')); return {};
    } catch (e) { return failure(e, v, t.errors); }
  };
  if (!places || !open || blocked) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  return (
    <Narrow>
      <h1 className="text-4xl">{company ? a.companyTitle : a.guideTitle}</h1><p className="mt-2 mb-8">{a.intro}</p>
      <ActionForm action={send} errors={t.errors}>
        <Field name="display_name" label={company ? a.companyName : a.guideName} initial={company ? '' : me.full_name} />
        {company && <Field name="registration_number" label={a.cr} hint={a.crHint} inputMode="numeric" ltr />}
        <Field name="license_number" label={a.licence} hint={a.licenceHint} ltr />
        <Field name="license_category" label={a.category} hint={a.categoryHint} />
        <Field name="license_expires_on" label={a.expires} type="date" min={today()} />
        <Select name="base_destination" label={a.base} initial={places[0].slug} options={places.map((p) => [p.slug, p.name])} />
        <Choices name="languages" label={a.languages} type="checkbox" options={Object.entries(t.languages)} />
        <Area name="bio" label={a.bio} hint={a.bioHint} />
        <Submit>{a.submit}</Submit>
      </ActionForm>
    </Narrow>
  );
}
