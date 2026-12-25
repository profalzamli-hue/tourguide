import { useApp } from '../router';
/** The red oval: this is applied as a proposal, and the owner or the lawyer has not approved it yet. */
export const Pending = ({ className = '' }: { className?: string }) => <span className={`pending ${className}`}>{useApp().t.pending.label}</span>;
/** The decisions of the study, each with the value proposed for it. */
export function Decisions({ only }: { only?: string[] }) {
  const p = useApp().t.pending, rows = Object.entries(p.rows).filter(([k]) => !only || only.includes(k));
  return <section aria-labelledby="decisions"><h2 id="decisions" className="text-2xl">{p.title}</h2><p className="mt-1">{p.text}</p><dl className="mt-3 divide-y divide-stone/15 border-y border-stone/15">{rows.map(([k, [name, value]]) => <div key={k} className="py-4"><dt className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">{name}<Pending /></dt><dd className="mt-1">{value}</dd></div>)}</dl></section>;
}
