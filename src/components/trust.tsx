import { useState } from 'react';
import { run, session, useRead } from '../db';
import { asGuest } from '../guest';
import { day, num } from '../i18n';
import { go, href, useApp } from '../router';
import { Button, useAct } from '../pages/work';
import { Pending } from './review';
import { ActionForm, Area, Choices, Submit } from './form';

const Star = ({ on }: { on: boolean }) => <svg viewBox="0 0 24 24" className="size-5" fill={on ? '#b5742a' : 'none'} stroke="#b5742a" strokeWidth="1.600" strokeLinejoin="round" aria-hidden><path d="m12 3.500 2.600 5.400 5.900.800-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.800Z" /></svg>;
export function Stars({ n, className = '' }: { n: number; className?: string }) { const { t } = useApp(); return <span className={`inline-flex align-middle ${className}`} role="img" aria-label={t.reviews.of5.replace('{n}', num(n))}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} on={i <= Math.round(n)} />)}</span>; }
type Rev = { id: string; stars: number; body: string; at: Date; reply: string | null; n: number; mean: number; title?: string };

/** Every review of a finished trip, newest first, low marks included. */
export function Reviews({ experience, provider, office }: { experience?: string; provider?: string; office?: boolean }) {
  const { t, locale: l } = useApp(), r = t.reviews, act = useAct(), [all, setAll] = useState(false);
  const rows = useRead<Rev>('public_reviews', { p_experience: experience ?? null, p_provider: provider ?? null });
  if (!rows) return null;
  return <section aria-labelledby="reviews"><h2 id="reviews" className="text-2xl">{r.title}</h2>
    {!rows.length ? <p className="mt-1">{t.exp.noReviews}</p> : <><p className="mt-1 flex flex-wrap items-center gap-x-3"><Stars n={rows[0].mean} /><strong className="text-lg">{rows[0].mean}</strong><span>{r.from.replace('{n}', num(rows[0].n))}</span></p><p className="text-sm">{r.rule}</p>
      <ul className="mt-3 divide-y divide-stone/15">{(all ? rows : rows.slice(0, 3)).map((x) => <li key={x.id} className="py-4"><p className="flex flex-wrap items-center gap-x-3"><Stars n={x.stars} /><span className="text-sm">{r.guest} <bdi className="ms-2">{day(x.at, l)}</bdi></span></p>{x.body && <p className="mt-1 break-words whitespace-pre-line" dir="auto">{x.body}</p>}
        {x.reply ? <p className="mt-2 border-s-3 border-copper ps-3"><span className="block text-sm">{r.reply}</span><span className="break-words" dir="auto">{x.reply}</span></p> : office && <details className="mt-1"><summary className="link min-h-11 cursor-pointer content-center">{r.answer}</summary><ActionForm className="mt-2 grid gap-3" errors={t.errors} action={act((f) => run('reply_review', { review: x.id, reply: f.reply }))}><Area name="reply" label={r.reply} hint={r.once} /><Submit quiet>{r.send}</Submit></ActionForm></details>}</li>)}</ul>
      {!all && rows.length > 3 && <button className="link min-h-11" onClick={() => setAll(true)}>{r.more}</button>}</>}</section>;
}
/** After the trip: the traveller's own words. */
export function MyReview({ id }: { id: string }) {
  const { t } = useApp(), r = t.reviews, act = useAct(), rows = useRead<{ stars: number; body: string; reply: string | null; hidden: boolean; why: string | null }>('my_review', { p_booking: id });
  if (!rows) return null;
  const x = rows[0];
  return <section className="mt-6 rounded-xl border border-stone/20 p-5" aria-labelledby="mine-review"><h2 id="mine-review" className="text-2xl">{x ? r.yours : r.ask}</h2>
    {x ? <><p className="mt-2"><Stars n={x.stars} /></p>{x.body && <p className="mt-1 break-words" dir="auto">{x.body}</p>}{x.reply && <p className="mt-2 border-s-3 border-copper ps-3"><span className="block text-sm">{r.reply}</span><bdi>{x.reply}</bdi></p>}{x.hidden && <p className="note note-warm mt-3">{r.hidden} <bdi>{x.why}</bdi></p>}</>
      : <><p className="mt-1 mb-4">{r.askText}</p><ActionForm className="grid gap-4" errors={t.errors} action={act(async (f) => { if (!f.stars) return { fields: { stars: 'stars_required' } }; await run('leave_review', { booking: id, stars: Number(f.stars), body: f.body }); })}><Choices name="stars" label={r.mark} type="radio" options={[5, 4, 3, 2, 1].map((n) => [String(n), r.marks[n]])} /><Area name="body" label={r.words} hint={r.wordsHint} /><Submit>{r.publish}</Submit></ActionForm></>}</section>;
}
export function ReviewQueue() {
  const { t, locale: l } = useApp(), r = t.reviews, act = useAct(), rows = useRead<Rev>('review_queue', { p_lang: l });
  return <section className="panel p-5 sm:p-7"><h2 className="text-2xl">{r.queue}</h2><p className="mb-3 text-sm">{r.queueText}</p>{rows && (rows.length ? <ul className="divide-y divide-stone/12">{rows.map((x) => <li key={x.id} className="py-3"><p className="flex flex-wrap items-center gap-x-3 font-medium">{x.title}<Stars n={x.stars} /></p><p className="break-words" dir="auto">{x.body}</p><details><summary className="link min-h-11 cursor-pointer content-center">{r.hide}</summary><ActionForm className="mt-2 grid gap-3" errors={t.errors} action={act((f) => run('hide_review', { review: x.id, why: f.why }))}><Area name="why" label={r.why} hint={r.whyHint} /><Submit quiet>{r.hide}</Submit></ActionForm></details></li>)}</ul> : <p>{r.noQueue}</p>)}</section>;
}

