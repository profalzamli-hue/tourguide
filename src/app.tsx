import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { JobForm, Jobs } from './pages/jobs';
import { Aseer, Credits } from './pages/aseer';
import { Choose } from './pages/choose';
import { Invest, InvestForm } from './pages/invest';
import { Studio } from './pages/studio';
import { Bell, Notices } from './pages/trip';
import { changed, run, trying, useDown, useMe, type Me } from './db';
import { dict, type Locale } from './i18n';
import { arrive, href, Link, rememberLocale, RouteCtx, useApp, useRoute } from './router';
import { Gate } from './components/gate';
import { Opening, Wordmark } from './components/logo';
import { Narrow } from './components/ui';
import { Home } from './pages/home';
import { Search } from './pages/search';
import { Experience, Provider } from './pages/detail';
import { Account, Apply, Login, TryBar } from './pages/account';
import { Admin, ProviderReview, Review } from './pages/admin';
import { Trust } from './pages/trust';
import { Add } from './pages/add';
import { Day, DayConfirm } from './pages/day';
import { usePlan } from './day';
import { productOf } from './shop';
import { Checkout, Trip, Trips } from './pages/trips';
import { Work } from './pages/work';
import { ContentReview, RenewalReview } from './pages/review';

const isStaff = (me: Me | null | undefined) => !!me?.roles.some((r) => r === 'admin' || r === 'compliance_officer' || r === 'super_admin');

export const isProvider = (me: Me | null | undefined) => !!me?.roles.some((r) => r === 'guide' || r === 'company_owner' || r === 'company_staff');

const TermsPage = lazy(() => import('./pages/terms'));
const GuidePage = lazy(() => import('./pages/guide').then((m) => ({ default: m.GuidePage })));
const ShopPage = lazy(() => import('./pages/shop').then((m) => ({ default: m.Shop }))), ShopItem = lazy(() => import('./pages/shop').then((m) => ({ default: m.ShopItem })));
/** Loaded only for the project team. */
const StudyPage = lazy(() => import('./pages/study').then((m) => ({ default: m.StudyPage })));
const PlanPage = lazy(() => import('./pages/plan').then((m) => ({ default: m.PlanPage })));
export function App() {
  const route = useRoute();
  const { locale, path, parts } = route;
  const t = dict(locale);
  const first = useRef(true);
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  useEffect(() => rememberLocale(locale), [locale]);
  useEffect(() => {
    if (first.current) { first.current = false; arrive(); return; }
    arrive(); document.getElementById('main')?.focus({ preventScroll: true });
  }, [path]);
  const n0 = t.nav2;
  const titles: Record<string, string> = { '': t.hero.title, search: t.svc.title, day: t.day.title, shop: n0.shop, add: parts[1] === 'gift' ? t.add.gift.title : t.add.photographer.title, guide: t.mag.title, login: t.auth.title, account: t.account.title, apply: t.account.applyTitle, admin: t.admin.title, trips: t.book.trips, checkout: t.book.checkout, trust: t.trust.title, terms: n0.terms, notices: t.trip.notices, aseer: t.nav2.aseer, studio: t.studio.title, choose: t.choose.title, plan: t.gate.title, invest: t.invest.title, credits: t.aseer.credits, jobs: t.nav2.jobs, work: t.work.nav };
  useEffect(() => { document.title = titles[parts[0] ?? ''] ? `${titles[parts[0] ?? '']} | ${t.title}` : t.title; }, [path, locale]);
  return <RouteCtx value={route}><Guard key={path} t={t}><Shell /></Guard></RouteCtx>;
}

class Guard extends Component<{ t: ReturnType<typeof dict>; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() {
    if (!this.state.failed) return this.props.children;
    const b = this.props.t.boot;
    return <Narrow><h1 className="text-4xl">{b.failed}</h1><p className="mt-2 mb-6">{b.failedText}</p><button className="btn" onClick={() => location.reload()}>{b.retry}</button></Narrow>;
  }
}

