import type { ReactNode } from 'react';
export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-stone/12">
      {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 py-2.5"><dt className="text-stone/75">{k}</dt><dd className="font-medium break-words"><bdi>{v}</bdi></dd></div>)}
    </dl>
  );
}
export const Narrow = ({ children }: { children: ReactNode }) => <div className="mx-auto w-full max-w-2xl px-4.5 py-8 sm:px-6 sm:py-14">{children}</div>;