/** A question goes to that provider alone, and the answer comes back to the notices. */
export function Ask({ experience, provider }: { experience: string; provider: string }) {
  const { t, locale: l } = useApp(), q = t.ask, act = useAct(), [sent, setSent] = useState(false);
  return <section aria-labelledby="ask"><h2 id="ask" className="text-2xl scroll-mt-40">{q.title.replace('{p}', provider)}</h2>{sent ? <div className="note mt-3" role="status"><p>{q.sent}</p><button className="link min-h-11" onClick={() => go(href(l, 'notices'))}>{q.where}</button></div>
    : <><p className="mt-1 mb-3">{q.text} {q.soon} <Pending /></p><ActionForm className="grid gap-3" errors={t.errors} action={act(async (f) => { if (f.question.length < 5 || f.question.length > 500) return { fields: { question: 'question_length' } }; if (!session.get()) await asGuest(t.auth.guestName, l); await run('ask_question', { exp: experience, body: f.question }); setSent(true); })}><Area name="question" label={q.label} hint={q.hint} /><Submit quiet>{q.send}</Submit></ActionForm></>}</section>;
}
type Q = { id: string; body: string; at: Date; answer: string | null; title: string; provider: string; slug: string; fresh?: boolean };
export function MyQuestions() {
  const { t, locale: l } = useApp(), q = t.ask, rows = useRead<Q>('my_questions', { p_lang: l });
  if (!rows?.length) return null;
  return <section className="mb-9"><h2 className="text-2xl">{q.mine}</h2>{rows.some((x) => x.fresh) && <div className="mt-2"><Button run={() => run('see_answers')}>{q.seen}</Button></div>}<ul className="mt-2 divide-y divide-stone/15">{rows.map((x) => <li key={x.id} className={`py-3 ${x.fresh ? '-mx-3 rounded-xl bg-[#e4efed] px-3' : ''}`}><p className="text-sm">{x.title}</p><p className="break-words" dir="auto">{x.body}</p>{x.answer ? <p className="mt-1 border-s-3 border-copper ps-3"><span className="block text-sm">{q.answerFrom} <bdi>{x.provider}</bdi></span><span className="break-words" dir="auto">{x.answer}</span></p> : <p className="dot dot-warm">{q.waiting}</p>}</li>)}</ul></section>;
}
export function OfficeQuestions({ provider }: { provider: string }) {
  const { t, locale: l } = useApp(), q = t.ask, act = useAct(), rows = useRead<Q>('office_questions', { p_lang: l, p_provider: provider });
  if (!rows) return null;
  return <section><h2 className="text-2xl">{q.office}</h2><p className="mt-1 mb-2">{q.officeText}</p>{rows.length ? <ul className="divide-y divide-stone/15">{rows.map((x) => <li key={x.id} className="py-4"><p className="text-sm">{x.title} <bdi className="ms-2">{day(x.at, l)}</bdi></p><p className="font-medium break-words" dir="auto">{x.body}</p>{x.answer ? <p className="mt-1 border-s-3 border-copper ps-3 break-words" dir="auto">{x.answer}</p> : <ActionForm className="mt-2 grid gap-3" errors={t.errors} action={act((f) => run('answer_question', { question: x.id, answer: f.answer }))}><Area name="answer" label={q.answer} /><Submit quiet>{q.reply}</Submit></ActionForm>}</li>)}</ul> : <p>{q.none}</p>}</section>;
}
/** For the staff: where visitors stop. */
export function Funnel() {
  const { t } = useApp(), f = t.funnel, x = useRead<Record<'open' | 'date' | 'checkout' | 'booked' | 'done' | 'english', number>>('funnel', { p_days: 30 })?.[0];
  if (!x) return null;
  const most = Math.max(x.open, 1);
  return <section className="panel p-5 sm:p-7"><h2 className="text-2xl">{f.title}</h2><p className="mb-4 text-sm">{f.text}</p><ol className="grid gap-3">{(['open', 'date', 'checkout', 'booked', 'done'] as const).map((k) => <li key={k}><p className="flex justify-between gap-4"><span>{f.steps[k]}</span><bdi className="font-semibold">{num(x[k])}</bdi></p><span aria-hidden className="mt-1 block h-2 bg-stone/10"><span className="block h-full bg-forest" style={{ width: `${Math.min(100, x[k] / most * 100)}%` }} /></span></li>)}</ol><p className="mt-3 text-sm">{f.english}: <bdi>{num(x.english)}</bdi></p></section>;
}
/** The guide's own picture, brought down to size on the phone before anything is sent. */
export async function smallFace(file: File): Promise<string> {
  const img = await createImageBitmap(file).catch(() => { throw new Error('face_file'); }), side = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 480;
  c.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 3, side, side, 0, 0, 480, 480);
  for (const q of [.82, .7, .55, .4]) { const d = c.toDataURL('image/webp', q), out = d.startsWith('data:image/webp') ? d : c.toDataURL('image/jpeg', q); if (out.length <= 88000) return out; }
  throw new Error('face_file');
}
/** A page picture: the whole frame, at most 1280 across, and nothing of the camera's notes (place, date) survives the redraw. */
export async function smallPhoto(file: File): Promise<string> {
  const img = await createImageBitmap(file).catch(() => { throw new Error('face_file'); });
  for (const side of [1280, 1000, 800]) { const k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [.8, .68, .55]) { const d = c.toDataURL('image/webp', q), out = d.startsWith('data:image/webp') ? d : c.toDataURL('image/jpeg', q); if (out.length <= 390000) return out; } }
  throw new Error('face_file');
}
