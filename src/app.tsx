import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { JobForm, Jobs } from './pages/jobs';
import { Aseer, Credits } from './pages/aseer';
import { Choose } from './pages/choose';
import { Invest, InvestForm } from './pages/invest';
import { Studio } from './pages/studio';
import { Bell, Notices } from './pages/trip';
import { changed, run, shared, useDown, useMe, type Me } from './db';
import { dict, type Locale } from './i18n';
import { href, Link, rememberLocale, RouteCtx, useApp, useRoute } from './router';
import { Gate } from './components/gate';
import { Wordmark } from './components/logo';
import { Narrow } from './components/ui';
import { Home } from './pages/home';
import { Search } from './pages/search';
import { Experience, Provider } from './pages/detail';
import { Account, Apply, Login } from './pages/account';
import { Admin, ProviderReview, Review } from './pages/admin';
import { Trust } from './pages/trust';
import { Checkout, Trip, Trips } from './pages/trips';
import { Work } from './pages/work';
import { ContentReview, RenewalReview } from './pages/review';

const isStaff = (me: Me | null | undefined) => !!me?.roles.some((r) => r === 'admin' || r === 'compliance_officer' || r === 'super_admin');

export const isProvider = (me: Me | null | undefined) => !!me?.roles.some((r) => r === 'guide' || r === 'company_owner' || r === 'company_staff');

/** Loaded only for the project team. */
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
    if (first.current) { first.current = false; return; }
    scrollTo(0, 0); document.getElementById('main')?.focus({ preventScroll: true });
  }, [path]);
  const titles: Record<string, string> = { search: t.search.title, login: t.auth.title, account: t.account.title, apply: t.account.applyTitle, admin: t.admin.title, trips: t.book.trips, checkout: t.book.checkout, trust: t.trust.title, notices: t.trip.notices, aseer: t.aseer.title, studio: t.studio.title, choose: t.choose.title, plan: t.gate.title, invest: t.invest.title, credits: t.aseer.credits, jobs: t.jobs.title, work: t.work.nav };
  useEffect(() => { document.title = titles[parts[0]] ? `${titles[parts[0]]} | ${t.brand}` : `${t.brand} | ${t.tagline}`; }, [path, locale]);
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
  if (a === 'aseer') return <Aseer />;
  if (a === 'studio') return <Studio />;
  if (a === 'invest' && !b) return <Invest />;
  if (a === 'choose') return <Choose />;
  if (a === 'plan') return <Suspense fallback={<Narrow><p role="status">{t.loading}</p></Narrow>}><PlanPage /></Suspense>;
  if (a === 'credits') return <Credits />;
  if (a === 'jobs' && !b) return <Jobs />;
  if (a === 'login') return <Login />;
  if (a === 'account' || a === 'apply' || a === 'admin' || a === 'work' || a === 'trips' || a === 'checkout' || a === 'notices' || (a === 'jobs' && b === 'support') || (a === 'invest' && b === 'request')) {
    if (me === undefined) return <Narrow><p role="status">{t.loading}</p></Narrow>;
    if (me === null) return <Login />;
    if (a === 'trips') return b ? <Trip id={b} /> : <Trips />;
    if (a === 'checkout') return b ? <Checkout id={b} /> : <NotFound />;
    if (a === 'account') return <Account me={me} />;
    if (a === 'notices') return <Notices />;
    if (a === 'invest') return <InvestForm />;
    if (a === 'jobs') return <JobForm me={me} />;
    if (a === 'apply') return <Apply me={me} />;
    if (a === 'work') return isProvider(me) ? <Work /> : <NotFound />;
    if (isStaff(me)) return b === 'content' && c ? <ContentReview id={c} me={me} /> : b === 'renewals' && c ? <RenewalReview id={c} me={me} /> : b === 'providers' && c ? <ProviderReview id={c} me={me} /> : b ? <Review id={b} me={me} /> : <Admin me={me} />;
  }
  return <NotFound />;
}
export function NotFound() {
  const t = useApp().t.notFound;
  return <Narrow><h1 className="text-4xl">{t.title}</h1><p className="mt-2 mb-6">{t.text}</p><Link to="" className="btn">{t.home}</Link></Narrow>;
}

