import { useState, type ReactNode } from 'react';
import { NotFound } from '../app';
import { ActionForm, Area, Choices, failure, Field, read, Select, Submit, Tick, type State } from '../components/form';
import { OfficeQuestions, Reviews, smallFace } from '../components/trust';
import { Facts } from '../components/ui';
import { changed, run, useRead } from '../db';
import { day, num, time, today, weekday } from '../i18n';
import { Link, useApp } from '../router';
import { Growth } from './growth';
import { Editor } from './editor';
import { OfficeBooking } from './trip';
import { OfficeBookings } from './trips';

export type Office = Record<string, any> & { id: string; slug: string; kind: 'guide' | 'company'; name: string; live: boolean; editor: boolean; owner: boolean; languages: string[] };
export const ul = 'divide-y divide-stone/12';
/** A form action that calls the database and reports the rule that refused it. */
export function useAct() {
  const { t } = useApp();
  return (run: (v: Record<string, any>) => Promise<unknown>, ok = false) => async (_: State, form: FormData): Promise<State> => {
    const v = read(form);
    try { const r = await run(v); if (r && typeof r === 'object' && 'fields' in r) return { error: 'check', values: v, fields: r.fields as Record<string, string> }; changed(); return ok ? { ok } : {}; } catch (e) { return failure(e, v, t.errors); }
  };
}
export const Block = ({ title, children }: { title: string; children: ReactNode }) => <section><h2 className="mb-4 text-2xl">{title}</h2>{children}</section>;
export const Button = ({ run, children }: { run: () => Promise<unknown>; children: ReactNode }) => { const { t } = useApp(), act = useAct(); return <ActionForm action={act(run)} errors={t.errors} className="grid gap-2"><Submit quiet>{children}</Submit></ActionForm>; };

export function Work() {
  const { t, locale: l, parts } = useApp();
  const w = t.work, tab = parts[1] ?? 'overview';
  const rows = useRead<Office>('my_office', { p_lang: l });
  if (!rows) return <div className="mx-auto max-w-6xl px-5 py-10" role="status">{t.loading}</div>;
  const p = rows[0];
  if (!p) return <NotFound />;
  const tabs = ['overview', 'growth', 'bookings', 'calendar', 'experiences', 'profile', ...(p.kind === 'company' ? ['team'] : [])];
  if (!tabs.includes(tab)) return <NotFound />;
  return (
    <div className="mx-auto max-w-6xl px-3 py-6 sm:py-10">
      <p className="px-2">{w[p.kind]}</p>
      <h1 className="px-2 text-5xl sm:text-6xl"><bdi>{p.name}</bdi></h1>
      <nav aria-label={w.tabsLabel} className="tabs mt-5 mb-4">
        {tabs.map((x) => <Link key={x} to={x === 'overview' ? 'work' : `work/${x}`} aria-current={x === tab ? 'page' : undefined}>{w.tabs[x]}</Link>)}
      </nav>
      {!p.editor && <p className="mb-8 note note-warm">{w.viewOnly}</p>}
      {tab === 'overview' ? <Overview p={p} /> : <div className="panel p-5 sm:p-9">
      {tab === 'bookings' && (parts[2] ? <OfficeBooking p={p} id={parts[2]} /> : <div className="grid gap-12"><OfficeBookings p={p} />{p.editor && <OfficeQuestions provider={p.id} />}<Reviews provider={p.id} office={p.editor} /></div>)}
      {tab === 'growth' && <Growth p={p} />}
      {tab === 'calendar' && <Calendar p={p} />}
      {tab === 'experiences' && (parts[2] ? <Editor key={parts[2]} p={p} id={parts[2]} /> : <Experiences p={p} />)}
      {tab === 'profile' && <Profile p={p} />}
      {tab === 'team' && <Team p={p} />}</div>}
    </div>
  );
}

