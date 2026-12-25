import { useState } from 'react';
import { run, useRead } from '../db';
import { useApp } from '../router';
import { Button, useAct } from '../pages/work';
import { ActionForm, Area, Field, Submit, Tick } from './form';
import { Theatre } from './clip';
import { smallPhoto } from './trust';
import { Pending } from './review';
export type Media = { id: string; kind: 'photo' | 'x' | 'youtube'; data: string | null; ref: string | null; caption: string; status: string; why: string | null };
export type Wall = { links: { net: Net; handle: string; status: string; why: string | null }[]; media: Media[] };
type Net = 'x' | 'instagram' | 'tiktok' | 'snapchat' | 'youtube';
const NETS: Record<Net, [string, (h: string) => string]> = { x: ['X', (h) => `https://x.com/${h}`], instagram: ['Instagram', (h) => `https://www.instagram.com/${h}`], tiktok: ['TikTok', (h) => `https://www.tiktok.com/@${h}`], snapchat: ['Snapchat', (h) => `https://www.snapchat.com/add/${h}`], youtube: ['YouTube', (h) => `https://www.youtube.com/@${h}`] };
export const clipUrl = (m: { kind: string; ref: string | null }) => (m.kind === 'x' ? `https://x.com/i/status/${m.ref}` : `https://www.youtube.com/watch?v=${m.ref}`);

