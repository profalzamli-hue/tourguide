import { Link } from '../router';
import type { Dict } from '../i18n';

export type Destination = { slug: string; name: string; summary: string; elevation_m: number | null; elevation_source: string | null };

/** West (Tihama) is on the left in both languages, as on any map. x, y are percentages; stem is the label height above ground. */
const spots: Record<string, { x: number; y: number; stem: number }> = {
  'rijal-almaa': { x: 11, y: 73, stem: 15 },
  'al-soudah': { x: 30, y: 28, stem: 6 },
  'al-namas': { x: 47, y: 42, stem: 6 },
  tanomah: { x: 61, y: 47, stem: 20 },
  abha: { x: 74, y: 45, stem: 6 },
  'khamis-mushait': { x: 89, y: 50, stem: 14 },
};
const ground = 'M0 88 L4 84 L8 75 L11 73 L14 72 L17 62 L20 58 L23 44 L26 40 L28 31 L30 28 L32 31 L35 40 L38 45 L41 44 L44 45 L47 42 L50 46 L54 52 L57 49 L61 47 L64 51 L68 53 L71 47 L74 45 L77 49 L81 54 L85 51 L89 50 L93 53 L97 52 L100 54';
const far = 'M0 78 L6 64 L12 58 L17 42 L22 34 L25 24 L29 27 L36 20 L42 31 L49 26 L55 36 L63 30 L70 38 L78 32 L86 41 L93 37 L100 44 V100 H0Z';
const mid = 'M0 84 L7 70 L13 66 L18 52 L24 35 L29 30 L34 33 L40 37 L46 33 L52 42 L60 39 L67 46 L75 40 L83 47 L91 44 L100 49 V100 H0Z';

export function MountainProfile({ destinations, selected, t }: { destinations: Destination[]; selected: string; t: Dict }) {
  const at = spots[selected];
  return (
    <div className="relative h-[18.5rem] sm:h-[23rem]" dir="ltr">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <linearGradient id="land" x2="0" y2="1"><stop stopColor="#f3b62f" stopOpacity=".26" /><stop offset=".55" stopColor="#5f938c" stopOpacity=".1" /><stop offset="1" stopColor="#5f938c" stopOpacity="0" /></linearGradient>
          <linearGradient id="ridge" x2="1"><stop stopColor="#b5742a" /><stop offset=".3" stopColor="#f3b62f" /><stop offset="1" stopColor="#c88a2d" /></linearGradient>
        </defs>
        <path d={far} fill="#fff" opacity=".035" /><path d={mid} fill="#fff" opacity=".045" />
        <path d={`${ground} V101 H0Z`} fill="url(#land)" />
        <path d={ground} fill="none" stroke="url(#ridge)" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="path-line" />
        {at && <path d={`M${at.x} ${at.y} V100`} stroke="#ffffff" strokeWidth="1" strokeDasharray="3 5" opacity=".45" vectorEffect="non-scaling-stroke" />}
      </svg>
      <nav aria-label={t.home.chart}>
        <ul>
          {destinations.map((d) => {
            const s = spots[d.slug];
            if (!s) return null;
            return (
              <li key={d.slug} className="absolute" style={{ left: `${s.x}%`, bottom: `${100 - s.y}%` }}>
                <Link to="aseer" params={{ d: d.slug }} dir="auto" aria-current={d.slug === selected ? 'true' : undefined} className="pin">
                  <span className="pin-name">{d.name}</span>
                  <span className="pin-stem" style={{ height: `calc(var(--chart) * ${s.stem / 100})` }} />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="absolute inset-x-4 bottom-3 flex justify-between text-sm text-ivory/80"><span>{t.home.west}</span><span>{t.home.east}</span></div>
    </div>
  );
}
