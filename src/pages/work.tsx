import { useState, type ReactNode } from 'react';
import { NotFound } from '../app';
import { ActionForm, Area, Choices, failure, Field, read, Select, Submit, type State } from '../components/form';
import { Facts } from '../components/ui';
import { changed, query, useQuery } from '../db';
import { day, num, time, today, weekday } from '../i18n';
import { Link, useApp } from '../router';
import { Editor } from './editor';
import { OfficeBookings } from './trips';

export type Office = Record<string, any> & { id: string; slug: string; kind: 'guide' | 'company'; name: string; live: boolean; editor: boolean; owner: boolean; languages: string[] };
export const ul = 'divide-y divide-sand border-y border-sand';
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
  const rows = useQuery<Office>(`select p.*, p.name_${l} name, d.name_${l} base, p.license_expires_on::text expires, p.license_expires_on - today_riyadh() days_left, is_live(p.id) live, can_edit(p.id) editor, is_owner(p.id) owner, o.registration_number cr
    from providers p join destinations d on d.slug = p.base_destination left join organizations o on o.provider_id = p.id where manages(p.id) order by p.owner_id = auth.uid() desc limit 1`);
  if (!rows) return <div className="mx-auto max-w-6xl px-5 py-10" role="status">{t.loading}</div>;
  const p = rows[0];
  if (!p) return <NotFound />;
  const tabs = ['overview', 'bookings', 'calendar', 'experiences', 'profile', ...(p.kind === 'company' ? ['team'] : [])];
  if (!tabs.includes(tab)) return <NotFound />;
  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-10">
      <p className="text-stone/75">{w[p.kind]}</p>
      <h1 className="text-4xl"><bdi>{p.name}</bdi></h1>
      <nav aria-label={w.tabsLabel} className="mt-4 mb-9 flex gap-5 overflow-x-auto border-b border-sand">
        {tabs.map((x) => <Link key={x} to={x === 'overview' ? 'work' : `work/${x}`} aria-current={x === tab ? 'page' : undefined} className="grid min-h-11 shrink-0 content-center border-b-3 border-transparent aria-[current]:border-copper aria-[current]:font-semibold">{w.tabs[x]}</Link>)}
      </nav>
      {!p.editor && <p className="mb-8 border-s-4 border-copper ps-4">{w.viewOnly}</p>}
      {tab === 'overview' && <Overview p={p} />}
      {tab === 'bookings' && <OfficeBookings p={p} />}
      {tab === 'calendar' && <Calendar p={p} />}
      {tab === 'experiences' && (parts[2] ? <Editor key={parts[2]} p={p} id={parts[2]} /> : <Experiences p={p} />)}
      {tab === 'profile' && <Profile p={p} />}
      {tab === 'team' && <Team p={p} />}
    </div>
  );
}

const slotSql = (l: string) => `select s.id, s.starts_at, to_char(s.starts_at at time zone 'Asia/Riyadh', 'YYYY-MM-DD') d, s.capacity, s.capacity - (select coalesce(sum(seats), 0) from bookings b where b.slot_id = s.id and b.status in ('confirmed', 'in_progress', 'completed'))::int free, e.title_${l} title, g.name_${l} lead, p.name_${l} provider, e.provider_id, e.lead_id
  from slots s join experiences e on e.id = s.experience_id join providers p on p.id = e.provider_id left join providers g on g.id = e.lead_id where (e.provider_id = $1 or e.lead_id = $1) and s.starts_at > now()`;
type Slot = { id: number; starts_at: Date; d: string; capacity: number; free: number; title: string; lead: string | null; provider: string; provider_id: string };
const SlotLine = ({ s, p, date }: { s: Slot; p: Office; date?: boolean }) => {
  const { t, locale: l } = useApp();
  return <li className="py-2.5"><span className="block font-medium">{s.title}</span><span className="text-sm text-stone/75">{date && <>{weekday(s.starts_at, l)} </>}<bdi>{time(s.starts_at, l)}</bdi> <span className="ms-3">{t.book.booked}: {num(s.capacity - s.free)} {t.book.of} {num(s.capacity)}</span>{s.provider_id !== p.id ? <span className="ms-3"><bdi>{s.provider}</bdi></span> : s.lead && <span className="ms-3">{t.work.leads} <bdi>{s.lead}</bdi></span>}</span></li>;
};

