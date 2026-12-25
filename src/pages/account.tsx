import { useEffect, useState } from 'react';
import { ActionForm, Area, Choices, failure, Field, read, Select, Submit, Tick, type State } from '../components/form';
import { Narrow } from '../components/ui';
import { changed, leave, run, session, shared, stopTrying, theHome, tryAs, useRead, type Me } from '../db';
import { day, today, type Locale } from '../i18n';
import { go, href, Link, useApp } from '../router';
import { asGuest, backAsGuest, forgetGuest, guestCode } from '../guest';
import { RecoveryCode } from './trips';
import { isProvider } from '../app';
import { useDestinations } from './home';

function useArrive() {
  const { locale, parts, params } = useApp();
  return () => { if (parts[0] !== 'login') return; const e = params.get('exp'); if (params.get('back') === 'day') return go(href(locale, 'day')); go(e && /^[\w-]+$/.test(e) ? href(locale, `experiences/${e}`, Object.fromEntries(['slot', 'party', 'units', 'add'].map((k) => [k, params.get(k) ?? undefined]))) : href(locale, 'account')); };
}
type Ready = { id: string; full_name: string; role: string };
export function Login() {
  const { t, params } = useApp(), a = t.auth;
  return (
    <Narrow>
      <h1 className="text-4xl">{a.title}</h1>
      <p className="mt-2 mb-6">{shared ? a.sharedText : a.text}</p>
      {(params.get('exp') || params.get('back')) && <p className="mb-8 note note-warm font-medium">{shared ? t.book.loginShared : t.book.loginWhy}</p>}
      {shared ? <SharedLogin /> : <DemoLogin />}
    </Narrow>
  );
}
/** The browser demo: anyone may be anyone, because nobody else sees it. */
function DemoLogin() {
  const { t, locale } = useApp(), a = t.auth, arrive = useArrive();
  const accounts = useRead<Ready>('demo_list', { p_lang: locale });
  const enter = (id: string) => { session.set(id); arrive(); };
  const signup = async (_: State, form: FormData): Promise<State> => {
    const v = read(form), name = String(v.name);
    if (name.length < 2 || name.length > 80) return { error: 'check', fields: { name: 'name' }, values: v };
    try { enter(await run<string>('demo_signup', { name, lang: locale })); return {}; } catch (e) { return failure(e, v, t.errors); }
  };
  return <>
    <h2 className="mb-2 text-2xl">{a.choose}</h2>
    <ul className="divide-y divide-stone/12">
      {accounts?.map((x) => <li key={x.id}><button onClick={() => enter(x.id)} className="w-full px-2 py-3 text-start rounded-2xl hover:bg-white"><span className="block font-semibold text-forest"><bdi>{x.full_name}</bdi></span><span className="text-sm text-stone/75">{t.roles[x.role]}: {a.about[x.role]}</span></button></li>)}
    </ul>
    <h2 className="mt-10 mb-3 text-2xl">{a.own}</h2>
    <ActionForm action={signup} errors={t.errors}><Field name="name" label={a.name} /><Submit>{a.create}</Submit></ActionForm>
  </>;
}
/** The shared site: going on as a guest is one tap, and any other role opens in a copy of the visitor's own. Only the staff's real roles keep a code, out of the way. */
function SharedLogin() {
  const { t, locale } = useApp(), a = t.auth, arrive = useArrive();
  const accounts = useRead<Ready>('demo_list', { p_lang: locale });
  const attempt = (check: (v: Record<string, string>) => Record<string, string>, act: (v: Record<string, string>) => Promise<void>) => async (_: State, form: FormData): Promise<State> => {
    const v = read(form) as Record<string, string>, fields = check(v), kept = { ...v, password: '', new_password: '' };
    if (Object.keys(fields).length) return { error: 'check', fields, values: kept };
    try { await act(v); arrive(); return {}; } catch (e) { return failure(e, kept, t.errors); }
  };
  const signIn = attempt((v) => ({ ...(!v.username && { username: 'required' }), ...(!v.password && { password: 'required' }) }), async (v) => (await theHome()).signIn!(v.username, v.password));
  const signUp = attempt((v) => ({ ...((v.name.length < 2 || v.name.length > 80) && { name: 'name' }), ...(!/^[a-z0-9][a-z0-9._-]{2,29}$/i.test(v.new_username) && { new_username: 'username' }), ...((v.new_password.length < 10 || v.new_password.length > 72) && { new_password: 'password' }) }),
    async (v) => (await theHome()).signUp!({ username: v.new_username, password: v.new_password, name: v.name, lang: locale }));
  const demo = attempt((v) => (v.code ? {} : { code: 'required' }) as Record<string, string>, async (v) => (await theHome()).enterDemo!(v.account, v.code));
  const [busy, setBusy] = useState(''), [wrong, setWrong] = useState('');
  const recover = attempt((v) => (v.recovery ? {} : { recovery: 'required' }) as Record<string, string>, (v) => backAsGuest(v.recovery));
  const guest = async () => { setBusy('guest'); setWrong(''); try { await asGuest(a.guestName, locale); arrive(); } catch (e) { setBusy(''); setWrong(failure(e, {}, t.errors).error ?? 'unexpected'); } };
  const others = ['guide', 'company_owner', 'admin', 'compliance_officer'].map((r) => accounts?.find((x) => x.role === r)).filter((x) => !!x);
  const act = 'link min-h-11 cursor-pointer content-center text-lg';
  return <>
    <section className="grid gap-3 rounded-3xl bg-deep px-6 py-6 text-ivory"><h2 className="text-2xl text-ivory!">{a.guestTitle}</h2><p>{a.guestText}</p><button className="btn btn-lime justify-self-start px-8! text-lg" disabled={!!busy} onClick={guest}>{busy === 'guest' ? a.wait : a.guestGo}</button>{wrong && <p role="alert" className="rounded-2xl bg-[#f8ded6] px-4 py-3 text-danger">{t.errors[wrong] ?? t.errors.unexpected}</p>}</section>
    {!!others.length && <section className="mt-9"><h2 className="text-2xl">{a.tryTitle}</h2><p className="mt-1 mb-4">{a.tryText}</p><ul className="grid gap-2 sm:grid-cols-2">{others.map((x) => <li key={x.id}><button disabled={!!busy} onClick={() => { setBusy(x.id); tryAs(x.id, href(locale, x.role === 'guide' || x.role === 'company_owner' ? 'work' : 'admin')); }} className="grid h-full min-h-24 w-full content-center rounded-3xl bg-white/80 px-5 py-4 text-start hover:bg-white"><span className="font-display text-xl text-forest">{busy === x.id ? a.wait : t.roles[x.role]}</span><span className="text-sm text-stone/80">{a.about[x.role]}</span></button></li>)}</ul></section>}
    <section className="mt-9 grid gap-1 border-t border-stone/12 pt-5">
      <details><summary className={act}>{t.trip2.back}</summary><p className="my-3">{t.trip2.backText}</p><ActionForm className="mb-4 grid gap-5" action={recover} errors={t.errors}><Field name="recovery" label={t.trip2.codeTitle} ltr autoComplete="off" /><Submit>{t.trip2.backGo}</Submit></ActionForm></details>
      <details><summary className={act}>{a.have}</summary><ActionForm className="my-4 grid gap-5" action={signIn} errors={t.errors}><Field name="username" label={a.username} ltr autoComplete="username" /><Field name="password" label={a.password} type="password" ltr autoComplete="current-password" /><Submit>{a.signIn}</Submit></ActionForm></details>
      <details><summary className={act}>{a.newTitle}</summary><p className="my-3">{a.newText}</p><ActionForm className="mb-4 grid gap-5" action={signUp} errors={t.errors}><Field name="name" label={a.shown} autoComplete="nickname" /><Field name="new_username" label={a.username} hint={a.usernameHint} ltr autoComplete="username" /><Field name="new_password" label={a.password} hint={a.passwordHint} type="password" ltr autoComplete="new-password" /><Submit quiet>{a.create}</Submit></ActionForm></details>
      {accounts && !!accounts.length && <details><summary className={act}>{a.demoTitle}</summary><p className="my-3">{a.demoText}</p><ActionForm className="mb-4 grid gap-5" action={demo} errors={t.errors}><Select name="account" label={a.demoAccount} initial={accounts.find((x) => x.role !== 'tourist')?.id ?? accounts[0].id} options={accounts.filter((x) => x.role !== 'tourist').map((x) => [x.id, `${x.full_name} | ${t.roles[x.role]}`])} /><Field name="code" label={a.code} type="password" ltr autoComplete="off" /><Submit quiet>{a.enter}</Submit></ActionForm></details>}
    </section>
  </>;
}