function Shell() {
  const { t, locale, path, params, parts } = useApp();
  const me = useMe();
  const down = useDown();
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  const items: [string, string, string][] = [
    ['', t.nav.explore, 'M2 19 9 6l4 7 2.5-4L22 19Z'],
    ['search', t.nav.search, 'M10.5 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.500 15.500 21 21'],
    isProvider(me) ? ['work', t.work.nav, 'M4 6h16v14H4ZM4 10.5h16M8.500 3.500v4M15.500 3.500v4'] : isStaff(me) ? ['admin', t.nav.admin, 'M4 5h16M4 12h16M4 19h10'] : ['trips', t.nav.trips, 'M5 4h14v16l-3.500-2-3.500 2-3.500-2L5 20ZM9 9h6M9 13h6'],
    ['account', t.nav.account, 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8c1-4 4.500-5.500 8-5.500S19 16 20 20'],
  ];
  const on = (p: string) => (p ? parts[0] === p || (p === 'trips' && parts[0] === 'checkout') || (p === 'account' && (parts[0] === 'login' || parts[0] === 'apply')) : !parts[0] || parts[0] === 'destinations');
  const switchTo = async () => { if (me) { await run('set_language', { p_lang: other }); changed(); } };
  return (
    <div className="flex min-h-dvh flex-col">
      <button className="btn sr-only focus:not-sr-only focus:absolute focus:z-30 focus:m-2" onClick={() => document.getElementById('main')?.focus()}>{t.skip}</button>
      <p className="px-5 pt-2 pb-1 text-center text-sm">{shared ? t.demoShared : t.demo}</p>
      {down && <p role="status" className="bg-danger px-5 py-2 text-center font-medium text-ivory">{t.down}</p>}
      <div className="sticky top-2 z-20 px-3"><header className="bar mx-auto flex w-full max-w-6xl items-center justify-between gap-2 ps-5 pe-3 py-1.5 sm:gap-3">
        <Link to="" className="flex min-h-11 items-center gap-3 text-brand"><span className="sr-only">{t.brand}</span><Wordmark className="h-8 w-[8.3rem] shrink-0 translate-y-0.5" /><span className="text-sm font-medium whitespace-nowrap text-gold max-[23rem]:hidden">{t.by}</span></Link>
        <div className="flex items-center gap-2 md:gap-6">
          <nav aria-label={t.nav.label} className="hidden gap-1 md:flex">
            {items.map(([p, label]) => <Link key={p} to={p} aria-current={on(p) ? 'page' : undefined} className="grid min-h-11 content-center rounded-full px-4 hover:bg-white aria-[current]:bg-deep aria-[current]:font-semibold aria-[current]:text-ivory">{label}</Link>)}
          </nav>
          {me && <Bell />}
          <a href={href(other, path, params)} lang={other} onClick={switchTo} className="grid min-h-11 content-center rounded-full px-3 hover:bg-white">{t.otherLang}</a>
        </div>
      </header></div>
      <main id="main" tabIndex={-1} className="flex-1 outline-none"><Page me={me} /></main>
      <Footer />
      <nav aria-label={t.nav.label} className="bar tab-bar fixed inset-x-3 bottom-[calc(.6rem+env(safe-area-inset-bottom))] z-20 grid grid-cols-4 rounded-[1.6rem]! p-1.5 md:hidden">
        {items.map(([p, label, d]) => (
          <Link key={p} to={p} aria-current={on(p) ? 'page' : undefined} className="grid min-h-13 place-items-center content-center gap-0.5 rounded-[1.2rem] text-xs text-stone/80 aria-[current]:bg-deep aria-[current]:font-semibold aria-[current]:text-ivory">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={d} /></svg>{label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function Footer() {
  const { t } = useApp(), [gate, setGate] = useState(false);
  return (
    <footer className="px-3 pb-24 md:pb-3">{gate && <Gate onClose={() => setGate(false)} />}<div className="panel-dark mx-auto max-w-6xl">
      <div className="px-6 pt-9"><Wordmark className="h-auto w-56 sm:w-72" arrow="#d9b077" /><p className="mt-3 font-display text-lg">{t.slogan}</p></div>
      <div className="grid items-center gap-6 px-6 py-8 sm:grid-cols-[auto_1fr_auto] sm:gap-10">
        <div className="grid justify-items-start"><button onClick={() => setGate(true)} aria-label={t.gate.open} className="rounded-xl hover:opacity-90"><img src="sabr-logo.svg" alt="" width="322" height="145" className="h-auto w-36" /></button><a href="https://sabrconsult.com" target="_blank" rel="noreferrer" className="inline-grid min-h-11 content-center text-sm underline underline-offset-4">{t.footer.site}</a></div>
        <div className="grid max-w-md gap-1"><p>{t.footer.product}</p><p className="flex flex-wrap gap-x-5">{([['aseer', t.aseer.open], ['studio', t.studio.title], ['jobs', t.jobs.nav], ['trust', t.footer.trust]] as const).map(([to, label]) => <Link key={to} to={to} className="inline-grid min-h-11 content-center underline underline-offset-4">{label}</Link>)}</p></div>
        <a href="https://x.com/sabrconsults" target="_blank" rel="noreferrer" aria-label={t.footer.x} className="grid size-12 place-items-center rounded-full border border-ivory/40 hover:border-ivory">
          <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden><path d="M18.244 2.250h3.308l-7.227 8.260 8.502 11.240H16.170l-5.214-6.817L4.990 21.750H1.680l7.730-8.835L1.254 2.250H8.080l4.713 6.231zm-1.161 17.520h1.833L7.084 4.126H5.117z" /></svg>
        </a>
      </div></div>
    </footer>
  );
}