function Page({ me }: { me: Me | null | undefined }) {
  const { parts: [a, b, c], t } = useApp();
  if (!a) return <Home me={me} />;
  if (a === 'destinations' && b) return <Home me={me} place={b} />;
  if (a === 'search') return <Search />;
  if (a === 'experiences' && b) return <Experience slug={b} />;
  if ((a === 'guides' || a === 'companies') && b) return <Provider slug={b} />;
  if (a === 'trust') return <Trust />;
  if (a === 'terms') return <Suspense fallback={<Narrow><p role="status">{t.loading}</p></Narrow>}><TermsPage /></Suspense>;
  if (a === 'guide') return <Suspense fallback={<Narrow><p role="status">{t.loading}</p></Narrow>}><GuidePage /></Suspense>;
  if (a === 'shop' && (!b || productOf(b))) return <Suspense fallback={<Narrow><p role="status">{t.loading}</p></Narrow>}>{b ? <ShopItem id={b} /> : <ShopPage />}</Suspense>;
  if (a === 'day' && !b) return <Day />;
  if (a === 'add' && (b === 'photographer' || b === 'gift')) return <Add kind={b} />;
  if (a === 'aseer') return <Aseer />;
  if (a === 'studio') return <Studio />;
  if (a === 'invest' && !b) return <Invest />;
  if (a === 'choose') return <Choose />;
  if (a === 'study') return <Suspense fallback={<Narrow><p role="status">{t.loading}</p></Narrow>}><StudyPage /></Suspense>;
  if (a === 'plan') return <Suspense fallback={<Narrow><p role="status">{t.loading}</p></Narrow>}><PlanPage /></Suspense>;
  if (a === 'credits') return <Credits />;
  if (a === 'jobs' && !b) return <Jobs />;
  if (a === 'login') return <Login />;
  if (a === 'account' || a === 'apply' || a === 'admin' || a === 'work' || a === 'trips' || a === 'checkout' || a === 'notices' || (a === 'jobs' && b) || a === 'day' || (a === 'invest' && b === 'request')) {
    if (me === undefined) return <Narrow><p role="status">{t.loading}</p></Narrow>;
    if (me === null) return <Login />;
    if (a === 'trips') return b ? <Trip id={b} /> : <Trips />;
    if (a === 'checkout') return b ? <Checkout id={b} /> : <NotFound />;
    if (a === 'account') return <Account me={me} />;
    if (a === 'notices') return <Notices />;
    if (a === 'invest') return <InvestForm />;
    if (a === 'jobs') return <JobForm me={me} opening={b} />;
    if (a === 'day') return b === 'confirm' ? <DayConfirm /> : <NotFound />;
    if (a === 'apply') return <Apply me={me} />;
    if (a === 'work') return isProvider(me) ? <Work /> : <NotFound />;
    if (isStaff(me)) return b === 'content' && c ? <ContentReview id={c} me={me} /> : b === 'renewals' && c ? <RenewalReview id={c} me={me} /> : b === 'providers' && c ? <ProviderReview id={c} me={me} /> : b ? <Review id={b} me={me} /> : <Admin me={me} />;
  }
  return <NotFound />;
}
export function NotFound() {
  const all = useApp().t, t = all.notFound;
  useEffect(() => { const timer = setTimeout(() => { document.title = `${t.title} | ${all.title}`; }); return () => clearTimeout(timer); }, [t]);
  return <Narrow><h1 className="text-4xl">{t.title}</h1><p className="mt-2 mb-6">{t.text}</p><Link to="" className="btn">{t.home}</Link></Narrow>;
}

