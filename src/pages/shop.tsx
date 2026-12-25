import { useEffect, useState } from 'react';
import { doorOf, useWhole, type Part } from '../components/tripgift';
import { money } from '../i18n';
import { Link, useApp } from '../router';
import { bag, giftFrom, LEVELS, levelOf, productOf, products, shopText, useBag, withTrip, type Group, type Product } from '../shop';
import './shop.css';

const sar = (n: number, l: 'ar' | 'en') => <bdi>{money(Math.round(n * 100), l)}</bdi>;
const craftUrl = 'https://saudipedia.com/الحرف-اليدوية-في-منطقة-عسير';
function Shot({ name, alt = '', className = '', eager, sizes = '(min-width: 64rem) 20rem, 46vw', big = 900 }: { name: string; alt?: string; className?: string; eager?: boolean; sizes?: string; big?: number }) {
  return <img src={`shop/${name}.webp`} srcSet={`shop/s/${name}.webp 480w, shop/${name}.webp ${big}w`} sizes={sizes} alt={alt} loading={eager ? 'eager' : 'lazy'} className={`block w-full object-cover ${className}`} />;
}
/** The worth of the trip: the real plan when it is whole, otherwise the visitor's own guess. */
function useWorth() { const w = useWhole(), [guess, setGuess] = useState(3000); return { ...w, worth: w.whole ? w.total : guess, guess, setGuess }; }

