import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Tag } from '../plan';

/* The pieces a study is made of, shared by the studies. No study text here. */
export const SourcesOf = createContext<{ n: number; title: string; url: string; date: string; note: string }[]>([]);
export const DAY = 86_400_000;
export const date = (d: string | number, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { ...o, timeZone: 'UTC' }).format(typeof d === 'string' ? Date.parse(d) : d);
export const fmt = (x: number, digits = 0) => { const s = Math.abs(x).toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits }); return x < 0 && Number(s.replace(/,/g, '')) ? `\u2066\u2212${s}\u2069` : s; };
const read = <T,>(key: string, or: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? '') ?? or; } catch { return or; } };
/** State kept on this device only. */
export function useKept<T>(key: string, or: T) { const [v, set] = useState<T>(() => read(key, or)); return [v, (n: T) => { set(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* this visit only */ } }] as const; }

/** Text with [n] turned into links to the sources. */
export function T({ children }: { children: string }) {
  const sources = useContext(SourcesOf);
  return <>{children.split(/(\[\d+\]|\*\*[^*]+\*\*)/).map((p, i) => { if (p.startsWith('**') && p.length > 4) return <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong>; const s = /^\[\d+\]$/.test(p) && sources.find((x) => `[${x.n}]` === p); return s ? <a key={i} href={s.url} target="_blank" rel="noreferrer" className="st-src" aria-label={`المصدر ${s.n}: ${s.title}`} title={`${s.title}، ${s.date}`}>{s.n}</a> : p; })}</>;
}
const tags: Record<Tag, [string, string]> = { src: ['مصدر', 'M5 12.5l4.500 4.500L19 7.500'], est: ['تقدير منّا', 'M4 14c3-6 5 4 8-1s5 2 8-3'], check: ['يحتاج تحققًا', 'M12 6v7M12 17.500v.5'] };
export const Chip = ({ tag }: { tag: Tag }) => <span className={`st-chip st-chip-${tag}`}><svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d={tags[tag][1]} /></svg>{tags[tag][0]}</span>;
export function Head({ n, title, children }: { n?: string; title: string; children?: ReactNode }) { return <div className="st-head">{n && <span aria-hidden className="st-num">{n}</span>}<div><h2 className="text-3xl font-light sm:text-5xl">{title}</h2>{children && <p className="mt-3 max-w-2xl text-lg">{children}</p>}</div></div>; }
export const H3 = ({ children, note }: { children: ReactNode; note?: ReactNode }) => <div className="st-h3 mt-12 mb-5 max-w-3xl first:mt-0"><h3 className="text-2xl sm:text-3xl">{children}</h3>{note && <p className="mt-1.5">{note}</p>}</div>;
/** A table that becomes a list of cards on a phone. The roles stay, so a screen reader still hears a table. */
export function Table({ label, head, rows, className = '' }: { label: string; head: string[]; rows: ReactNode[][]; className?: string }) {
  return <table role="table" aria-label={label} className={`st-table ${className}`}><thead role="rowgroup"><tr role="row">{head.map((h) => <th key={h} role="columnheader" scope="col">{h}</th>)}</tr></thead><tbody role="rowgroup">{rows.map((r, i) => <tr key={i} role="row">{r.map((c, j) => j ? <td key={j} role="cell" data-label={head[j]}><div>{c}</div></td> : <th key={j} role="rowheader" scope="row">{c}</th>)}</tr>)}</tbody></table>;
}
export function Tick({ id, children }: { id: string; children: ReactNode }) {
  const [on, set] = useKept(`plan-tick-${id}`, false);
  return <label className="st-tick"><input type="checkbox" checked={on} onChange={() => set(!on)} /><span className={on ? 'opacity-75' : ''}>{children}</span></label>;
}

export const Bill = ({ rows, total }: { rows: [string, number][]; total: string }) => <dl className="grid">{rows.map(([l, v]) => <div key={l} className="flex justify-between gap-4 border-t border-stone/15 py-2"><dt>{l}</dt><dd className="tabular-nums whitespace-nowrap">{fmt(v)} ر.س</dd></div>)}<div className="flex justify-between gap-4 border-t-2 border-stone/60 py-2 font-semibold"><dt>{total}</dt><dd className="tabular-nums whitespace-nowrap">{fmt(rows.reduce((a, r) => a + r[1], 0))} ر.س</dd></div></dl>;
/** A number box that lets a figure be cleared and typed again, and keeps it inside its limits. Arabic digits are accepted. */
export function Num({ id, value, min, max, step, onChange }: { id: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const [text, set] = useState<string | null>(null), clamp = (v: number) => Math.min(max, Math.max(min, v));
  return <input id={id} dir="ltr" inputMode="decimal" autoComplete="off" value={text ?? value} onFocus={(e) => e.target.select()} onBlur={() => set(null)}
    onKeyDown={(e) => { const d = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0; if (d) { e.preventDefault(); set(null); onChange(Number(clamp(value + d).toFixed(2))); } }}
    onChange={(e) => { const s = e.target.value.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).replace('٫', '.').replace(/[^\d.]/g, ''); set(s); const v = Number(s); if (s && Number.isFinite(v)) onChange(clamp(v)); }} />;
}

/** Brings the current section's name into the strip by moving the strip alone. scrollIntoView would also move the page, back up to the strip. */
export const useStrip = (at: string) => useEffect(() => { const b = document.querySelector<HTMLElement>('.st-index [aria-current]'), nav = b?.parentElement; if (b && nav) { const x = b.getBoundingClientRect(), n = nav.getBoundingClientRect(); nav.scrollBy({ left: x.left + x.width / 2 - n.left - n.width / 2 }); } }, [at]);
