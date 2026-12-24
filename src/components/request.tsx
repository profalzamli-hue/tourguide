import { useApp } from '../router';
/** What each kind of service needs to know. Lists wherever a list will do; the one free field asks for a public place only. */
const asks: Record<string, string[]> = {
  car: ['back', 'access'], transfer: ['place', 'access'], stay: ['access'], food: ['diet', 'privacy', 'access'], photographer: ['place', 'output', 'use'], stories: ['language', 'access'], gift: ['place'],
  museum: ['language', 'access'], heritage: ['language', 'access'], market: ['language', 'access'], craft: ['language', 'access'], photo: ['language'], hiking: ['language'], cycling: ['language'], nature: ['language'],
};
export const needsPlace = (category: string) => category === 'gift' || category === 'transfer';
export const goodPlace = (s?: string) => { const n = (s ?? '').trim().length; return n >= 2 && n <= 80; };
export type Request = Record<string, string>;
export function RequestFields({ category, value, onChange, hide = [] }: { category: string; value: Request; onChange: (v: Request) => void; hide?: string[] }) {
  const { t } = useApp(), r = t.req, list = (asks[category] ?? []).filter((k) => !hide.includes(k));
  if (!list.length) return null;
  const set = (k: string, v: string) => { const next = { ...value }; if (v) next[k] = v; else delete next[k]; onChange(next); };
  return <div className="grid gap-3">{list.map((k) => <label key={k} className="grid gap-1 font-medium">{k === 'place' ? <>{r.place[category] ?? r.place.any}<input className="input font-normal" value={value.place ?? ''} maxLength={80} autoComplete="off" required={needsPlace(category)} onChange={(e) => set(k, e.target.value)} /><span className="text-sm font-normal text-stone/80">{r.placeHint}</span></>
    : <>{r.label[k]}<select className="input font-normal" value={value[k] ?? ''} onChange={(e) => set(k, e.target.value)}>{r.options[k].map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select></>}</label>)}</div>;
}
/** The same choices as the provider and the traveller read them later. */
export function RequestSeen({ value, title }: { value?: Request; title?: string }) {
  const { t } = useApp(), r = t.req, rows = Object.entries(value ?? {}).filter(([k]) => r.label[k]);
  if (!rows.length) return null;
  return <section className="mt-7"><h3 className="mb-2 text-xl">{title ?? r.title}</h3><ul className="panel divide-y divide-stone/12 px-5">{rows.map(([k, v]) => <li key={k} className="flex flex-wrap justify-between gap-x-5 py-2.5"><span className="text-stone/80">{r.label[k]}</span><bdi className="font-medium">{r.options[k]?.find(([x]) => x === v)?.[1] ?? v}</bdi></li>)}</ul></section>;
}