/** Shown on every page while the visitor is inside a copy of their own. */
export function TryBar({ me }: { me: Me | null | undefined }) {
  const { t, locale: l } = useApp(), a = t.auth, role = me?.roles.find((r) => r !== 'tourist') ?? 'tourist';
  return <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-0 bg-gold px-4 py-1 text-center text-ivory" role="note"><span>{me ? `${a.tryNow}: ${t.roles[role]}` : me === undefined ? a.tryFirst : a.tryNow}</span>{me !== undefined && <Link to="login" className="inline-grid min-h-11 content-center underline underline-offset-4">{a.trySwitch}</Link>}<button className="min-h-11 underline underline-offset-4" onClick={() => stopTrying(href(l))}>{a.tryStop}</button></div>;
}

export function Account({ me }: { me: Me }) {
  const { t, locale: l } = useApp();
  const a = t.account;
  const roles = me.roles.filter((r) => r !== 'tourist');
  const staff = roles.some((r) => r === 'admin' || r === 'compliance_officer');
  const app = useRead('my_application')?.[0];
  const join = async (_: State, form: FormData): Promise<State> => {
    const f = read(form);
    try { await run('join_company', { invite: f.code }); changed(); go(href(l, 'work')); return {}; } catch (e) { return failure(e, f, t.errors); }
  };
  const save = async (_: State, form: FormData): Promise<State> => {
    const v = read(form), name = String(v.name);
    if (name.length < 2 || name.length > 80) return { error: 'check', fields: { name: 'name' }, values: v };
    try {
      await run('save_profile', { p_name: name, p_lang: v.language }); changed();
      if (v.language !== l) go(href(v.language as Locale, 'account'));
      return { ok: true, values: v };
    } catch (e) { return failure(e, v, t.errors); }
  };
  return (
    <Narrow>
      <p className="text-stone/75">{t.roles[roles[0] ?? 'tourist']}</p>
      <h1 className="mb-8 text-4xl break-words"><bdi>{me.full_name}</bdi></h1>
      {staff && <section className="mb-12"><p className="mb-4">{a.adminText}</p><Link to="admin" className="btn">{a.openAdmin}</Link></section>}
      {!roles.length && app?.status === 'submitted' && <section className="mb-12 note note-warm"><h2 className="text-2xl">{a.pendingTitle}</h2><p>{a.pendingText} {day(app.created_at, l)}. {a.pendingNext}</p></section>}
      {isProvider(me) && <section className="mb-12"><Link to="work" className="btn">{t.work.openWork}</Link></section>}
      {!roles.length && app?.status !== 'submitted' && (
        <section className="mb-12">
          <h2 className="text-2xl">{t.work.joinTitle}</h2><p className="mt-1 mb-4">{t.work.joinText}</p>
          <ActionForm action={join} errors={t.errors}><Field name="code" label={t.work.code} ltr /><Submit quiet>{t.work.joinGo}</Submit></ActionForm>
        </section>
      )}
      <section>
        <h2 className="mb-4 text-2xl">{a.settings}</h2>
        <ActionForm action={save} errors={t.errors} saved={a.saved}><Field name="name" label={t.auth.name} initial={me.full_name} /><Select name="language" label={a.language} initial={me.locale} options={[['ar', 'العربية'], ['en', 'English']]} /><Submit>{a.save}</Submit></ActionForm>
        <RecoveryCode />
        <div className="mt-10 border-t border-stone/12 pt-4">{guestCode() && <p className="text-sm">{t.trip2.leaveWarn}</p>}<button className="link min-h-11" onClick={async () => { await leave(); forgetGuest(); go(href(l)); }}>{t.auth.logout}</button></div>
        {shared && <Close />}
      </section>
      {!roles.length && app?.status !== 'submitted' && (
        <section className="mt-12 border-t border-stone/12 pt-8">
          {app?.status === 'rejected' && <div className="mb-8 note note-bad"><h2 className="text-2xl">{a.rejectedTitle}</h2><p className="break-words">{a.reason}: <bdi>{app.decision_reason}</bdi></p><p>{a.again}</p></div>}
          <h2 className="text-2xl">{a.applyTitle}</h2><p className="mt-1 mb-4">{a.applyText}</p>
          <div className="flex flex-wrap gap-3"><Link to="apply" params={{ kind: 'guide' }} className="btn">{a.applyGuide}</Link><Link to="apply" params={{ kind: 'company' }} className="btn btn-line">{a.applyCompany}</Link></div>
        </section>
      )}
    </Narrow>
  );
}

