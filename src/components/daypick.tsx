import { useState } from 'react';
import { today } from '../i18n';
import { useApp } from '../router';
import { nextDay } from '../unit';
import { DateInput } from './form';
/** The days people ask for most are one tap away; any other day opens the calendar. */
export function DayPick({ value, set }: { value: string; set: (v: string) => void }) {
  const u = useApp().t.ui, now = today(), after = (n: number) => { const d = new Date(`${now}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const near = [now, after(1), nextDay(now, 5, 2)], known = near.includes(value), [open, setOpen] = useState(!!value && !known);
  return <div className="grid gap-2"><div role="group" aria-label={u.whenLabel} className="days flex flex-wrap gap-2">
    <button type="button" className="chip" aria-pressed={!value && !open} onClick={() => { setOpen(false); set(''); }}>{u.anyDay}</button>
    {near.map((d, i) => <button key={d} type="button" className="chip" aria-pressed={value === d && !open} onClick={() => { setOpen(false); set(d); }}>{u.days[i]}</button>)}
    <button type="button" className="chip" aria-pressed={open} onClick={() => setOpen(true)}>{u.other}</button></div>
    {open && <DateInput name="date" min={now} value={value} aria-label={u.other} onChange={(e) => set(e.target.value)} />}</div>;
}
