import type { ReactNode } from 'react';
export function Mark({ className = 'size-7' }: { className?: string }) {
  return <svg viewBox="0 0 32 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="miter" aria-hidden><path d="M2 22 11 4l9 18M12 22l9-18 9 18" /></svg>;
}
export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-stone/12">
      {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 py-2.5"><dt className="text-stone/75">{k}</dt><dd className="font-medium break-words"><bdi>{v}</bdi></dd></div>)}
    </dl>
  );
}
export const Narrow = ({ children }: { children: ReactNode }) => <div className="mx-auto w-full max-w-2xl px-3 py-5 sm:py-10"><div className="panel px-5 py-8 sm:px-10 sm:py-11">{children}</div></div>;
