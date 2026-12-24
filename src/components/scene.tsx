/** Original drawings of the region's landscape and architecture. They stand in until licensed photographs are available. */
const c = { sky: '#dbe9ee', pale: '#f7eed2', mist: '#a3b884', forest: '#4d6d22', deep: '#26390f', copper: '#c08a48', stone: '#5b5145', dark: '#3b352d', white: '#faf8f3' };
const Ridges = () => <><path d="M0 120 L50 84 L96 104 L150 60 L206 98 L262 70 L320 104 L400 66 V260 H0Z" fill={c.mist} opacity=".4" /><path d="M0 156 L64 120 L120 142 L190 104 L250 144 L318 116 L400 146 V260 H0Z" fill={c.mist} opacity=".75" /></>;
function Tower({ x, w, h, y }: { x: number; w: number; h: number; y: number }) {
  const lean = w * 0.09, top = y - h, floors = Math.round(h / 34);
  return (
    <g>
      <path d={`M${x} ${y} L${x + lean} ${top} H${x + w - lean} L${x + w} ${y}Z`} fill={x % 2 ? c.stone : '#6b6052'} />
      {Array.from({ length: floors * 3 }, (_, i) => <path key={i} d={`M${x + lean} ${top + 8 + i * 11.3} H${x + w - lean}`} stroke={c.dark} strokeWidth="1.5" opacity=".55" />)}
      <path d={`M${x + lean - 1} ${top} h${(w - lean * 2) / 5} v-7 h${(w - lean * 2) / 5} v7 h${(w - lean * 2) / 5} v-7 h${(w - lean * 2) / 5} v7 h${(w - lean * 2) / 5}`} fill={c.white} stroke={c.white} strokeWidth="3" />
      {Array.from({ length: floors }, (_, f) => [0.28, 0.62].map((k) => <rect key={`${f}${k}`} x={x + w * k - 2} y={top + 14 + f * 34} width={w * 0.14} height="13" fill={c.deep} stroke={c.white} strokeWidth="3" />))}
    </g>
  );
}
function Juniper({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-3 0 C-5 -20 4 -28 0 -48 L6 -48 C9 -28 2 -18 5 0Z" fill={c.dark} />{[[-20, -42, 20, 13], [16, -48, 22, 14], [-6, -64, 24, 15], [10, -78, 15, 10]].map(([cx, cy, rx, ry]) => <ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} fill={c.deep} />)}{[[-24, -46, 13, 5], [14, -53, 14, 5], [-8, -70, 15, 5]].map(([cx, cy, rx, ry]) => <ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} fill="#76943a" />)}</g>;
}
function Qatt() {
  const pal = ['#17493d', '#b3402a', '#d9a441', c.white, '#1f5c7a'];
  const tri = (y: number, h: number, a: string, b: string, n = 10) => <g><rect y={y} width="400" height={h} fill={a} />{Array.from({ length: n }, (_, i) => <path key={i} d={`M${(i * 400) / n} ${y + h} L${((i + 0.5) * 400) / n} ${y} L${((i + 1) * 400) / n} ${y + h}Z`} fill={b} />)}</g>;
  return (
    <g>
      <rect width="400" height="260" fill={c.white} />
      {tri(10, 30, pal[2], pal[0], 14)}
      <rect y="44" width="400" height="7" fill={pal[1]} /><rect y="55" width="400" height="4" fill={pal[0]} />
      {Array.from({ length: 6 }, (_, i) => { const x = i * 80 - 40; return <g key={i} transform={`translate(${x + 40} 122)`}><path d="M0 -54 L38 0 L0 54 L-38 0Z" fill={pal[i % 2 ? 1 : 0]} /><path d="M0 -36 L25 0 L0 36 L-25 0Z" fill={pal[2]} /><path d="M0 -20 L14 0 L0 20 L-14 0Z" fill={pal[i % 2 ? 4 : 1]} /></g>; })}
      <rect y="185" width="400" height="4" fill={pal[0]} /><rect y="193" width="400" height="7" fill={pal[1]} />
      {tri(204, 24, pal[0], pal[2], 20)}{tri(232, 28, pal[1], pal[4], 14)}
    </g>
  );
}
const band = (y: number, h = 16) => <g><rect y={y} width="400" height={h} fill="#f6efdc" />{Array.from({ length: 20 }, (_, i) => <path key={i} d={`M${i * 20} ${y + h} L${i * 20 + 10} ${y} L${i * 20 + 20} ${y + h}Z`} fill={['#17493d', '#b3402a', '#d9a441', '#1f5c7a'][i % 4]} />)}</g>;
/** An Asiri dinner from above: hanith on rice, areeka with honey and dates, coffee. */
function Dinner() {
  const ring = (n: number, r: number, cx: number, cy: number, f: (x: number, y: number, a: number, i: number) => React.ReactNode) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283; return f(cx + r * Math.cos(a), cy + r * Math.sin(a), (a * 180) / 3.1416, i); });
  return <g><rect width="400" height="260" fill="#5a2c1c" />{band(0, 13)}<rect y="13" width="400" height="4" fill="#d9a441" />{band(247, 13)}<rect y="243" width="400" height="4" fill="#d9a441" />
    <ellipse cx="203" cy="138" rx="77" ry="76" fill="#2c140b" opacity=".5" /><circle cx="200" cy="130" r="76" fill="#c08a48" /><circle cx="200" cy="130" r="70" fill="#dba963" /><circle cx="200" cy="130" r="63" fill="#f4e7c3" />
    {ring(46, 55, 200, 130, (x, y, a, i) => <ellipse key={i} cx={x + (i % 3) * 2 - 2} cy={y} rx="5" ry="2" fill="#e8cf8c" transform={`rotate(${a + i * 31} ${x} ${y})`} />)}{ring(26, 42, 200, 130, (x, y, a, i) => <ellipse key={i} cx={x} cy={y} rx="4.500" ry="1.800" fill={i % 4 ? '#f0dca4' : '#d9942f'} transform={`rotate(${a * 2 + i * 17} ${x} ${y})`} />)}
    <path d="M166 124c2-20 24-27 38-23s34 6 31 25-18 34-37 33-34-16-32-35Z" fill="#7a3a1c" /><path d="M172 122c4-13 19-18 31-14s24 7 23 15-12 12-26 10-26 2-28-11Z" fill="#a55a2b" /><path d="M181 117c8-6 18-6 24-2M208 141c8 0 14-4 16-9M178 137c6 7 14 9 21 9" stroke="#d99a5a" strokeWidth="3" strokeLinecap="round" fill="none" /><path d="M160 134l-13 9M238 118l15-7" stroke="#f3e6d2" strokeWidth="6" strokeLinecap="round" />
    {ring(9, 53, 200, 130, (x, y, a, i) => <path key={i} d="M0 0c4-5 10-5 13 0-3 5-9 5-13 0Z" fill="#5f7f2c" transform={`translate(${x} ${y}) rotate(${a})`} />)}
    <circle cx="78" cy="84" r="36" fill="#8d5a2c" /><circle cx="78" cy="84" r="31" fill="#d8a964" /><circle cx="78" cy="84" r="13" fill="#d98a1c" /><path d="M70 80c4-5 11-5 14-1" stroke="#f8d27a" strokeWidth="3" fill="none" strokeLinecap="round" />{ring(10, 23, 78, 84, (x, y, a, i) => <ellipse key={i} cx={x} cy={y} rx="5" ry="3" fill="#4a2010" transform={`rotate(${a} ${x} ${y})`} />)}
    <circle cx="322" cy="88" r="22" fill="#f7f1e2" /><circle cx="322" cy="88" r="16" fill="#c79a4a" /><circle cx="322" cy="88" r="22" fill="none" stroke="#17493d" strokeWidth="2.500" strokeDasharray="4 4" /><circle cx="306" cy="176" r="27" fill="#8d5a2c" /><circle cx="306" cy="176" r="22" fill="#3a180b" />{ring(7, 12, 306, 176, (x, y, a, i) => <ellipse key={i} cx={x} cy={y} rx="7" ry="4" fill="#6d3416" transform={`rotate(${a} ${x} ${y})`} />)}<circle cx="90" cy="184" r="25" fill="#e9dfc6" /><circle cx="90" cy="184" r="19" fill="#d98a1c" /><path d="M80 178c5-6 14-6 18 0" stroke="#f8d27a" strokeWidth="3.500" fill="none" strokeLinecap="round" /></g>;
}
/** A gift on a hotel table, with the mountains outside the window at dusk. */
const Gift = () => <g><rect width="400" height="260" fill="#33421f" /><rect width="400" height="260" fill="#0f170b" opacity=".25" />
  <g transform="translate(106 12)"><rect width="188" height="104" rx="4" fill="#1b2510" /><rect x="5" y="5" width="178" height="94" fill="#f0b98a" /><rect x="5" y="5" width="178" height="42" fill="#8fb4d6" opacity=".75" /><circle cx="140" cy="42" r="9" fill="#fff3cf" /><path d="M5 76 40 48 66 66 98 38 130 64 156 50 183 68V99H5Z" fill="#7a8f8a" /><path d="M5 90 48 68 86 84 128 66 183 86V99H5Z" fill="#3f5b3a" /><path d="M94 0V104M0 52H188" stroke="#1b2510" strokeWidth="5" /></g>
  <rect y="186" width="400" height="74" fill="#7b4a26" /><rect y="186" width="400" height="6" fill="#a8703c" /><path d="M0 212H400M0 236H400" stroke="#5f3519" strokeWidth="2" /><ellipse cx="202" cy="205" rx="66" ry="8" fill="#2c1609" opacity=".55" />
  <rect x="148" y="132" width="104" height="70" fill="#f6efdc" />{Array.from({ length: 5 }, (_, i) => <g key={i} transform={`translate(${158.500 + i * 20.800} 172)`}><path d="M0-17 10 0 0 17-10 0Z" fill={i % 2 ? '#b3402a' : '#17493d'} /><path d="M0-9 5 0 0 9-5 0Z" fill="#d9a441" /></g>)}<path d="M148 150H252M148 194H252" stroke="#b3402a" strokeWidth="3" /><rect x="142" y="122" width="116" height="20" rx="2" fill="#17493d" /><rect x="192" y="122" width="16" height="80" fill="#cfd944" /><path d="M200 122c-26 0-30-24-14-24 11 0 14 14 14 24 0-10 3-24 14-24 16 0 12 24-14 24Z" fill="none" stroke="#cfd944" strokeWidth="7" strokeLinejoin="round" /><path d="M208 128l28 16" stroke="#e9dfc6" strokeWidth="1.500" /><path d="M232 140l22 8-6 15-22-8Z" fill="#fbfcf6" />
  <circle cx="76" cy="196" r="13" fill="#e9dfc6" /><path d="M63 190h26l-3 16h-20Z" fill="#f7f1e2" /><rect x="312" y="116" width="7" height="82" fill="#c08a48" /><path d="M292 122l10-34h28l10 34Z" fill="#fbe3a6" /></g>;
