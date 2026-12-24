import { run, useRead } from '../db';
import { money } from '../i18n';
import { useApp } from '../router';
import { Button, ul } from '../pages/work';
export type Extra = { kind: 'photographer' | 'gift'; price_halalas: number };
const icon = { photographer: 'M4 8h3.500l1.500-2.500h6L16.500 8H20v11H4ZM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7Z', gift: 'M4 9h16v4H4ZM5.500 13v7.500h13V13M12 9v11.500M12 9c-5 0-5.500-5-2.500-5 2 0 2.500 3 2.500 5 0-2 .500-5 2.500-5 3 0 2.500 5-2.500 5Z' };
export const ExtraIcon = ({ kind }: { kind: Extra['kind'] }) => <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-lime text-stone"><svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round"><path d={icon[kind]} /></svg></span>;
/** What was added to a booking. The office can mark each one as done. */
export function TripExtras({ id, office }: { id: string; office?: boolean }) {
  const { t, locale: l } = useApp(), x = t.extras;
  const rows = useRead<Extra & { id: string; hotel: string | null; done_at: Date | null }>('trip_extras', { p_booking: id });
  if (!rows?.length) return null;
  return <section className="mt-8"><h3 className="mb-2 text-xl">{x.title}</h3><ul className={ul}>{rows.map((e) => <li key={e.id} className="flex flex-wrap items-center gap-4 py-3"><ExtraIcon kind={e.kind} /><span className="min-w-40 flex-1"><span className="block font-medium">{x[e.kind].name}</span>{e.hotel && <span className="block">{x.hotel}: <bdi>{e.hotel}</bdi></span>}<span className="text-sm text-stone/80">{e.done_at ? x[e.kind].done : x.waiting}</span></span><bdi className="font-medium">{money(e.price_halalas, l)}</bdi>{office && !e.done_at && <Button run={() => run('finish_extra', { extra: e.id })}>{x[e.kind].mark}</Button>}</li>)}</ul></section>;
}
