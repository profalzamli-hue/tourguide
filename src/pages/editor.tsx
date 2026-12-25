import { NotFound } from '../app';
import { ActionForm, Area, Choices, Field, Select, Submit } from '../components/form';
import { changed, run, useRead } from '../db';
import { go, href, Link, useApp } from '../router';
import { useDestinations } from './home';
import { useAct, type Office } from './work';

const lines = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean);
const scenes: Record<string, string> = { heritage: 'towers', nature: 'juniper', food: 'dinner', craft: 'qatt', photo: 'fog', hiking: 'ridge', cycling: 'valley', museum: 'museum', market: 'souk', photographer: 'camera', car: 'car', transfer: 'driver', stay: 'resort', stories: 'fire', gift: 'gift' };
const uuid = /^[0-9a-f-]{36}$/;

export function Editor({ p, id }: { p: Office; id: string }) {
  const { t, locale: l } = useApp();
  const w = t.work, f = w.f, s = t.steps, act = useAct(), fresh = id === 'new';
  const places = useDestinations();
  const saved = useRead('edit_experience', { p_experience: id, p_provider: p.id }, !fresh && uuid.test(id)), rows = fresh ? [{} as Record<string, any>] : saved;
  const guides = useRead<{ guide_id: string; name: string; status: string }>(p.kind === 'company' ? 'company_guide_list' : null, { p_lang: l, p_company: p.id })?.filter((g) => g.status === 'accepted').map((g) => ({ id: g.guide_id, name: g.name }));
  if (!rows || !places || (p.kind === 'company' && !guides)) return <p role="status">{t.loading}</p>;
  if (!rows.length || (fresh && !p.editor)) return <NotFound />;
  const e = rows[0], c: Record<string, any> = fresh ? {} : e.c;
  const locked = e.open === 'in_review' || !p.editor;
  const save = act(async (v) => {
    const bad: Record<string, string> = {};
    for (const k of ['title_ar', 'title_en']) if (v[k].length < 3) bad[k] = 'short'; else if (v[k].length > 80) bad[k] = 'too_long';
    for (const k of ['summary_ar', 'summary_en', 'meeting_ar', 'meeting_en', 'safety_ar', 'safety_en']) if (v[k].length < 3) bad[k] = 'short'; else if (v[k].length > 600) bad[k] = 'too_long';
    const int = (k: string, a: number, b: number) => { if (!/^\d{1,4}$/.test(v[k]) || Number(v[k]) < a || Number(v[k]) > b) bad[k] = 'number'; return Number(v[k]); };
    const duration_min = int('duration_min', 30, 1440), max_group = int('max_group', 1, 50);
    const m = /^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(v.price), price_halalas = m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : 0;
    if (!price_halalas) bad.price = 'price';
    const trail = ['hiking', 'cycling'].includes(v.category), km = /^\d{1,2}(\.\d{1,2})?$/.test(v.distance_km ?? '') ? Number(v.distance_km) : 0;
    if (trail && km < 0.2) bad.distance_km = 'number';
    const climb_m = trail ? int('climb_m', 0, 4000) : null;
    if (!v.languages?.length) bad.languages = 'languages';
    const steps_ar = lines(v.steps_ar), steps_en = lines(v.steps_en); if (steps_ar.length !== steps_en.length || steps_ar.length > 6) bad.steps_en = 'steps_match';
    for (const k of ['prayer_ar', 'prayer_en']) if (v[k].length > 160) bad[k] = 'too_long';
    const drive_min = v.drive_min ? int('drive_min', 0, 600) : null;
    if (Object.keys(bad).length) return { fields: bad };
    const content = {
      title_ar: v.title_ar, title_en: v.title_en, summary_ar: v.summary_ar, summary_en: v.summary_en, destination: v.destination, category: v.category, scene: c.category === v.category ? c.scene : scenes[v.category],
      duration_min, max_group, effort: Number(v.effort), price_halalas, price_unit: v.price_unit, languages: v.languages, includes_ar: lines(v.includes_ar), includes_en: lines(v.includes_en), excludes_ar: lines(v.excludes_ar), excludes_en: lines(v.excludes_en),
      meeting_ar: v.meeting_ar, meeting_en: v.meeting_en, safety_ar: v.safety_ar, safety_en: v.safety_en, distance_m: trail ? Math.round(km * 1000) : null, climb_m, lead_id: v.lead_id || null, steps_ar, steps_en, fit: v.fit ?? [], drive_min, prayer_ar: v.prayer_ar, prayer_en: v.prayer_en,
    };
    const saved = await run<string>('save_experience', { exp: fresh ? null : id, provider: p.id, c: content });
    if (fresh) { changed(); go(href(l, `work/experiences/${saved}`), true); }
    return null;
  }, true);
  const two = 'grid gap-5 sm:grid-cols-2', group = 'grid gap-5 border-t border-stone/12 pt-6', h = 'text-2xl';
  const price = c.price_halalas ? String(c.price_halalas / 100) : '';
  return (
    <div className="max-w-3xl">
      <Link to="work/experiences" className="link">{w.tabs.experiences}</Link>
      <h2 className="mt-4 text-3xl">{fresh ? w.newTitle : c[`title_${l}`]}</h2>
      {!fresh && <p className="mt-1 text-stone/75">{t.expStatus[e.status]}</p>}
      {e.open === 'rejected' && <p className="mt-5 note note-bad">{w.returned}. {t.account.reason}: <bdi>{e.reason}</bdi></p>}
      {e.open === 'in_review' && <p className="mt-5 note note-warm">{w.locked}</p>}
      {e.status === 'published' && !locked && <p className="mt-5 note">{w.editNote}</p>}
      <fieldset disabled={locked} className="mt-8 min-w-0">
        <ActionForm action={save} errors={t.errors} saved={w.saved} className="grid gap-9">
          <div className={group}><h3 className={h}>{f.basics}</h3>
            <div className={two}><Field name="title_ar" label={f.titleAr} initial={c.title_ar} /><Field name="title_en" label={f.titleEn} initial={c.title_en} ltr /></div>
            <div className={two}><Area name="summary_ar" label={f.summaryAr} initial={c.summary_ar} /><Area name="summary_en" label={f.summaryEn} initial={c.summary_en} /></div>
            <div className={two}><Select name="destination" label={f.destination} initial={c.destination ?? p.base_destination} options={places.map((d) => [d.slug, d.name])} /><Select name="category" label={f.category} initial={c.category ?? 'heritage'} options={Object.entries(t.categories)} /></div>
            {guides && <Select name="lead_id" label={f.lead} hint={f.leadHint} initial={c.lead_id ?? ''} options={[['', f.leadNone], ...guides.map((g) => [g.id, g.name] as [string, string])]} />}
          </div>
          <div className={group}><h3 className={h}>{f.practical}</h3>
            <div className={two}><Field name="price" label={f.price} hint={f.priceHint} initial={price} inputMode="numeric" ltr /><Select name="price_unit" label={f.unit} initial={c.price_unit ?? 'person'} options={Object.entries(t.svc.unit)} /></div>
            <div className="grid gap-5 sm:grid-cols-3"><Field name="duration_min" label={f.duration} hint={f.durationHint} type="number" min="30" inputMode="numeric" initial={String(c.duration_min ?? 120)} /><Field name="max_group" label={f.max} type="number" min="1" inputMode="numeric" initial={String(c.max_group ?? 6)} /><Select name="effort" label={f.effort} initial={String(c.effort ?? 1)} options={[1, 2, 3].map((n) => [String(n), t.exp.efforts[n]])} /></div>
            <div className={two}><Field name="distance_km" label={f.distance} hint={f.trailOnly} inputMode="numeric" ltr initial={c.distance_m ? String(c.distance_m / 1000) : ''} /><Field name="climb_m" label={f.climb} hint={f.trailOnly} inputMode="numeric" ltr initial={c.climb_m == null ? '' : String(c.climb_m)} /></div>
            <Choices name="languages" label={f.languages} type="checkbox" options={p.languages.map((x) => [x, t.languages[x]])} initial={c.languages ?? p.languages} />
          </div>
          <div className={group}><h3 className={h}>{s.title}</h3>
            <div className={two}><Area name="steps_ar" label={s.ar} hint={s.hint} initial={c.steps_ar?.join('\n')} /><Area name="steps_en" label={s.en} hint={s.hint} initial={c.steps_en?.join('\n')} /></div>
            <Choices name="fit" label={s.fit} type="checkbox" options={Object.entries(s.fits)} initial={c.fit ?? []} />
            <Field name="drive_min" label={s.driveMin} inputMode="numeric" ltr initial={c.drive_min == null ? '' : String(c.drive_min)} />
            <div className={two}><Field name="prayer_ar" label={s.prayerAr} hint={s.prayerHint} initial={c.prayer_ar} /><Field name="prayer_en" label={s.prayerEn} hint={s.prayerHint} initial={c.prayer_en} /></div>
          </div>
          <div className={group}><h3 className={h}>{f.details}</h3>
            <div className={two}><Area name="includes_ar" label={f.includesAr} hint={f.lines} initial={c.includes_ar?.join('\n')} /><Area name="includes_en" label={f.includesEn} hint={f.lines} initial={c.includes_en?.join('\n')} /></div>
            <div className={two}><Area name="excludes_ar" label={f.excludesAr} hint={f.lines} initial={c.excludes_ar?.join('\n')} /><Area name="excludes_en" label={f.excludesEn} hint={f.lines} initial={c.excludes_en?.join('\n')} /></div>
            <div className={two}><Area name="meeting_ar" label={f.meetingAr} initial={c.meeting_ar} /><Area name="meeting_en" label={f.meetingEn} initial={c.meeting_en} /></div>
            <div className={two}><Area name="safety_ar" label={f.safetyAr} initial={c.safety_ar} /><Area name="safety_en" label={f.safetyEn} initial={c.safety_en} /></div>
          </div>
          {!locked && <Submit>{w.save}</Submit>}
        </ActionForm>
      </fieldset>
      {!fresh && p.editor && <MeetingPlace id={id} />}
      {!fresh && p.editor && <div className="mt-10 grid gap-8 border-t border-stone/12 pt-6">
        {(e.open === 'draft' || e.open === 'rejected') && <ActionForm action={act(() => run('submit_experience', { exp: id }))} errors={t.errors} className="grid gap-3"><p>{w.sendText}</p><Submit>{w.send}</Submit></ActionForm>}
        {(e.status === 'published' || e.status === 'suspended') && <ActionForm action={act(() => run('pause_experience', { exp: id, pause: e.status === 'published' }))} errors={t.errors} className="grid gap-3"><p>{e.status === 'published' ? w.pauseText : w.resumeText}</p><Submit quiet>{e.status === 'published' ? w.pause : w.resume}</Submit></ActionForm>}
      </div>}
    </div>
  );
}