const scenes: Record<string, () => React.ReactNode> = {
  dinner: Dinner,
  gift: Gift,
  qatt: Qatt,
  towers: () => <><Ridges /><path d="M0 206 C120 190 260 214 400 196 V260 H0Z" fill={c.forest} /><Tower x={38} w={70} h={112} y={214} /><Tower x={286} w={78} h={126} y={210} /><Tower x={112} w={86} h={164} y={218} /><Tower x={205} w={74} h={138} y={216} /><path d="M0 226 C90 212 280 232 400 216 V260 H0Z" fill={c.deep} /></>,
  juniper: () => <><Ridges /><path d="M0 200 C80 172 190 204 260 186 S360 170 400 180 V260 H0Z" fill={c.forest} /><Juniper x={300} y={196} s={0.7} /><Juniper x={236} y={204} s={0.9} /><path d="M0 232 C110 206 260 240 400 214 V260 H0Z" fill={c.deep} /><Juniper x={92} y={232} s={1.5} /><path d="M400 250 C330 236 300 226 250 224 S170 214 150 204" fill="none" stroke={c.copper} strokeWidth="5" strokeDasharray="1 11" strokeLinecap="round" /></>,
  fog: () => <><rect width="400" height="260" fill="#f0cf96" /><circle cx="272" cy="112" r="34" fill={c.pale} /><path d="M0 130 L70 92 L130 122 L196 84 L262 126 L330 96 L400 124 V260 H0Z" fill="#a99b62" /><ellipse cx="110" cy="152" rx="190" ry="17" fill={c.pale} opacity=".8" /><path d="M0 178 L84 144 L150 170 L222 138 L300 174 L400 148 V260 H0Z" fill="#6b8540" /><ellipse cx="300" cy="190" rx="200" ry="16" fill={c.pale} opacity=".7" /><path d="M0 220 L100 190 L190 216 L290 192 L400 218 V260 H0Z" fill={c.deep} /></>,
  terraces: () => <><Ridges />{Array.from({ length: 6 }, (_, i) => <path key={i} d={`M0 ${168 + i * 17} C90 ${146 + i * 17} 170 ${190 + i * 15} 270 ${164 + i * 17} S370 ${158 + i * 17} 400 ${166 + i * 17} V260 H0Z`} fill={i % 2 ? '#76943a' : c.forest} stroke={c.sky} strokeWidth="2" />)}<g transform="translate(236 118)"><path d="M0 52 L4 8 H50 L54 52Z" fill={c.copper} /><path d="M-3 24 H57 M-3 38 H57" stroke={c.dark} strokeWidth="3" /><path d="M4 8 L27 8 H50" stroke={c.white} strokeWidth="5" /><rect x="14" y="14" width="8" height="8" fill={c.deep} /><rect x="33" y="14" width="8" height="8" fill={c.deep} /></g></>,
  souk: () => <><rect width="400" height="260" fill="#d8c7a4" />{Array.from({ length: 5 }, (_, i) => { const x = i * 88 - 20; return <g key={i}><path d={`M${x + 8} 236 V136 A32 32 0 0 1 ${x + 72} 136 V236Z`} fill={c.dark} /><path d={`M${x} 104 h80 l8 34 h-96Z`} fill={i % 2 ? c.copper : c.forest} />{[0, 1, 2].map((k) => <path key={k} d={`M${x + 8 + k * 28} 104 h12 l${k - 1} 34 h-14Z`} fill={c.white} opacity=".85" />)}{[0, 1, 2].map((k) => <ellipse key={k} cx={x + 21 + k * 19} cy="222" rx="12" ry="9" fill={['#d9a441', '#b3402a', c.mist][(k + i) % 3]} />)}<path d={`M${x + 6} 226 h68 v14 h-68Z`} fill={c.copper} /></g>; })}<rect y="238" width="400" height="22" fill={c.stone} /></>,
};
export function Scene({ kind, label, className = '' }: { kind: string; label?: string; className?: string }) {
  const Draw = scenes[kind] ?? scenes.juniper;
  return <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" className={`block w-full ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><rect width="400" height="260" fill={c.sky} /><Draw /></svg>;
}