function Shell() {
  const { t, locale, path, params, parts } = useApp(), n = t.nav2;
  const me = useMe(), down = useDown(), stops = usePlan().items.length;
  const other: Locale = locale === 'ar' ? 'en' : 'ar', top = useRef<HTMLDivElement>(null);
  // At the top of a page the roof is quiet; once the page moves under it, it turns to paper.
  useEffect(() => { const see = () => top.current?.toggleAttribute('data-over', scrollY > 6); see(); addEventListener('scroll', see, { passive: true }); return () => removeEventListener('scroll', see); }, [path]);
  const main: [string, string][] = [['aseer', n.aseer], ['search', n.services], ['studio', n.studio], ['shop', n.shop], ['jobs', n.jobs]];
  const office: [string, string, string] = isProvider(me) ? ['work', t.work.nav, 'M4 6h16v14H4ZM4 10.5h16M8.500 3.500v4M15.500 3.500v4'] : isStaff(me) ? ['admin', t.nav.admin, 'M4 5h16M4 12h16M4 19h10'] : ['trips', t.nav.trips, 'M5 4h14v16l-3.500-2-3.500 2-3.500-2L5 20ZM9 9h6M9 13h6'];
  const account: [string, string, string] = ['account', t.nav.account, 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8c1-4 4.500-5.500 8-5.500S19 16 20 20'], dayTab: [string, string, string] = ['day', n.day, 'M6 5.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM18 14.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM8 7.500h7a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h7'];
  const tabs: [string, string, string][] = [['', n.home, 'M3.500 19 10 7l3.500 6 2-3L20.500 19Z'], ['search', n.servicesShort, 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.500 15.500 21 21'], dayTab, office, account];
  const on = (p: string) => (p ? parts[0] === p || (p === 'search' && ['experiences', 'guides', 'companies', 'choose', 'add'].includes(parts[0])) || (p === 'jobs' && parts[0] === 'invest') || (p === 'trips' && parts[0] === 'checkout') || (p === 'account' && (parts[0] === 'login' || parts[0] === 'apply')) : !parts[0] || parts[0] === 'destinations');
  const switchTo = async () => { if (me) { await run('set_language', { p_lang: other }); changed(); } };
  const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={d} /></svg>;
  const count = (p: string) => p === 'day' && stops > 0 && <span className="count"><span className="sr-only">: </span>{stops}</span>;
  return (
    <div className="flex min-h-dvh flex-col"><Opening by={t.by} />{trying && <TryBar me={me} />}
      <button className="btn sr-only focus:not-sr-only focus:absolute focus:z-30 focus:m-2" onClick={() => document.getElementById('main')?.focus()}>{t.skip}</button>
      <div ref={top} className="roof"><div aria-hidden className="melt"><i /><i /><i /><i /></div><header className="paper"><div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 py-2 min-[25rem]:px-4 sm:gap-3 sm:px-5">
        <Link to="" data-seat="" className="grid shrink-0 text-brand"><span className="sr-only">{t.title}, {n.home}</span><Wordmark turn={path} className="h-7 w-[7.3rem] sm:h-8 sm:w-[8.3rem]" /><span aria-hidden className="-mt-0.5 text-[.8125rem] leading-tight font-medium text-gold">{t.by}</span></Link>
        <nav aria-label={t.nav.label} className={`hidden gap-0.5 ${locale === 'en' ? 'xl:flex' : 'lg:flex'}`}>{main.map(([p, label]) => <Link key={p} to={p} aria-current={on(p) ? 'page' : undefined} className="top-link">{label}</Link>)}</nav>
        <div className="flex min-w-0 items-center gap-0.5 sm:gap-1.5">
          <span className="trial">{t.trial}</span>
          <nav aria-label={t.nav.account} className="hidden gap-0.5 md:flex">{[dayTab, office, account].map(([p, label, d]) => <Link key={p} to={p} aria-current={on(p) ? 'page' : undefined} title={label} className="top-icon"><Icon d={d} /><span className="sr-only">{label}</span>{count(p)}</Link>)}</nav>
          {me && <Bell />}
          <a href={href(other, path, params)} lang={other} onClick={switchTo} className="grid min-h-11 content-center rounded-full px-2.5 font-medium hover:bg-white/70">{t.otherLang}</a>
        </div>
      </div></header>
      <nav aria-label={t.svc.open} className={`shortcuts ${locale === 'en' ? 'xl:hidden' : 'lg:hidden'}`}>{main.map(([p, label]) => <Link key={p} to={p} aria-label={label} aria-current={on(p) ? 'page' : undefined}>{p === 'search' && locale === 'ar' ? n.servicesShort : label}</Link>)}</nav></div>
      {down && <p role="status" className="bg-danger px-5 py-2 text-center font-medium text-ivory">{t.down}</p>}
      <main id="main" tabIndex={-1} className="flex-1 outline-none"><Page me={me} /></main>
      <Footer />
      <nav aria-label={t.nav.label} className="bar tab-bar fixed inset-x-3 bottom-[calc(.6rem+env(safe-area-inset-bottom))] z-20 grid grid-cols-5 rounded-[1.6rem]! p-1.5 md:hidden">
        {tabs.map(([p, label, d]) => <Link key={p} to={p} aria-current={on(p) ? 'page' : undefined} className="relative grid min-h-13 place-items-center content-center gap-0.5 rounded-[1.2rem] text-xs text-stone/80 aria-[current]:bg-deep aria-[current]:font-semibold aria-[current]:text-ivory"><Icon d={d} /><span>{label}{count(p)}</span></Link>)}
      </nav>
    </div>
  );
}

function Footer() {
  const { t } = useApp(), [gate, setGate] = useState(false), n = t.nav2;
  const links = [['aseer', n.aseer], ['search', n.services], ['day', t.day.title], ['studio', n.studio], ['shop', n.shop], ['jobs', n.jobs], ['invest', t.invest.title], ['guide', t.mag.title], ['trust', t.footer.trust], ['terms', n.terms]] as const;
  return (
    <footer className="px-3 pt-6 pb-28 md:pb-3">{gate && <Gate onClose={() => setGate(false)} />}<div className="panel-dark mx-auto grid max-w-6xl gap-8 px-6 py-9 sm:px-10 md:grid-cols-[1.2fr_1fr]">
      <div><Wordmark className="h-auto w-56 sm:w-72" arrow="#d9b077" /><p className="mt-3 max-w-md font-display text-lg">{t.slogan}</p><p className="mt-1 max-w-md text-sm text-ivory/90">{t.mid.line}</p>
        <div className="mt-6 flex flex-wrap items-center gap-6"><button onClick={() => setGate(true)} aria-label={t.gate.open} className="rounded-xl hover:opacity-90"><img src="sabr-logo.svg" alt="" width="322" height="145" className="h-auto w-32" /></button><span className="grid"><a href="https://sabrconsult.com" target="_blank" rel="noreferrer" className="inline-grid min-h-11 content-center text-sm underline underline-offset-4">{t.footer.site}</a><a href="https://x.com/sabrconsults" target="_blank" rel="noreferrer" className="inline-grid min-h-11 content-center text-sm underline underline-offset-4">{t.footer.x}</a></span></div></div>
      <div><nav aria-label={t.footer.product}><ul className="grid grid-cols-2 gap-x-6">{links.map(([to, label]) => <li key={to}><Link to={to} className="inline-grid min-h-11 content-center underline-offset-4 hover:underline">{label}</Link></li>)}</ul></nav><p className="mt-4 text-sm text-ivory/85">{t.footer.product}</p></div>
    </div></footer>
  );
}