type Slot = { id: number; starts_at: Date; d: string; capacity: number; free: number; title: string; lead: string | null; provider: string; provider_id: string };
const SlotLine = ({ s, p, date }: { s: Slot; p: Office; date?: boolean }) => {
  const { t, locale: l } = useApp();
  return <li className="py-2.5"><span className="block font-medium">{s.title}</span><span className="text-sm text-stone/75">{date && <>{weekday(s.starts_at, l)} </>}<bdi>{time(s.starts_at, l)}</bdi> <span className="ms-3">{t.book.booked}: {num(s.capacity - s.free)} {t.book.of} {num(s.capacity)}</span>{s.provider_id !== p.id ? <span className="ms-3"><bdi>{s.provider}</bdi></span> : s.lead && <span className="ms-3">{t.work.leads} <bdi>{s.lead}</bdi></span>}</span></li>;
};

function Overview({ p }: { p: Office }) {
  const { t, locale: l } = useApp();
  const w = t.work, a = t.account, v = t.provider, act = useAct();
  const next = useRead<Slot>('office_next', { p_lang: l, p_provider: p.id });
  const remind = useRead<{ max: number }>('reminder_days')?.[0]?.max ?? 0;
  const renewal = useRead('last_renewal', { p_provider: p.id });
  const links = useRead(p.kind === 'guide' ? 'guide_companies' : null, { p_lang: l, p_guide: p.id });
  const r = renewal?.[0];
  return (
    <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-3">
      {!p.live && <div className="note note-bad lg:col-span-3"><p>{p.license_status === 'suspended' ? a.suspended : a.expired}</p>{p.license_status === 'suspended' && <p>{a.reason}: <bdi>{p.status_reason}</bdi></p>}</div>}
      <section className="panel-dark self-stretch p-6 sm:p-8 lg:col-span-2" aria-labelledby="next">
        <h2 id="next" className="text-lg">{w.upcoming}</h2>
        {next && (next.length ? <>
          <p className="mt-2 font-display text-3xl font-light sm:text-4xl">{next[0].title}</p>
          <p className="mt-1 text-lg text-lime">{weekday(next[0].starts_at, l)} <bdi>{time(next[0].starts_at, l)}</bdi></p>
          <ul className="mt-7 grid gap-4">{next.map((s) => { const taken = s.capacity - s.free; return (
            <li key={s.id} className="grid gap-1.5"><span className="flex flex-wrap justify-between gap-x-4"><span>{weekday(s.starts_at, l)} <bdi>{time(s.starts_at, l)}</bdi> <span className="ms-2 text-ivory/80">{s.title}{s.provider_id !== p.id ? <>{l === 'ar' ? '، ' : ', '}<bdi>{s.provider}</bdi></> : s.lead && <>{l === 'ar' ? '، ' : ', '}{w.leads} <bdi>{s.lead}</bdi></>}</span></span><span>{t.book.booked}: {num(taken)} {t.book.of} {num(s.capacity)}</span></span>
              <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-ivory/15"><span className="block h-full rounded-full bg-lime" style={{ width: `${(100 * taken) / s.capacity}%` }} /></span></li>); })}</ul>
        </> : <p className="mt-2">{w.noUpcoming}</p>)}
      </section>
      <section className="panel-sky flex flex-col justify-between gap-10 self-stretch p-6 sm:p-8">
        <div><h2 className="text-lg">{w.daysLeft}</h2><p className="mt-2 font-display text-7xl font-light">{num(Math.max(0, p.days_left))}</p><p className="mt-2">{v.expires}: {day(p.expires, l)}</p>{p.live && p.days_left <= remind && <p className="mt-4 font-semibold">{w.remind}</p>}</div>
        {p.live && <div><p className="mb-3">{a.live}</p><Link to={`${p.kind === 'guide' ? 'guides' : 'companies'}/${p.slug}`} className="btn">{a.view}</Link></div>}
      </section>
      <div className="panel p-6 sm:p-7"><Facts rows={[[v.licence, p.license_number], [v.category, p.license_category], [v.checked, day(p.last_verified_at, l)], [v.base, p.base], ...(p.cr ? [[a.cr, p.cr] as [string, string]] : [])]} /></div>
        {p.owner && renewal ? (
          <div className="panel p-6 sm:p-7"><Block title={w.renew}>
            {r?.status === 'submitted' ? <p className="note note-warm">{w.renewOpen}: {day(r.new_date, l)}.</p> : <>
              {r?.status === 'rejected' && <p className="mb-4 note note-bad">{w.renewRejected}. {a.reason}: <bdi>{r.decision_reason}</bdi></p>}
              <p className="mb-4">{w.renewText}</p>
              <ActionForm action={act((f) => run('request_renewal', { provider: p.id, new_date: f.new_date || null }))} errors={t.errors}><Field name="new_date" label={w.newDate} type="date" min={today()} /><Submit quiet>{w.renewSend}</Submit></ActionForm>
            </>}
          </Block></div>
        ) : null}
        {!!links?.length && <div className="panel p-6 sm:p-7"><Block title={w.companyInvites}>{links.map((c) => {
          const answer = (yes: boolean) => () => run('answer_company', { company: c.company_id, guide: p.id, accept: yes });
          return <div key={c.company_id} className="border-t border-stone/12 py-4"><p className="text-lg font-semibold"><bdi>{c.name}</bdi></p>{c.status === 'invited' ? <><p className="mb-3">{w.companyInviteText}</p><div className="flex flex-wrap gap-3"><Button run={answer(true)}>{w.accept}</Button><Button run={answer(false)}>{w.decline}</Button></div></> : <><p className="mb-3">{w.linkedTo}</p><Button run={() => run('end_link', { company: c.company_id, guide: p.id })}>{w.endLink}</Button></>}</div>;
        })}</Block></div>}
    </div>
  );
}

function OfficeExtras({ p }: { p: Office }) {
  const { t } = useApp(), x = t.extras, act = useAct();
  const rows = useRead<{ kind: string; price_halalas: number; is_on: boolean }>('office_extras', { p_provider: p.id });
  if (!rows) return null;
  return <Block title={x.office}><p className="mb-5">{x.officeText}</p><div className="grid gap-8">{(['photographer', 'gift'] as const).map((k) => { const r = rows.find((e) => e.kind === k), f = `price_${k}`; return (
    <ActionForm key={k} action={act(async (v) => { const n = /^\d{2,5}$/.test(v[f]) ? Number(v[f]) : 0; if (n < 10 || n > 10000) return { fields: { [f]: 'extra_price' } }; await run('save_extra', { provider: p.id, kind: k, price_halalas: n * 100, is_on: v.on === 'yes' }); return null; }, true)} errors={t.errors} saved={x.saved}>
      <Field name={f} label={`${x[k].name}: ${x.price}`} inputMode="numeric" ltr initial={r ? String(r.price_halalas / 100) : ''} /><label className="flex items-center gap-3"><input type="checkbox" name="on" value="yes" defaultChecked={!!r?.is_on} key={String(r?.is_on)} className="size-5 accent-forest" />{x.offer}</label><Submit quiet>{x.save}</Submit></ActionForm>); })}</div></Block>;
}

const pad = (n: number) => String(n).padStart(2, '0');
function Calendar({ p }: { p: Office }) {
  const { t, locale: l } = useApp();
  const w = t.work, act = useAct(), now = today();
  const [month, setMonth] = useState(now.slice(0, 7));
  const [picked, setPicked] = useState(now);
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const move = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); setMonth(d); setPicked(d === now.slice(0, 7) ? now : `${d}-01`); };
  const slots = useRead<Slot>('office_month', { p_lang: l, p_provider: p.id, p_month: month });
  const off = useRead<{ id: string; a: string; b: string; reason: string }>('days_off', { p_provider: p.id });
  const rules = useRead<{ id: string; weekday: number; at: string; capacity: number; title: string }>('weekly_rules', { p_lang: l, p_provider: p.id });
  const mine = useRead<{ id: string; title: string; status: string }>('office_offers', { p_lang: l, p_provider: p.id })?.filter((x) => x.status !== 'archived');
  const names = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.UTC(2026, 0, 4 + i, 12)); return [new Intl.DateTimeFormat(l, { weekday: 'long', timeZone: 'UTC' }).format(d), new Intl.DateTimeFormat(l, { weekday: l === 'ar' ? 'narrow' : 'short', timeZone: 'UTC' }).format(d)]; });
  const isOff = (d: string) => off?.some((x) => x.a <= d && d <= x.b);
  const today_ = slots?.filter((s) => s.d === picked) ?? [];
  const arrow = 'grid size-11 place-items-center rounded-full border border-stone/40 bg-white disabled:opacity-40';
  const Chevron = ({ back }: { back?: boolean }) => <svg viewBox="0 0 24 24" className={`size-5 ${back ? 'rtl:rotate-180' : 'rotate-180 rtl:rotate-0'}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m15 5-7 7 7 7" /></svg>;
  return (
    <div className="grid gap-12 md:grid-cols-2 md:gap-16">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <button className={arrow} aria-label={w.prev} disabled={month <= now.slice(0, 7)} onClick={() => move(-1)}><Chevron back /></button>
          <h2 className="text-2xl" aria-live="polite">{new Intl.DateTimeFormat(l === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 2)))}</h2>
          <button className={arrow} aria-label={w.following} onClick={() => move(1)}><Chevron /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {names.map(([full, short]) => <abbr key={full} title={full} className="py-1 text-sm text-stone/75 no-underline">{short}</abbr>)}
          {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const d = `${month}-${pad(i + 1)}`, n = slots?.filter((s) => s.d === d).length ?? 0, o = isOff(d);
            return (
              <button key={d} disabled={d < now} aria-pressed={d === picked} onClick={() => setPicked(d)}
                className={`grid min-h-14 content-center rounded-2xl border leading-tight disabled:opacity-35 aria-pressed:border-forest aria-pressed:bg-forest aria-pressed:text-ivory ${o ? 'border-copper bg-sand' : n ? 'border-mist bg-mist/20' : 'border-sand'}`}>
                <span className="font-medium">{i + 1}</span><span className="sr-only"> {weekday(d, l)}{n && !o ? ` ${w.slotsCount}: ` : ' '}</span><span className="text-xs">{o ? w.dayOff : n || '\u00a0'}</span>
              </button>
            );
          })}
        </div>
        <h3 className="mt-6 mb-2 text-xl">{weekday(picked, l)}</h3>
        {today_.length ? <ul className={ul}>{today_.map((s) => <SlotLine key={s.id} s={s} p={p} />)}</ul> : <p>{isOff(picked) ? w.dayOff : w.dayNone}</p>}
        <p className="mt-5 text-sm text-stone/75">{w.horizon}</p>
      </div>
      <div className="grid content-start gap-12">
        <Block title={w.rules}>
          {rules && (rules.length ? <ul className={ul}>{rules.map((r) => <li key={r.id} className="flex items-center justify-between gap-4 py-2.5"><span><span className="block font-medium">{r.title}</span><span className="text-sm text-stone/75">{names[r.weekday][0]} <bdi>{r.at}</bdi> <span className="ms-3">{w.capacity}: {num(r.capacity)}</span></span></span>{p.editor && <button className="link min-h-11 shrink-0" aria-label={`${w.removeRule}: ${r.title}, ${names[r.weekday][0]} ${r.at}`} onClick={() => run('remove_rule', { rule: r.id }).then(changed)}>{w.remove}</button>}</li>)}</ul> : <p>{w.noRules}</p>)}
          {p.editor && mine && (mine.length ? <details className="mt-5"><summary className="link min-h-11 cursor-pointer content-center">{w.addRule}</summary>
            <ActionForm className="mt-3 grid gap-5" action={act((f) => run('add_rules', { exp: f.experience, weekdays: (f.weekdays ?? []).map(Number), at: f.start || '08:00', places: /^\d{1,2}$/.test(f.capacity) ? Number(f.capacity) : null }), true)} errors={t.errors} saved={w.ruleAdded}>
              <Select name="experience" label={w.experience} initial={mine[0].id} options={mine.map((e) => [e.id, e.title])} />
              <Choices name="weekdays" label={w.weekdays} type="checkbox" options={names.map(([full], i) => [String(i), full])} />
              <div className="grid grid-cols-2 gap-3"><Field name="start" label={w.start} type="time" initial="08:00" /><Field name="capacity" label={w.capacity} type="number" min="1" inputMode="numeric" initial="4" /></div>
              <Submit>{w.addRuleGo}</Submit>
            </ActionForm></details> : <p className="mt-4">{w.needExperience}</p>)}
        </Block>
        <Block title={w.off}>
          {off && (off.length ? <ul className={ul}>{off.map((o) => <li key={o.id} className="flex items-center justify-between gap-4 py-2.5"><span><span className="block font-medium">{o.a === o.b ? day(o.a, l) : `${w.offFrom} ${day(o.a, l)} ${w.offTo} ${day(o.b, l)}`}</span>{o.reason && <bdi className="text-sm text-stone/75">{o.reason}</bdi>}</span>{p.editor && <button className="link min-h-11 shrink-0" aria-label={`${w.remove}: ${day(o.a, l)}`} onClick={() => run('remove_day_off', { day_off: o.id }).then(changed)}>{w.remove}</button>}</li>)}</ul> : <p>{w.noOff}</p>)}
          {p.editor && <ActionForm className="mt-5 grid gap-5" action={act((f) => run('add_day_off', { provider: p.id, first: f.from || null, last: f.to || f.from || null, why: f.why }), true)} errors={t.errors} saved={w.offAdded}>
            <div className="grid grid-cols-2 gap-3"><Field name="from" label={w.offFrom} type="date" min={now} /><Field name="to" label={w.offTo} type="date" min={now} /></div>
            <Field name="why" label={w.offWhy} hint={w.offWhyHint} /><Submit quiet>{w.offGo}</Submit>
          </ActionForm>}
        </Block>
      </div>
    </div>
  );
}

function Experiences({ p }: { p: Office }) {
  const { t, locale: l } = useApp();
  const w = t.work;
  const rows = useRead('office_offers', { p_lang: l, p_provider: p.id });
  return (
    <div className="max-w-3xl">
      {p.editor && <Link to="work/experiences/new" className="btn mb-7">{w.create}</Link>}
      {rows && (rows.length ? <ul className={ul}>{rows.map((e) => (
        <li key={e.id}><Link to={`work/experiences/${e.id}`} className="grid min-h-16 grid-cols-[1fr_auto] items-center gap-4 px-2 py-3 rounded-2xl hover:bg-white">
          <span><span className="block font-semibold">{e.title}</span>{e.open && e.status !== 'in_review' && !(e.status === 'draft' && e.open === 'draft') && <span className={`text-sm ${e.open === 'rejected' ? 'text-danger' : 'text-stone/75'}`}>{w.versionState[e.open]}</span>}</span>
          <span className={e.status === 'published' ? 'text-forest' : 'text-stone/75'}>{t.expStatus[e.status]}</span></Link></li>))}</ul> : <p>{w.noExperiences}</p>)}
    </div>
  );
}

function Profile({ p }: { p: Office }) {
  const { t, locale: l } = useApp();
  const w = t.work, act = useAct();
  if (!p.editor) return <p>{p[`bio_${l}`]}</p>;
  return (
    <div className="grid max-w-xl gap-12">
      <Person p={p} />
      <div><p className="mb-6">{w.profileText}</p>
        <ActionForm action={act(async (f) => {
          const fields: Record<string, string> = {};
          for (const k of ['bio_ar', 'bio_en']) if (f[k].length > 600) fields[k] = 'too_long';
          if (Object.keys(fields).length) return { fields };
          return run('save_office', { p_provider: p.id, p_bio_ar: f.bio_ar, p_bio_en: f.bio_en, p_specialties: f.specialties ?? [] }).then(() => null);
        }, true)} errors={t.errors} saved={w.profileSaved}>
          <Area name="bio_ar" label={w.bioAr} hint={t.apply.bioHint} initial={p.bio_ar} /><Area name="bio_en" label={w.bioEn} hint={t.apply.bioHint} initial={p.bio_en} />
          <Choices name="specialties" label={t.provider.specialties} type="checkbox" options={Object.entries(t.categories)} initial={p.specialties} /><Submit>{w.profileSave}</Submit>
        </ActionForm>
      </div>
      <ActionForm action={act(async (f) => (/^\d{1,3}$/.test(f.buffer) && Number(f.buffer) <= 240 ? run('set_buffer', { provider: p.id, minutes: Number(f.buffer) }).then(() => null) : { fields: { buffer: 'number' } }), true)} errors={t.errors} saved={w.bufferSaved}>
        <Field name="buffer" label={w.buffer} hint={w.bufferHint} type="number" min="0" inputMode="numeric" initial={String(p.buffer_min)} /><Submit quiet>{w.bufferSave}</Submit>
      </ActionForm>
      <OfficeExtras p={p} />
    </div>
  );
}

/** What makes a guide a person to the visitor. All of it optional, the picture above all. */
function Person({ p }: { p: Office }) {
  const { t, locale: l } = useApp(), w = t.person, act = useAct(), [face, setFace] = useState<string>(), [wrong, setWrong] = useState(false);
  const x = useRead<{ face: string | null }>('provider_page', { p_lang: l, p_slug: p.slug, p_kind: p.kind })?.[0], ar = useRead('provider_page', { p_lang: 'ar', p_slug: p.slug, p_kind: p.kind })?.[0], en = useRead('provider_page', { p_lang: 'en', p_slug: p.slug, p_kind: p.kind })?.[0];
  if (!x || !ar || !en) return null;
  const send = (picture: string | null, f: Record<string, any>) => run('save_person', { provider: p.id, quote_ar: f.quote_ar, quote_en: f.quote_en, known_ar: f.known_ar, known_en: f.known_en, since_year: f.since ? Number(f.since) : null, face: picture, agree: f.agree === 'yes' });
  const now = { quote_ar: ar.quote, quote_en: en.quote, known_ar: ar.known, known_en: en.known, since: ar.since_year };
  return <section><h2 className="text-2xl">{w.title}</h2><p className="mt-1 mb-5">{w.text}</p>
    <ActionForm action={act(async (f) => {
      const bad: Record<string, string> = {}; for (const [k, n] of [['quote_ar', 160], ['quote_en', 160], ['known_ar', 120], ['known_en', 120]] as const) if (f[k].length > n) bad[k] = 'too_long'; if (f.since && !(/^\d{4}$/.test(f.since) && Number(f.since) >= 1960 && Number(f.since) <= Number(today().slice(0, 4)))) bad.since = 'since_year'; if (face && f.agree !== 'yes') bad.agree = 'face_agree';
      if (Object.keys(bad).length) return { fields: bad }; await send(face ?? null, f); setFace(undefined); return null;
    }, true)} errors={t.errors} saved={w.saved}>
      <div className="grid gap-2"><label htmlFor="face" className="font-medium">{w.face}</label><div className="flex items-center gap-4">{(face ?? x.face) && <img src={face ?? x.face!} alt="" className="size-24 rounded-xl object-cover" />}<input id="face" type="file" accept="image/*" className="min-w-0 flex-1" onChange={(e) => { const file = e.target.files?.[0]; setWrong(false); if (file) smallFace(file).then(setFace, () => setWrong(true)); }} /></div><p className="text-sm">{w.faceHint}</p>{wrong && <p role="alert" className="text-danger">{t.errors.face_file}</p>}</div>
      {face && <Tick name="agree" label={w.agree} />}
      <Field name="quote_ar" label={w.quoteAr} hint={w.quoteHint} initial={now.quote_ar} /><Field name="quote_en" label={w.quoteEn} hint={w.quoteHint} initial={now.quote_en} /><Field name="known_ar" label={w.knownAr} hint={w.knownHint} initial={now.known_ar} /><Field name="known_en" label={w.knownEn} hint={w.knownHint} initial={now.known_en} /><Field name="since" label={w.since} inputMode="numeric" ltr initial={now.since ? String(now.since) : ''} /><Submit>{w.save}</Submit></ActionForm>
    {x.face && !face && <div className="mt-3"><Button run={() => send('', { ...now, agree: 'no' })}>{w.remove}</Button></div>}</section>;
}

function Team({ p }: { p: Office }) {
  const { t, locale: l } = useApp();
  const w = t.work, act = useAct();
  const members = useRead<{ user_id: string; full_name: string; role: string; can_edit: boolean }>('team', { provider: p.id });
  const codes = useRead(p.owner ? 'open_invites' : null, { p_provider: p.id });
  const guides = useRead('company_guide_list', { p_lang: l, p_company: p.id });
  const free = useRead<{ id: string; name: string }>('free_guides', { p_lang: l, p_company: p.id });
  return (
    <div className="grid gap-12 md:grid-cols-2 md:gap-16">
      <div className="grid content-start gap-12">
        <Block title={w.members}><ul className={ul}>{members?.map((m) => <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-x-4 py-2.5"><span><bdi className="block font-medium">{m.full_name}</bdi><span className="text-sm text-stone/75">{t.roles[m.role]}{m.role === 'company_staff' && <span className="ms-3">{m.can_edit ? w.canEdit : w.canView}</span>}</span></span>{p.owner && m.role === 'company_staff' && <Button run={() => run('remove_member', { provider: p.id, member: m.user_id })}>{w.removeMember}</Button>}</li>)}</ul></Block>
        {p.owner && <Block title={w.invite}><p className="mb-4">{w.inviteText}</p>
          {!!codes?.length && <ul className={`${ul} mb-5`}>{codes.map((c) => <li key={c.code} className="flex items-baseline justify-between gap-4 py-2.5"><span><span className="text-sm text-stone/75">{w.code}</span> <bdi className="block text-xl font-semibold tracking-wide select-all">{c.code}</bdi></span><span className="text-sm text-stone/75">{c.can_edit ? w.canEdit : w.canView}</span></li>)}</ul>}
          <ActionForm action={act((f) => run('create_invite', { provider: p.id, editor: f.access === 'edit' }))} errors={t.errors}><Select name="access" label={w.inviteEdit} initial="view" options={[['view', w.canView], ['edit', w.canEdit]]} /><Submit quiet>{w.inviteGo}</Submit></ActionForm>
        </Block>}
      </div>
      <div className="grid content-start gap-12">
        <Block title={w.guides}>{guides && (guides.length ? <ul className={ul}>{guides.map((g) => <li key={g.guide_id} className="flex flex-wrap items-center justify-between gap-x-4 py-2.5"><span><bdi className="block font-medium">{g.name ?? '—'}</bdi><span className="text-sm text-stone/75">{w.guideStates[g.status]}</span></span>{p.editor && <Button run={() => run('end_link', { company: p.id, guide: g.guide_id })}>{w.endLink}</Button>}</li>)}</ul> : <p>{w.noGuides}</p>)}</Block>
        {p.editor && free && <Block title={w.inviteGuide}>{free.length ? <ActionForm key={free[0].id} action={act((f) => run('invite_guide', { company: p.id, guide: f.guide }))} errors={t.errors}><Select name="guide" label={w.guide_} initial={free[0].id} options={free.map((g) => [g.id, g.name])} /><Submit quiet>{w.inviteGuideGo}</Submit></ActionForm> : <p>{w.noMoreGuides}</p>}</Block>}
      </div>
    </div>
  );
}
