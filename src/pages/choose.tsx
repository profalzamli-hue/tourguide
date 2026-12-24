import { useState } from 'react';
import { ExperienceCard, useExperiences } from '../components/cards';
import { DateInput } from '../components/form';
import { Photo } from '../components/photo';
import { Scene } from '../components/scene';
import { day, num, today } from '../i18n';
import { Link, useApp } from '../router';

const likes: [string, string, string][] = [['hiking', 'ridge', ''], ['cycling', 'valley', ''], ['heritage', 'village', ''], ['photo', 'fog', ''], ['craft', '', 'qatt'], ['food', '', 'souk']];
/** The next given weekday (5 is Friday), from tomorrow on, as the search page writes dates. */
function next(weekday: number) { const d = new Date(`${today()}T12:00:00Z`); do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() !== weekday); return d.toISOString().slice(0, 10); }

/** Three questions in place of nine search fields. The best matches change with every answer. */
export function Choose() {
  const { t, locale: l } = useApp(), c = t.choose, [like, setLike] = useState(''), [party, setParty] = useState('2'), [date, setDate] = useState('');
  const args = { category: like, party, date }, rows = useExperiences(args), others = useExperiences(rows?.length === 0 ? { category: like, party } : { dest: '-' }, 3);
  const pick = 'relative grid cursor-pointer overflow-hidden rounded-2xl has-checked:outline-3 has-checked:outline-offset-2 has-checked:outline-forest has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-copper';
  const days: [string, string][] = [['', c.any], [next(5), c.friday], [next(6), c.saturday]];
  return (
    <div className="mx-auto grid max-w-6xl gap-3 px-3 py-6 sm:gap-4 sm:py-10">
      <header className="px-2 pb-2"><h1 className="text-4xl sm:text-6xl">{c.title}</h1><p className="mt-2 text-lg">{c.lead}</p></header>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-[1.5fr_1fr]">
        <fieldset className="panel p-5 sm:p-7"><legend className="float-start mb-4 w-full font-display text-2xl">{c.like}</legend><div className="clear-both grid grid-cols-2 gap-3 sm:grid-cols-3">
          {likes.map(([k, photo, scene]) => <label key={k} className={`${pick} aspect-[4/3] text-ivory`}><input type="radio" name="like" checked={like === k} onChange={() => setLike(k)} className="absolute inset-0 z-10 size-full cursor-pointer opacity-0" />{photo ? <Photo name={photo} plain className="absolute inset-0 h-full" /> : <Scene kind={scene} className="absolute inset-0 h-full" />}<span aria-hidden className="absolute inset-0 bg-linear-to-t from-[#10180a]/90 to-[#10180a]/10" /><span className="relative self-end p-3 font-display text-lg">{t.categories[k]}</span></label>)}
        </div><label className="choice mt-4 cursor-pointer"><input type="radio" name="like" checked={!like} onChange={() => setLike('')} />{c.surprise}</label></fieldset>
        <div className="grid content-start gap-3 sm:gap-4">
          <fieldset className="panel p-5 sm:p-7"><legend className="float-start mb-3 w-full font-display text-2xl">{c.who}</legend><div className="clear-both flex flex-wrap gap-2">{c.parties.map(([n, name]) => <label key={n} className="choice cursor-pointer"><input type="radio" name="party" checked={party === n} onChange={() => setParty(n)} />{name}</label>)}</div></fieldset>
          <fieldset className="panel p-5 sm:p-7"><legend className="float-start mb-3 w-full font-display text-2xl">{c.when}</legend><div className="clear-both flex flex-wrap gap-2">{days.map(([d, name]) => <label key={name} className="choice cursor-pointer"><input type="radio" name="when" checked={date === d} onChange={() => setDate(d)} />{name}</label>)}</div>
            <label className="mt-4 grid gap-1 font-medium">{c.other}<DateInput min={today()} value={date} onChange={(e) => setDate(e.target.value)} /></label></fieldset>
        </div>
      </div>
      <section aria-live="polite" className="pt-4"><div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-2"><h2 className="text-2xl sm:text-3xl">{!rows ? t.loading : rows.length ? `${c.found}: ${num(rows.length)}` : others?.length ? `${c.none} ${day(date, l)}. ${c.near}` : t.search.none}</h2>{!!rows?.length && <Link to="search" params={{ category: like || undefined, party, date: date || undefined }} className="link inline-grid min-h-11 content-center">{c.refine}</Link>}</div>
        <div className="grid-cards">{(rows?.length ? rows.slice(0, 3) : others ?? []).map((e) => <ExperienceCard key={e.id} e={e} />)}</div></section>
    </div>
  );
}
