import { useApp } from '../router';
/** Who runs the service, by name, wherever something is offered. */
export function RunBy({ e, className = '' }: { e: { provider: string; provider_licence?: string; category: string }; className?: string }) {
  const { t, locale: l } = useApp(), m = t.mid;
  if (!e.provider) return null; // on the provider’s own page
  return <span className={className}>{['car', 'transfer', 'stay', 'photographer', 'gift'].includes(e.category) ? m.gives : m.runs} <bdi>{e.provider}</bdi>{e.provider_licence && <>{l === 'ar' ? '، ' : ', '}{m.licence} <bdi>{e.provider_licence}</bdi></>}</span>;
}
/** The visitor chooses, the partner runs it, the platform connects them. “You” is whoever the page speaks to. */
export function Roles({ to = 'visitor' }: { to?: 'visitor' | 'partner' | 'investor' }) {
  const m = useApp().t.mid, id = 'who', [, them, us] = m.roles;
  const rows = to === 'visitor' ? m.roles : [m.guest, to === 'partner' ? m.you : them, us], lead = { visitor: m.line, partner: m.partner, investor: m.invest }[to];
  return <section className="panel p-6 sm:p-10" aria-labelledby={id}>
    <h2 id={id} className="text-3xl font-light sm:text-5xl">{m.title}</h2><p className="mt-2 max-w-3xl text-lg">{lead}</p>
    <ul className="mt-7 grid gap-x-10 divide-stone/15 max-md:divide-y md:grid-cols-3">{rows.map(([who, verb, does]) => <li key={who} className="max-md:py-5 max-md:first:pt-0"><h3 className="text-base font-medium text-stone/80">{who}</h3><p className="font-display text-3xl leading-snug font-light text-brand sm:text-4xl">{verb}</p><ul className="mt-3 grid gap-1.5">{does.map((x) => <li key={x}>{x}</li>)}</ul></li>)}</ul>
    <p className="mt-6 border-t border-stone/15 pt-4">{m.still}</p>
  </section>;
}