/** Kept apart from the reviewed page: it can be corrected at once, and only a confirmed booking sees it. */
function MeetingPlace({ id }: { id: string }) {
  const { t } = useApp(), s = t.steps, act = useAct(), rows = useRead<{ place_ar: string; place_en: string; lat: number | null; lng: number | null }>('edit_meeting', { p_experience: id }, uuid.test(id));
  if (!rows) return null;
  const m = rows[0];
  return <section className="mt-10 border-t border-stone/12 pt-6"><h3 className="text-2xl">{s.meetTitle}</h3><p className="mt-1 mb-5">{s.meetText}</p><ActionForm errors={t.errors} saved={s.meetSaved} action={act(async (v) => {
    const bad: Record<string, string> = {}; for (const k of ['place_ar', 'place_en']) if (v[k].length < 3) bad[k] = 'short'; else if (v[k].length > 300) bad[k] = 'too_long';
    const at = /^(\d{2}\.\d+)\s*[,،]\s*(\d{2}\.\d+)$/.exec(v.point); if (v.point && !at) bad.point = 'map_point'; if (Object.keys(bad).length) return { fields: bad };
    await run('save_meeting', { exp: id, place_ar: v.place_ar, place_en: v.place_en, lat: at ? Number(at[1]) : null, lng: at ? Number(at[2]) : null }); return null;
  }, true)}><div className="grid gap-5 sm:grid-cols-2"><Area name="place_ar" label={s.placeAr} initial={m?.place_ar} /><Area name="place_en" label={s.placeEn} initial={m?.place_en} /></div><Field name="point" label={s.point} hint={s.pointHint} ltr initial={m?.lat != null ? `${m.lat}, ${m.lng}` : ''} /><Submit quiet>{s.meetSave}</Submit></ActionForm></section>;
}