export function Shop() {
  const { locale: l } = useApp(), s = shopText(l), w = useWorth(), [group, setGroup] = useState<Group | 'all' | 'gifts'>('all');
  const level = levelOf(w.worth), seen = products.filter((p) => group === 'all' || (group === 'gifts' ? !!level && p.price <= level.gift && p.id !== 'passport' : p.group === group));
  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-3 px-3 py-4 sm:gap-4">
      <section className="shop-hero">
        <Shot name="kit" eager big={1536} sizes="(min-width: 84rem) 84rem, 100vw" className="shop-hero-img" /><div aria-hidden className="shop-hero-shade" />
        <div className="shop-hero-text"><h1>{s.title}</h1><p>{s.lead}</p><div className="flex flex-wrap gap-3"><button className="btn btn-lime px-7! text-lg" onClick={() => document.getElementById('goods')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{s.see}</button><Link to="day" className="btn hero-ghost text-lg">{s.plan}</Link></div></div>
      </section>

      <section className="panel-dark grid gap-9 p-5 sm:p-10 lg:grid-cols-[1fr_1.15fr] lg:gap-14" aria-labelledby="whole">
        <div><h2 id="whole" className="text-3xl font-light sm:text-5xl">{s.whole}</h2><p className="mt-3 text-lg">{s.wholeText}</p>
          <ul className="mt-6 grid gap-2">{(['stay', 'ride', 'joy'] as Part[]).map((k) => <li key={k} className="flex min-h-13 items-center gap-3 rounded-2xl bg-white/9 px-4"><span aria-hidden className={`grid size-6 place-items-center rounded-full ${w.has[k] ? 'bg-lime text-stone' : 'border-2 border-ivory/50'}`}>{w.has[k] && <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3.500"><path d="m5 13 4 4L19 7" /></svg>}</span><span className="flex-1 text-lg">{s.parts[k]}</span>{w.has[k] ? <span className="text-ivory/85">{s.have}</span> : <Link to="search" params={{ category: doorOf[k] }} className="grid min-h-11 content-center font-medium underline underline-offset-4">{s.add}<span className="sr-only"> {s.parts[k]}</span></Link>}</li>)}</ul>
          <h3 className="mt-7 text-xl">{s.always}</h3><ul className="mt-2 grid gap-1 text-lg">{s.perks.map((p) => <li key={p} className="shop-tick">{p}</li>)}</ul></div>
        <div className="grid content-start gap-6"><h3 className="text-2xl font-light sm:text-3xl">{s.level}</h3>
          <ol className="shop-levels">{LEVELS.map((v, i) => { const on = level === v; return <li key={v.trip} data-on={on || undefined}><Shot name={['bottle', 'shawl', 'box'][i]} className="aspect-square rounded-2xl" sizes="12rem" /><span className="grid"><span>{s.from} {sar(v.trip, l)}</span><strong className="text-lg">{s.upTo} {sar(v.gift, l)}</strong></span></li>; })}</ol>
          <div className="rounded-[1.4rem] bg-ivory p-5 text-stone" aria-live="polite">
            {w.whole ? <p className="flex flex-wrap items-baseline justify-between gap-2 text-lg">{s.yours}<strong className="font-display text-3xl font-light">{sar(w.worth, l)}</strong></p>
              : <><label className="grid gap-2"><span className="flex flex-wrap items-baseline justify-between gap-2 text-lg">{s.worth}<strong className="font-display text-3xl font-light">{sar(w.guess, l)}</strong></span><input type="range" min={500} max={8000} step={250} value={w.guess} aria-valuetext={money(w.guess * 100, l)} onChange={(e) => w.setGuess(Number(e.target.value))} className="shop-range" /></label></>}
            <p className="mt-3 flex flex-wrap items-center justify-between gap-3">{level ? <><span>{s.upTo} <strong>{sar(level.gift, l)}</strong></span><button className="btn min-h-11! px-5!" onClick={() => { setGroup('gifts'); document.getElementById('goods')?.scrollIntoView(); }}>{s.gifts}</button></> : <span>{s.noGift} {sar(LEVELS[0].trip, l)}</span>}</p>
          </div></div>
      </section>

      <section id="goods" className="pt-6 sm:pt-10" aria-labelledby="goods-title">
        <div className="px-2"><h2 id="goods-title" className="text-3xl font-light sm:text-5xl">{s.gridTitle}</h2><p className="mt-1 max-w-3xl">{s.conceptAll}</p></div>
        <div role="group" aria-label={s.gridTitle} className="mt-5 flex flex-wrap gap-2 px-1">{([...(['all', 'heritage', 'coffee', 'road'] as const), ...(level ? ['gifts' as const] : [])]).map((g) => <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(g)}>{g === 'gifts' ? s.gifts : s.groups[g]}</button>)}</div>
        <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]"><ul className="shop-grid">{seen.map((p) => <li key={p.id}><Card p={p} worth={w.worth} /></li>)}</ul><Bag worth={w.worth} /></div>
      </section>

      <section className="pt-8 sm:pt-14" aria-labelledby="arrive"><div className="mb-5 px-2"><h2 id="arrive" className="text-3xl font-light sm:text-5xl">{s.arrive}</h2><p className="mt-1 text-lg">{s.arriveText}</p></div>
        <ul className="grid gap-3 sm:gap-4 md:grid-cols-3">{s.scenes.map(([img, h, text]) => <li key={img} className="panel overflow-hidden"><Shot name={img} alt={s.concept} big={1300} sizes="(min-width: 48rem) 28rem, 94vw" className="aspect-[3/2]" /><div className="p-5 sm:p-6"><h3 className="text-xl">{h}</h3><p className="mt-1">{text}</p></div></li>)}</ul></section>

      <section className="panel mt-6 p-5 sm:mt-12 sm:p-10" aria-labelledby="ideas"><h2 id="ideas" className="text-3xl font-light sm:text-4xl">{s.ideas}</h2>
        <ul className="mt-6 grid gap-7 md:grid-cols-3 md:gap-8">{s.idea.map(([img, h, text]) => <li key={img} className="grid grid-cols-[7rem_1fr] items-center gap-4 md:block"><Shot name={img} alt={s.concept} className="aspect-square rounded-[1.4rem]" /><div><h3 className="text-xl md:mt-4">{h}</h3><p className="mt-1">{text}</p></div></li>)}</ul></section>
    </div>
  );
}
function Prices({ p, big }: { p: Product; big?: boolean }) {
  const { locale: l } = useApp(), s = shopText(l), trip = withTrip(p);
  return <dl className={`shop-prices ${big ? 'text-lg' : ''}`}><div><dt>{s.price}</dt><dd>{sar(p.price, l)}</dd></div><div className="shop-with"><dt>{s.trip}</dt><dd>{trip ? sar(trip, l) : s.free}</dd></div></dl>;
}
function GiftLine({ p, worth }: { p: Product; worth: number }) {
  const { locale: l } = useApp(), s = shopText(l), from = giftFrom(p), chosen = useBag().gift === p.id;
  if (p.id === 'passport' || !from) return null;
  if (worth < from) return <p className="text-sm text-stone/80">{s.giftWith} {sar(from, l)}</p>;
  return chosen ? <button className="shop-gift" aria-pressed="true" onClick={() => bag.gift()}>{s.picked}</button> : <button className="shop-gift" aria-pressed="false" onClick={() => bag.gift(p.id)}>{s.pick}<span className="sr-only"> {p.name[l]}</span></button>;
}
function Count({ p }: { p: Product }) {
  const { locale: l } = useApp(), s = shopText(l), n = useBag().items[p.id] ?? 0;
  return n ? <span className="flex items-center gap-1" role="group" aria-label={`${s.bagged}: ${p.name[l]}`}><button className="step" aria-label={s.less} onClick={() => bag.put(p.id, n - 1)}>−</button><output className="min-w-9 text-center text-lg font-medium">{n}</output><button className="step" aria-label={s.more} onClick={() => bag.put(p.id, n + 1)}>+</button></span>
    : <button className="btn btn-line min-h-11! w-full px-4!" onClick={() => bag.put(p.id, 1)}>{s.buy}<span className="sr-only"> {p.name[l]}</span></button>;
}
function Card({ p, worth }: { p: Product; worth: number }) {
  const { locale: l } = useApp(), s = shopText(l), chosen = useBag().gift === p.id;
  return <article className="shop-card" data-gift={chosen || undefined}>
    <Link to={`shop/${p.id}`} className="group block"><span className="block overflow-hidden rounded-[1.35rem]"><Shot name={p.id} alt={`${s.concept}: ${p.name[l]}`} className="aspect-square transition-transform duration-500 group-hover:scale-[1.035]" /></span><h3 className="mt-3 px-1 text-lg leading-snug group-hover:underline group-hover:underline-offset-4 sm:text-xl">{p.name[l]}</h3></Link>
    <p className="px-1 text-[.95rem] leading-relaxed">{p.line[l]}</p><Prices p={p} /><div className="mt-auto grid gap-2"><GiftLine p={p} worth={worth} /><Count p={p} /></div>
  </article>;
}
function Bag({ worth }: { worth: number }) {
  const { locale: l } = useApp(), s = shopText(l), b = useBag(), level = levelOf(worth), gift = productOf(b.gift), fits = gift && level && gift.price <= level.gift ? gift : undefined;
  const rows = products.filter((p) => b.items[p.id]).map((p) => ({ p, n: b.items[p.id] })), full = rows.reduce((t, { p, n }) => t + p.price * n, 0) + (fits?.price ?? 0), trip = rows.reduce((t, { p, n }) => t + withTrip(p) * (p.id === 'passport' ? 0 : n) + (p.id === 'passport' ? p.price * (1 - 0.2) * (n - 1) : 0), 0);
  return <aside className="panel p-5 xl:sticky xl:top-[calc(var(--roof)+1rem)]" aria-labelledby="bag"><h2 id="bag" className="text-2xl">{s.bag}</h2>
    {!rows.length && !fits ? <p className="mt-2">{s.bagEmpty}</p> : <>
      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[#edf1c4] p-2.5">{fits ? <><img src={`shop/s/${fits.id}.webp`} alt="" className="size-14 rounded-xl object-cover" /><span className="flex-1"><span className="block text-sm">{s.gift}</span><strong>{fits.name[l]}</strong></span><strong>{s.free}</strong></> : <span className="px-1">{level ? s.noPick : <>{s.noGift} {sar(LEVELS[0].trip, l)}</>}</span>}</div>
      <ul className="divide-y divide-stone/12">{rows.map(({ p, n }) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3"><Link to={`shop/${p.id}`} className="min-w-28 flex-1 font-medium hover:underline hover:underline-offset-4">{p.name[l]}</Link><Count p={p} /></li>)}</ul>
      <dl className="grid gap-1 border-t border-stone/15 pt-3" aria-live="polite"><div className="flex justify-between gap-3"><dt>{s.without}</dt><dd>{sar(full, l)}</dd></div><div className="flex justify-between gap-3 text-xl font-semibold"><dt>{s.withIt}</dt><dd>{sar(trip, l)}</dd></div>{full > trip && <div className="flex justify-between gap-3 text-forest"><dt>{s.save}</dt><dd>{sar(full - trip, l)}</dd></div>}</dl>
      <Link to="day" className="btn btn-lime mt-4 w-full">{s.plan}</Link><p className="mt-2 text-sm">{s.saved}</p><button className="link min-h-11 text-sm" onClick={bag.clear}>{s.clear}</button></>}
  </aside>;
}
export function ShopItem({ id }: { id: string }) {
  const { t, locale: l } = useApp(), s = shopText(l), w = useWorth(), i = products.findIndex((p) => p.id === id), p = products[i], next = products[(i + 1) % products.length];
  useEffect(() => { const timer = setTimeout(() => { document.title = `${p.name[l]} | ${t.title}`; }); return () => clearTimeout(timer); }, [p, l]);
  return <div className="mx-auto max-w-6xl px-3 py-5 sm:py-8"><p className="px-2"><Link to="shop" className="link inline-grid min-h-11 content-center">{s.back}</Link></p>
    <article className="panel mt-2 grid gap-6 p-3 sm:p-5 lg:grid-cols-[1.05fr_1fr] lg:gap-10"><figure><Shot name={p.id} alt={p.name[l]} eager sizes="(min-width: 64rem) 40rem, 94vw" className="aspect-square rounded-[1.4rem]" /><figcaption className="mt-2 px-2 text-sm">{s.concept}</figcaption></figure>
      <div className="grid content-start gap-5 px-2 pb-4 sm:py-4 lg:pe-6"><div><h1 className="text-4xl sm:text-5xl">{p.name[l]}</h1><p className="mt-2 text-xl">{p.line[l]}</p></div><p className="text-lg">{p.story[l]}{p.craft && <> <a className="link text-base" href={craftUrl} target="_blank" rel="noreferrer">{s.craft} ({s.craftSource})</a></>}</p>
        <Prices p={p} big /><p>{s.sellerIs}: <strong>{s.seller}</strong></p><div className="grid max-w-sm gap-2"><GiftLine p={p} worth={w.worth} /><Count p={p} /></div>
        <div><h2 className="text-xl">{s.specs}</h2><ul className="mt-1 grid gap-0.5">{p.specs[l].map((x) => <li key={x} className="shop-tick">{x}</li>)}</ul></div><p className="note note-warm">{s.conceptAll}</p></div></article>
    <Link to={`shop/${next.id}`} className="panel mt-4 grid grid-cols-[5.5rem_1fr] items-center gap-4 p-3 hover:bg-white"><Shot name={next.id} className="aspect-square rounded-2xl" sizes="6rem" /><span><span className="block text-sm">{s.next}</span><span className="font-display text-xl">{next.name[l]}</span></span></Link></div>;
}
