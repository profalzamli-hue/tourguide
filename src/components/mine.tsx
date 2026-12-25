import { Link, useApp } from '../router';
/** What is still a plan and what is booked are two halves of one trip. */
export function MineTabs({ at }: { at: 'day' | 'trips' }) {
  const u = useApp().t.ui;
  return <nav aria-label={u.mineLabel} className="tabs mb-6">{([['trips', u.booked], ['day', u.plan]] as const).map(([to, name]) => <Link key={to} to={to} aria-current={to === at ? 'page' : undefined}>{name}</Link>)}</nav>;
}
export function PartnerTabs({ at }: { at: 'jobs' | 'invest' }) {
  const u = useApp().t.ui;
  return <nav aria-label={u.partnerLabel} className="tabs mb-6">{([['jobs', u.partnerTabs.work], ['invest', u.partnerTabs.invest]] as const).map(([to, name]) => <Link key={to} to={to} aria-current={to === at ? 'page' : undefined}>{name}</Link>)}</nav>;
}