function Close() {
  const { t, locale: l } = useApp(), a = t.account;
  const [sure, setSure] = useState(false);
  const close = async (s: State): Promise<State> => { try { await (await theHome()).close!(); await leave(); forgetGuest(); go(href(l)); return {}; } catch (e) { return failure(e, s.values, t.errors); } };
  if (!sure) return <button className="link min-h-11 text-danger" onClick={() => setSure(true)}>{a.close}</button>;
  return <div className="mt-4 note note-bad"><p className="mb-4">{a.closeText}</p><ActionForm action={close} errors={t.errors}><Submit quiet>{a.closeSure}</Submit></ActionForm></div>;
}

export function Apply({ me }: { me: Me }) {
  const { t, locale: l, params } = useApp();
  const a = t.apply, company = params.get('kind') === 'company';
  const places = useDestinations();
  const open = useRead('my_application')?.filter((x) => x.status === 'submitted');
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
    if (v.own !== 'yes') f.own = 'own_service';
    if (v.bio.length > 600) f.bio = 'too_long';
    if (Object.keys(f).length) return { error: 'check', fields: f, values: v };
    try {
      await run('send_application', { p_kind: company ? 'company' : 'guide', p_name: v.display_name, p_license: lic, p_category: v.license_category, p_expires: v.license_expires_on, p_registration: company ? v.registration_number : null, p_languages: v.languages, p_base: v.base_destination, p_bio: v.bio, p_own: v.own === 'yes' });
      changed(); go(href(l, 'account')); return {};
    } catch (e) { return failure(e, v, t.errors); }
  };
  if (!places || !open || blocked) return <Narrow><p role="status">{t.loading}</p></Narrow>;
  return (
    <Narrow>
      <h1 className="text-4xl">{company ? a.companyTitle : a.guideTitle}</h1><p className="mt-2 mb-8">{t.mid.partner} {a.intro}</p>
      <ActionForm action={send} errors={t.errors}>
        <Field name="display_name" label={company ? a.companyName : a.guideName} initial={company ? '' : me.full_name} />
        {company && <Field name="registration_number" label={a.cr} hint={a.crHint} inputMode="numeric" ltr />}
        <Field name="license_number" label={a.licence} hint={a.licenceHint} ltr />
        <Field name="license_category" label={a.category} hint={a.categoryHint} />
        <Field name="license_expires_on" label={a.expires} type="date" min={today()} />
        <Select name="base_destination" label={a.base} initial={places[0].slug} options={places.map((p) => [p.slug, p.name])} />
        <Choices name="languages" label={a.languages} type="checkbox" options={Object.entries(t.languages)} />
        <Area name="bio" label={a.bio} hint={a.bioHint} />
        <Tick name="own" label={t.mid.own} />
        <Submit>{a.submit}</Submit>
      </ActionForm>
    </Narrow>
  );
}
