import { formError } from '../signals';
import { createContext, useActionState, useContext, useState, type ChangeEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { useApp } from '../router';
export type State = { error?: string; detail?: string; ok?: boolean; fields?: Record<string, string>; values?: Record<string, string | string[]> };

type Ctx = State & { t: Record<string, string>; pending: boolean };
const FormCtx = createContext<Ctx>({ t: {}, pending: false });

export function ActionForm({ action, errors, saved, children, className }: {
  action: (s: State, f: FormData) => Promise<State>; errors: Record<string, string>; saved?: string; children: ReactNode; className?: string;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <FormCtx value={{ ...state, t: errors, pending }}>
      <form action={run} noValidate className={className ?? 'grid gap-5'}>
        {state.error && <p role="alert" className="note note-bad text-danger">{errors[state.error] ?? errors.unexpected} {state.detail && <bdi>{state.detail}</bdi>}</p>}
        {state.ok && saved && <p role="status" className="note">{saved}</p>}
        {children}
      </form>
    </FormCtx>
  );
}

/** A date field that looks the same everywhere: our own hint while it is empty, our own calendar sign, and the device's own picker. */
export function DateInput({ hint, onChange, ...rest }: InputHTMLAttributes<HTMLInputElement> & { hint?: string }) {
  const { t } = useApp(), [typed, setTyped] = useState(String(rest.defaultValue ?? '')), empty = !(rest.value ?? typed);
  return <span className="date relative block"><input {...rest} type="date" data-empty={empty || undefined} onChange={(e: ChangeEvent<HTMLInputElement>) => { setTyped(e.target.value); onChange?.(e); }} className="input" />
    {empty && <span aria-hidden className="date-hint pointer-events-none absolute inset-y-0 start-0 grid content-center ps-3.5 font-normal text-stone/80">{hint ?? t.pickDate}</span>}
    <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute inset-y-0 end-3.5 my-auto size-5" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6.500h16V20H4ZM4 11h16M8.500 4v4M15.500 4v4" /></svg></span>;
}

type Base = { name: string; label: string; hint?: string; initial?: string };
function useField(name: string, initial = '') {
  const f = useContext(FormCtx);
  const code = f.fields?.[name];
  return { value: (f.values?.[name] as string | undefined) ?? initial, error: code && (f.t[code] ?? f.t.invalid) };
}
function Wrap({ name, label, hint, error, children }: Omit<Base, 'initial'> & { error?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={name} className="font-medium">{label}</label>
      {children}
      {hint && <p id={`${name}-hint`} className="text-sm text-stone/75">{hint}</p>}
      {error && <p id={`${name}-error`} className="text-sm text-danger">{error}</p>}
    </div>
  );
}
const describe = (name: string, hint?: string, error?: string) =>
  ({ 'aria-invalid': error ? true : undefined, 'aria-describedby': [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(' ') || undefined });

/** Bilingual fields keep their own direction whatever the page language. */
const textDir = (name: string) => (name.endsWith('_ar') ? 'rtl' : name.endsWith('_en') ? 'ltr' : undefined);
export function Field({ name, label, hint, initial, ltr, ...rest }: Base & { ltr?: boolean; type?: string; step?: string; autoComplete?: string; inputMode?: 'numeric' | 'email'; min?: string }) {
  const { value, error } = useField(name, initial);
  return (
    <Wrap {...{ name, label, hint, error }}>
      {rest.type === 'date' ? <DateInput id={name} name={name} defaultValue={value} min={rest.min} {...describe(name, hint, error)} />
        : <input id={name} name={name} defaultValue={value} className="input" dir={ltr ? 'ltr' : textDir(name)} {...describe(name, hint, error)} {...rest} />}
    </Wrap>
  );
}
export function Area({ name, label, hint, initial }: Base) {
  const { value, error } = useField(name, initial);
  return <Wrap {...{ name, label, hint, error }}><textarea dir={textDir(name)} id={name} name={name} rows={4} defaultValue={value} className="input" {...describe(name, hint, error)} /></Wrap>;
}
export function Select({ name, label, hint, initial, options }: Base & { options: [string, string][] }) {
  const { value, error } = useField(name, initial);
  return (
    <Wrap {...{ name, label, hint, error }}>
      <select key={value} id={name} name={name} defaultValue={value} className="input" {...describe(name, hint, error)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Wrap>
  );
}
export function Choices({ name, label, options, type, initial = [] }: { name: string; label: string; options: [string, string][]; type: 'checkbox' | 'radio'; initial?: string[] }) {
  const f = useContext(FormCtx);
  const { error } = useField(name);
  const chosen = f.values ? ([] as string[]).concat(f.values[name] ?? []) : initial;
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-2 font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, l]) => (
          <label key={v + chosen.join()} className="choice">
            <input type={type} name={name} value={v} defaultChecked={chosen.includes(v)} className="size-4 accent-forest" />{l}
          </label>
        ))}
      </div>
      {error && <p id={`${name}-error`} className="mt-1.5 text-sm text-danger">{error}</p>}
    </fieldset>
  );
}
/** One statement the person has to agree to. */
export function Tick({ name, label }: { name: string; label: string }) {
  const { value, error } = useField(name);
  return <div><label className="flex cursor-pointer items-start gap-3"><input key={String(value)} type="checkbox" name={name} value="yes" defaultChecked={value === 'yes'} className="mt-1.5 size-5 shrink-0 accent-forest" aria-describedby={error ? `${name}-error` : undefined} /><span>{label}</span></label>{error && <p id={`${name}-error`} className="mt-1.5 text-sm text-danger">{error}</p>}</div>;
}
export function Submit({ children, quiet }: { children: ReactNode; quiet?: boolean }) {
  const { pending } = useContext(FormCtx);
  return <button className={`btn justify-self-start ${quiet ? 'btn-line' : ''}`} aria-disabled={pending} disabled={pending}>{children}</button>;
}

/** Reads a form into values, keeping what was typed for the next render. */
export function read(form: FormData) {
  const values: Record<string, string | string[]> = {};
  for (const k of new Set(form.keys())) values[k] = ['languages', 'specialties', 'weekdays', 'items', 'places', 'fit'].includes(k) ? form.getAll(k).map(String) : String(form.get(k)).trim();
  return values;
}
/** Turns errors raised by the database rules into messages; anything unknown is logged and kept generic. */
export function failure(e: unknown, values: State['values'], known: Record<string, string>): State {
  const [m, ar, en] = String((e as Error)?.message ?? '').split('|'); // some rules name what they clashed with
  if (m.includes('one_open_application')) return { error: 'already_open', values };
  const code = Object.keys(known).find((k) => m === k || m.endsWith(`: ${k}`));
  if (!code) console.error(e);
  formError(code ?? 'unexpected');
  return { error: code ?? 'unexpected', detail: document.documentElement.lang === 'ar' ? ar : en, values };
}