function Overview({ p }: { p: Office }) {
  const { t, locale: l } = useApp();
  const w = t.work, a = t.account, v = t.provider, act = useAct();
  const next = useQuery<Slot>(`${slotSql(l)} order by s.starts_at limit 5`, [p.id]);
  const remind = useQuery<{ max: number }>("select max(x::text::int) max from settings, jsonb_array_elements(value) x where key = 'license_reminder_days'")?.[0]?.max ?? 0;
  const renewal = useQuery('select status, new_expires_on::text new_date, decision_reason from license_renewals where provider_id = $1 order by created_at desc limit 1', [p.id]);
  const links = useQuery(p.kind === 'guide' ? `select g.company_id, g.status, c.name_${l} name from company_guides g join providers c on c.id = g.company_id where g.guide_id = $1` : null, [p.id]);
  const r = renewal?.[0];
  return (
    <div className="grid gap-12 md:grid-cols-2 md:gap-16">
      <div className="grid content-start gap-12">
        <div>
          <div className={`mb-5 border-s-4 px-4 py-3 ${p.live ? 'border-mist bg-mist/15' : 'border-danger bg-danger/8'}`}>
            <p>{p.live ? a.live : p.license_status === 'suspended' ? a.suspended : a.expired}</p>
            {p.live ? <Link to={`${p.kind === 'guide' ? 'guides' : 'companies'}/${p.slug}`} className="link">{a.view}</Link> : p.license_status === 'suspended' && <p>{a.reason}: <bdi>{p.status_reason}</bdi></p>}
          </div>
          {p.live && p.days_left <= remind && <div className="mb-5 border-s-4 border-copper bg-sand/60 px-4 py-3"><p className="font-semibold">{w.daysLeft}: {num(p.days_left)}</p><p>{w.remind}</p></div>}
          <Facts rows={[[v.licence, p.license_number], [v.category, p.license_category], [v.expires, day(p.expires, l)], [v.checked, day(p.last_verified_at, l)], [v.base, p.base], ...(p.cr ? [[a.cr, p.cr] as [string, string]] : [])]} />
        </div>
        {p.owner && renewal ? (
          <Block title={w.renew}>
            {r?.status === 'submitted' ? <p className="border-s-4 border-copper ps-4">{w.renewOpen}: {day(r.new_date, l)}.</p> : <>
              {r?.status === 'rejected' && <p className="mb-4 border-s-4 border-danger ps-4">{w.renewRejected}. {a.reason}: <bdi>{r.decision_reason}</bdi></p>}
              <p className="mb-4">{w.renewText}</p>
              <ActionForm action={act((f) => query('select request_renewal($1, $2)', [p.id, f.new_date || null]))} errors={t.errors}><Field name="new_date" label={w.newDate} type="date" min={today()} /><Submit quiet>{w.renewSend}</Submit></ActionForm>
            </>}
          </Block>
        ) : null}
      </div>
      <div className="grid content-start gap-12">
        {!!links?.length && <Block title={w.companyInvites}>{links.map((c) => {
          const answer = (yes: boolean) => () => query('select answer_company($1, $2, $3)', [c.company_id, p.id, yes]);
          return <div key={c.company_id} className="border-t border-sand py-4"><p className="text-lg font-semibold"><bdi>{c.name}</bdi></p>{c.status === 'invited' ? <><p className="mb-3">{w.companyInviteText}</p><div className="flex flex-wrap gap-3"><Button run={answer(true)}>{w.accept}</Button><Button run={answer(false)}>{w.decline}</Button></div></> : <><p className="mb-3">{w.linkedTo}</p><Button run={() => query('select end_link($1, $2)', [c.company_id, p.id])}>{w.endLink}</Button></>}</div>;
        })}</Block>}
        <Block title={w.upcoming}>{next && (next.length ? <ul className={ul}>{next.map((s) => <SlotLine key={s.id} s={s} p={p} date />)}</ul> : <p>{w.noUpcoming}</p>)}</Block>
      </div>
    </div>
  );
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
  const slots = useQuery<Slot>(`${slotSql(l)} and to_char(s.starts_at at time zone 'Asia/Riyadh', 'YYYY-MM') = $2 order by s.starts_at`, [p.id, month]);
  const off = useQuery<{ id: string; a: string; b: string; reason: string }>('select id, starts_on::text a, ends_on::text b, reason from availability_exceptions where provider_id = $1 and ends_on >= today_riyadh() order by starts_on', [p.id]);
  const rules = useQuery<{ id: string; weekday: number; at: string; capacity: number; title: string }>(`select r.id, r.weekday, to_char(r.start_time, 'HH24:MI') at, r.capacity, e.title_${l} title from availability_rules r join experiences e on e.id = r.experience_id where e.provider_id = $1 order by e.title_${l}, r.weekday, r.start_time`, [p.id]);
  const mine = useQuery<{ id: string; title: string }>(`select id, title_${l} title from experiences where provider_id = $1 and status <> 'archived' order by 2`, [p.id]);
  const names = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.UTC(2026, 0, 4 + i, 12)); return [new Intl.DateTimeFormat(l, { weekday: 'long', timeZone: 'UTC' }).format(d), new Intl.DateTimeFormat(l, { weekday: l === 'ar' ? 'narrow' : 'short', timeZone: 'UTC' }).format(d)]; });
  const isOff = (d: string) => off?.some((x) => x.a <= d && d <= x.b);
  const today_ = slots?.filter((s) => s.d === picked) ?? [];
  const arrow = 'grid size-11 place-items-center rounded-sm border border-stone/40 bg-white disabled:opacity-40';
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
                className={`grid min-h-14 content-center rounded-sm border leading-tight disabled:opacity-35 aria-pressed:border-forest aria-pressed:bg-forest aria-pressed:text-ivory ${o ? 'border-copper bg-sand' : n ? 'border-mist bg-mist/20' : 'border-sand'}`}>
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
          {rules && (rules.length ? <ul className={ul}>{rules.map((r) => <li key={r.id} className="flex items-center justify-between gap-4 py-2.5"><span><span className="block font-medium">{r.title}</span><span className="text-sm text-stone/75">{names[r.weekday][0]} <bdi>{r.at}</bdi> <span className="ms-3">{w.capacity}: {num(r.capacity)}</span></span></span>{p.editor && <button className="link min-h-11 shrink-0" aria-label={`${w.removeRule}: ${r.title}, ${names[r.weekday][0]} ${r.at}`} onClick={() => query('select remove_rule($1)', [r.id]).then(changed)}>{w.remove}</button>}</li>)}</ul> : <p>{w.noRules}</p>)}
          {p.editor && mine && (mine.length ? <details className="mt-5"><summary className="link min-h-11 cursor-pointer content-center">{w.addRule}</summary>
            <ActionForm className="mt-3 grid gap-5" action={act((f) => query('select add_rules($1, $2, $3, $4)', [f.experience, (f.weekdays ?? []).map(Number), f.start || '08:00', /^\d{1,2}$/.test(f.capacity) ? Number(f.capacity) : null]), true)} errors={t.errors} saved={w.ruleAdded}>
              <Select name="experience" label={w.experience} initial={mine[0].id} options={mine.map((e) => [e.id, e.title])} />
              <Choices name="weekdays" label={w.weekdays} type="checkbox" options={names.map(([full], i) => [String(i), full])} />
              <div className="grid grid-cols-2 gap-3"><Field name="start" label={w.start} type="time" initial="08:00" /><Field name="capacity" label={w.capacity} type="number" min="1" inputMode="numeric" initial="4" /></div>
              <Submit>{w.addRuleGo}</Submit>
            </ActionForm></details> : <p className="mt-4">{w.needExperience}</p>)}
        </Block>
        <Block title={w.off}>
          {off && (off.length ? <ul className={ul}>{off.map((o) => <li key={o.id} className="flex items-center justify-between gap-4 py-2.5"><span><span className="block font-medium">{o.a === o.b ? day(o.a, l) : `${w.offFrom} ${day(o.a, l)} ${w.offTo} ${day(o.b, l)}`}</span>{o.reason && <bdi className="text-sm text-stone/75">{o.reason}</bdi>}</span>{p.editor && <button className="link min-h-11 shrink-0" aria-label={`${w.remove}: ${day(o.a, l)}`} onClick={() => query('select remove_day_off($1)', [o.id]).then(changed)}>{w.remove}</button>}</li>)}</ul> : <p>{w.noOff}</p>)}
          {p.editor && <ActionForm className="mt-5 grid gap-5" action={act((f) => query('select add_day_off($1, $2, $3, $4)', [p.id, f.from || null, f.to || f.from || null, f.why]), true)} errors={t.errors} saved={w.offAdded}>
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
  const rows = useQuery(`select e.id, e.slug, coalesce(v.content ->> 'title_${l}', e.title_${l}) title, e.status::text, v.status open from experiences e left join experience_versions v on v.experience_id = e.id and v.status in ('draft', 'in_review', 'rejected') where e.provider_id = $1 order by e.status = 'published' desc, 3`, [p.id]);
  return (
    <div className="max-w-3xl">
      {p.editor && <Link to="work/experiences/new" className="btn mb-7">{w.create}</Link>}
      {rows && (rows.length ? <ul className={ul}>{rows.map((e) => (
        <li key={e.id}><Link to={`work/experiences/${e.id}`} className="grid min-h-16 grid-cols-[1fr_auto] items-center gap-4 px-2 py-3 hover:bg-sand/50">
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
      <div><p className="mb-6">{w.profileText}</p>
        <ActionForm action={act(async (f) => {
          const fields: Record<string, string> = {};
          for (const k of ['bio_ar', 'bio_en']) if (f[k].length > 600) fields[k] = 'too_long';
          if (Object.keys(fields).length) return { fields };
          return query('update providers set bio_ar = $1, bio_en = $2, specialties = $3 where id = $4', [f.bio_ar, f.bio_en, f.specialties ?? [], p.id]).then(() => null);
        }, true)} errors={t.errors} saved={w.profileSaved}>
          <Area name="bio_ar" label={w.bioAr} hint={t.apply.bioHint} initial={p.bio_ar} /><Area name="bio_en" label={w.bioEn} hint={t.apply.bioHint} initial={p.bio_en} />
          <Choices name="specialties" label={t.provider.specialties} type="checkbox" options={Object.entries(t.categories)} initial={p.specialties} /><Submit>{w.profileSave}</Submit>
        </ActionForm>
      </div>
      <ActionForm action={act(async (f) => (/^\d{1,3}$/.test(f.buffer) && Number(f.buffer) <= 240 ? query('select set_buffer($1, $2)', [p.id, Number(f.buffer)]).then(() => null) : { fields: { buffer: 'number' } }), true)} errors={t.errors} saved={w.bufferSaved}>
        <Field name="buffer" label={w.buffer} hint={w.bufferHint} type="number" min="0" inputMode="numeric" initial={String(p.buffer_min)} /><Submit quiet>{w.bufferSave}</Submit>
      </ActionForm>
    </div>
  );
}

function Team({ p }: { p: Office }) {
  const { t, locale: l } = useApp();
  const w = t.work, act = useAct();
  const members = useQuery<{ user_id: string; full_name: string; role: string; can_edit: boolean }>('select * from team($1)', [p.id]);
  const codes = useQuery(p.owner ? 'select code, can_edit, expires_at from organization_invites where provider_id = $1 and expires_at > now() order by expires_at desc' : null, [p.id]);
  const guides = useQuery(`select g.guide_id, g.status, x.name_${l} name from company_guides g left join providers x on x.id = g.guide_id where g.company_id = $1 order by g.created_at`, [p.id]);
  const free = useQuery<{ id: string; name: string }>(`select id, name_${l} name from providers x where kind = 'guide' and is_live(id) and not exists (select 1 from company_guides where company_id = $1 and guide_id = x.id) order by 2`, [p.id]);
  return (
    <div className="grid gap-12 md:grid-cols-2 md:gap-16">
      <div className="grid content-start gap-12">
        <Block title={w.members}><ul className={ul}>{members?.map((m) => <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-x-4 py-2.5"><span><bdi className="block font-medium">{m.full_name}</bdi><span className="text-sm text-stone/75">{t.roles[m.role]}{m.role === 'company_staff' && <span className="ms-3">{m.can_edit ? w.canEdit : w.canView}</span>}</span></span>{p.owner && m.role === 'company_staff' && <Button run={() => query('select remove_member($1, $2)', [p.id, m.user_id])}>{w.removeMember}</Button>}</li>)}</ul></Block>
        {p.owner && <Block title={w.invite}><p className="mb-4">{w.inviteText}</p>
          {!!codes?.length && <ul className={`${ul} mb-5`}>{codes.map((c) => <li key={c.code} className="flex items-baseline justify-between gap-4 py-2.5"><span><span className="text-sm text-stone/75">{w.code}</span> <bdi className="block text-xl font-semibold tracking-wide select-all">{c.code}</bdi></span><span className="text-sm text-stone/75">{c.can_edit ? w.canEdit : w.canView}</span></li>)}</ul>}
          <ActionForm action={act((f) => query('select create_invite($1, $2)', [p.id, f.access === 'edit']))} errors={t.errors}><Select name="access" label={w.inviteEdit} initial="view" options={[['view', w.canView], ['edit', w.canEdit]]} /><Submit quiet>{w.inviteGo}</Submit></ActionForm>
        </Block>}
      </div>
      <div className="grid content-start gap-12">
        <Block title={w.guides}>{guides && (guides.length ? <ul className={ul}>{guides.map((g) => <li key={g.guide_id} className="flex flex-wrap items-center justify-between gap-x-4 py-2.5"><span><bdi className="block font-medium">{g.name ?? '—'}</bdi><span className="text-sm text-stone/75">{w.guideStates[g.status]}</span></span>{p.editor && <Button run={() => query('select end_link($1, $2)', [p.id, g.guide_id])}>{w.endLink}</Button>}</li>)}</ul> : <p>{w.noGuides}</p>)}</Block>
        {p.editor && free && <Block title={w.inviteGuide}>{free.length ? <ActionForm key={free[0].id} action={act((f) => query('select invite_guide($1, $2)', [p.id, f.guide]))} errors={t.errors}><Select name="guide" label={w.guide_} initial={free[0].id} options={free.map((g) => [g.id, g.name])} /><Submit quiet>{w.inviteGuideGo}</Submit></ActionForm> : <p>{w.noMoreGuides}</p>}</Block>}
      </div>
    </div>
  );
}