/** What visitors see of a provider's own pictures, clips and accounts. A clip loads from its site only after a tap. */
export function PublicWall({ provider, name }: { provider: string; name: string }) {
  const { t, locale: l } = useApp(), w = t.wall, x = useRead<Wall>('provider_wall', { p_provider: provider, p_lang: l, p_own: false })?.[0], [on, setOn] = useState<Media>();
  if (!x || (!x.links.length && !x.media.length)) return null;
  const pics = x.media.filter((m) => m.kind === 'photo'), clips = x.media.filter((m) => m.kind !== 'photo');
  return <section aria-labelledby="wall"><h2 id="wall" className="mb-4 text-3xl">{w.title.replace('{p}', name)}</h2>
    {!!pics.length && <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4">{pics.map((m) => <li key={m.id}><figure><img src={m.data!} alt={m.caption} loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover" /><figcaption className="mt-1 text-sm">{m.caption}</figcaption></figure></li>)}</ul>}
    {!!clips.length && <ul className="mt-5 flex flex-wrap gap-2">{clips.map((m) => <li key={m.id}><button className="btn btn-line" onClick={() => setOn(m)}>{w.watch}: {m.caption}</button></li>)}</ul>}
    {!!x.links.length && <p className="mt-5 flex flex-wrap gap-x-6">{x.links.map((k) => <a key={k.net} href={NETS[k.net][1](k.handle)} target="_blank" rel="noreferrer nofollow" className="link grid min-h-11 content-center">{NETS[k.net][0]}</a>)}</p>}
    <p className="text-sm">{w.owner}</p>{on && <Theatre clip={{ kind: on.kind as 'x' | 'youtube', id: on.ref!, title: on.caption }} onClose={() => setOn(undefined)} />}</section>;
}
const State = ({ s, why }: { s: string; why: string | null }) => { const w = useApp().t.wall; return s === 'waiting' ? <Pending /> : s === 'shown' ? <span className="dot">{w.shown}</span> : <span className="dot dot-warm">{w.returned} <bdi>{why}</bdi></span>; };
/** The clip's site and number out of whatever address was pasted; nothing else of the address is kept. */
const clipOf = (url: string): ['x' | 'youtube', string] | null => { const a = /(?:x|twitter)\.com\/[^/]+\/status\/(\d{6,25})/.exec(url), b = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(url); return a ? ['x', a[1]] : b ? ['youtube', b[1]] : null; };
const nameOf = (v: string) => v.trim().replace(/^https?:\/\/(www\.)?[^/]+\/(add\/|@)?/, '').replace(/^@/, '').replace(/[/?#].*$/, '');

export function WallEditor({ provider }: { provider: string }) {
  const { t, locale: l } = useApp(), w = t.wall, act = useAct(), x = useRead<Wall>('provider_wall', { p_provider: provider, p_lang: l, p_own: true })?.[0], [pic, setPic] = useState<string>(), [wrong, setWrong] = useState(false);
  if (!x) return null;
  const both = (f: Record<string, string>, z = '') => { const bad: Record<string, string> = {}; for (const k of [`caption_ar${z}`, `caption_en${z}`]) if (f[k].length < 3) bad[k] = 'short'; else if (f[k].length > 120) bad[k] = 'too_long'; if (f[`rights${z}`] !== 'yes') bad[`rights${z}`] = 'rights'; return bad; };
  const captions = (z = '') => <><div className="grid gap-4 sm:grid-cols-2"><Field name={`caption_ar${z}`} label={w.capAr} /><Field name={`caption_en${z}`} label={w.capEn} /></div><Tick name={`rights${z}`} label={w.rights} /></>;
  return <div className="grid gap-10">
    <section><h2 className="text-2xl">{w.pics}</h2><p className="mt-1">{w.picsText}</p>
      {!!x.media.length && <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{x.media.map((m) => <li key={m.id} className="grid content-start gap-2">{m.data ? <img src={m.data} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" /> : <a href={clipUrl(m)} target="_blank" rel="noreferrer" className="link grid aspect-[4/3] place-items-center rounded-xl bg-[#e4efed]">{w.clip}</a>}<span>{m.caption}</span><State s={m.status} why={m.why} /><Button run={() => run('remove_media', { media: m.id })}>{w.remove}</Button></li>)}</ul>}
      <details className="mt-4"><summary className="link min-h-11 cursor-pointer content-center text-lg">{w.addPic}</summary><ActionForm key={x.media.length} className="mt-3 grid gap-4" errors={t.errors} action={act(async (f) => { const bad = both(f); if (!pic) bad.pic = 'required'; if (Object.keys(bad).length) { if (bad.pic) setWrong(true); return { fields: bad }; } await run('add_media', { provider, kind: 'photo', data: pic, ref: null, caption_ar: f.caption_ar, caption_en: f.caption_en, rights: true, rights_text: w.rights }); setPic(undefined); })}>
        <div className="grid gap-2"><label htmlFor="pic" className="font-medium">{w.file}</label><input id="pic" type="file" accept="image/*" onChange={(e) => { const file = e.target.files?.[0]; setWrong(false); if (file) smallPhoto(file).then(setPic, () => setWrong(true)); }} />{wrong && <p role="alert" className="text-danger">{t.errors.face_file}</p>}{pic && <img src={pic} alt="" className="max-h-60 rounded-xl" />}<p className="text-sm">{w.fileHint}</p></div>{captions()}<Submit quiet>{w.send}</Submit></ActionForm></details>
      <details className="mt-1"><summary className="link min-h-11 cursor-pointer content-center text-lg">{w.addClip}</summary><ActionForm key={`c${x.media.length}`} className="mt-3 grid gap-4" errors={t.errors} action={act(async (f) => { const bad = both(f, '_clip'), c = clipOf(f.clip); if (!c) bad.clip = 'clip'; if (Object.keys(bad).length) return { fields: bad }; await run('add_media', { provider, kind: c![0], data: null, ref: c![1], caption_ar: f.caption_ar_clip, caption_en: f.caption_en_clip, rights: true, rights_text: w.rights }); })}><Field name="clip" label={w.clipUrl} hint={w.clipHint} ltr />{captions('_clip')}<Submit quiet>{w.send}</Submit></ActionForm></details></section>
    <section><h2 className="text-2xl">{w.accounts}</h2><p className="mt-1 mb-4">{w.accountsText}</p><ActionForm className="grid gap-4" errors={t.errors} saved={w.saved} action={act(async (f) => { const bad: Record<string, string> = {}; for (const n of Object.keys(NETS)) if (f[n] && !/^[A-Za-z0-9._-]{2,40}$/.test(nameOf(f[n]))) bad[n] = 'handle'; if (Object.keys(bad).length) return { fields: bad }; for (const n of Object.keys(NETS)) { const now = x.links.find((k) => k.net === n)?.handle ?? '', next = nameOf(f[n] ?? ''); if (now !== next) await run('save_link', { provider, net: n, handle: next }); } return null; }, true)}>
      <div className="grid gap-4 sm:grid-cols-2">{(Object.keys(NETS) as Net[]).map((n) => { const k = x.links.find((y) => y.net === n); return <div key={n}><Field name={n} label={NETS[n][0]} ltr initial={k?.handle ?? ''} />{k && <p className="mt-1"><State s={k.status} why={k.why} /></p>}</div>; })}</div><Submit quiet>{w.save}</Submit></ActionForm></section></div>;
}
/** For the staff: see it as a visitor would, then show it or send it back with a reason. */
export function MediaQueue() {
  const { t, locale: l } = useApp(), w = t.wall, act = useAct(), rows = useRead<Media & { net: Net | null; provider: string }>('media_queue', { p_lang: l });
  return <section className="panel p-5 sm:p-7"><h2 className="mb-3 text-2xl">{w.queue}</h2>{rows && (rows.length ? <ul className="grid gap-6">{rows.map((m) => <li key={`${m.id}${m.net}`} className="grid gap-2 border-b border-stone/15 pb-5"><p className="font-medium"><bdi>{m.provider}</bdi></p>{m.data ? <img src={m.data} alt={m.caption} className="max-h-64 w-fit rounded-xl" /> : <a className="link w-fit min-h-11 content-center" href={m.net ? NETS[m.net][1](m.ref!) : clipUrl(m)} target="_blank" rel="noreferrer">{m.net ? `${NETS[m.net][0]}: ${m.ref}` : w.clip}</a>}<p>{m.caption}</p>
    <div className="flex flex-wrap items-start gap-4"><Button run={() => run('decide_media', { media: m.id, p_net: m.net, ok: true, why: null })}>{w.approve}</Button><details><summary className="link min-h-11 cursor-pointer content-center">{w.giveBack}</summary><ActionForm className="mt-2 grid gap-3" errors={t.errors} action={act((f) => run('decide_media', { media: m.id, p_net: m.net, ok: false, why: f.why }))}><Area name="why" label={t.account.reason} /><Submit quiet>{w.giveBack}</Submit></ActionForm></details></div></li>)}</ul> : <p>{w.noQueue}</p>)}</section>;
}
