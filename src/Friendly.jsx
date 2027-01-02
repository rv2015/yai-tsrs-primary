import { nick } from '../shared/personal.js';

// All drawings use one ink outline and the five brand colours, like a two-colour print.
const Y = '#f3af00'; const B = '#207796'; const L = '#dff3fa'; const K = '#201600'; const W = '#ffffff';
const R = (x, y, w, h, f = W, more) => <rect x={x} y={y} width={w} height={h} fill={f} {...more} />;
const P = (d, f = 'none', more) => <path d={d} fill={f} {...more} />;
const C = (x, y, r, f = W) => <circle cx={x} cy={y} r={r} fill={f} />;
const each = (list, fn) => list.map((v, i) => <g key={i}>{fn(v, i)}</g>);
const Ink = ({ children, ...p }) => <svg aria-hidden="true" fill="none" stroke={K} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" {...p}>{children}</svg>;

const FACE = { hi: 'M43 68q15 13 32-1', happy: 'M41 65q17 20 36-1-18 5-36 1z', think: 'M51 73l19-4' };
export function Penny({ mood = 'hi', size = 120, ...at }) {
  return <Ink {...at} className={`penny ${mood}`} width={size} height={size * 1.12} viewBox="0 0 120 134" strokeWidth="3.6">
    <path d="M47 103l-1 24-10 1M73 103l2 24 11-1" strokeWidth="5" />
    <path d={mood === 'think' ? 'M103 72q12 13-13 13' : mood === 'happy' ? 'M101 48l13-19' : 'M14 71Q5 80 10 93'} strokeWidth="5" />
    <path className="wave" d={mood === 'happy' ? 'M19 50L7 30' : mood === 'think' ? 'M15 74Q5 83 11 95' : 'M103 54l12-21'} strokeWidth="5" />
    <circle cx="65" cy="63" r="46" fill={Y} stroke="none" /><path d="M59 11c27-1 48 20 48 47s-20 48-47 48-48-20-48-47 20-47 47-48z" />
    <path d="M22 60c0-22 16-38 38-38" strokeWidth="2" />
    {Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * Math.PI * 2 + 0.05; const d = i % 3 ? 5 : 7; return <path key={i} d={`M${60 + Math.cos(a) * (47 - d)} ${58.500 + Math.sin(a) * (47 - d)}L${60 + Math.cos(a) * 47} ${58.500 + Math.sin(a) * 47}`} strokeWidth="1.8" />; })}
    <g className="eyes"><path d="M46 45v9M75 44v9" strokeWidth="6.500" /></g><path d="M60 50q6 9-2 10" strokeWidth="2.6" />
    {mood === 'think' && <path d="M39 37l11-3M70 33l12 2" />}<path d={FACE[mood]} fill={mood === 'happy' ? K : 'none'} />
  </Ink>;
}
// The top of every page inside the app: blue sky, and Penny standing on the pavement.
export const Head = ({ mood, children }) => <div className="head"><div><Penny mood={mood} size={150} /><div className="bubble">{children}</div></div></div>;

const Cloud = ({ x, y, k = 1 }) => <g transform={`translate(${x} ${y}) scale(${k})`}>{P('M14 46q-14-1-13-14t16-12Q22 1 42 3t24 18q17-5 24 8t-5 17z', W)}{P('M26 34q7-6 14-1M58 32q6-5 12 0', 'none', { strokeWidth: 2 })}</g>;
export const Balloon = () => <Ink className="balloon" viewBox="-34 0 290 336" strokeWidth="3">
  <Cloud x={-32} y={196} k={0.8} /><Cloud x={172} y={34} k={0.86} />
  <g className="float">{P('M84 214l-15 76M136 214l15 76')}<Penny size={84} x={67} y={219} />
    {P('M110 8C50 8 14 52 14 102c0 46 46 86 70 112h52c24-26 70-66 70-112C206 52 170 8 110 8z', Y)}
    {P('M110 8C66 28 42 110 84 214h14C76 148 84 40 110 8zM110 8c44 20 68 102 26 206h-14c22-66 14-174-12-206z', B)}
    {P('M110 8C84 40 76 148 98 214h24c22-66 14-174-12-206z', W)}{P('M33 62q-7 18-4 38', 'none', { stroke: W, strokeWidth: 5 })}
    {R(80, 210, 60, 10, K)}{P('M64 288h92l-7 42H71z', Y)}{R(60, 282, 100, 11, W)}{P('M69 308h82M88 294l4 36M110 294v36M132 294l-4 36', 'none', { strokeWidth: 2 })}</g>
</Ink>;
// Far-off buildings, paler than the shops so they sit behind them.
export const Skyline = () => <svg className="skyline" viewBox="0 0 1600 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <path fill="#2b85a5" d="M0 240V150h60V96h70v44h44V70h20V44h8v26h42v90h66V110h80v-26h52v66h58V60l40-28 40 28v84h62v-38h84v60h50V82h22V58h40v24h20v78h72v-54h66V72h56v80h60v-50l48-26 48 26v54h46V92h74v60h60V50h12V22h8v28h44v106h88V104h60v136z" />
  <path fill="#1b6682" d="M0 240v-58h92v-36h64v50h84v-70h58v44h96v-28h48v60h110v-82h16v-22h46v22h14v66h98v-34h72v50h86v-76h60v46h104v-30h50v58h92v-88h62v70h88v-44h68v52h86v-36h106v78z" />
</svg>;
export const Paper = () => <Ink className="paper" viewBox="0 0 250 150">
  {P('M14 8h86v128l-11-8-11 8-10-8-11 8-11-8-10 8-11-8-11 8z', W)}{P('M28 28h34')}{each([46, 64, 82], (y, i) => <>{P(`M28 ${y}h${30 - i * 5}`)}{R(74, y - 6, 14, 10, i === 1 ? B : Y)}</>)}{P('M28 104h58', 'none', { strokeWidth: 4 })}
  {P('M114 76h22m-9-9l9 9-9 9', 'none', { strokeWidth: 4 })}
  {P('M156 136V70h78v66z', W)}{R(166, 88, 32, 28, L)}{R(206, 90, 20, 46, B)}<Awning x={150} y={58} w={90} c={Y} />{P('M146 136h98', 'none', { strokeWidth: 4 })}
</Ink>;
export const Says = ({ mood, children, size = 92 }) => <div className="says"><Penny mood={mood} size={size} /><div className="bubble">{children}</div></div>;

const Awning = ({ x, y, w, c }) => { const n = Math.round(w / 13); const s = w / n; return each(Array.from({ length: n }), (_, i) => P(`M${x + i * s} ${y}h${s}l${(i + 1 - n / 2) * 0.9} 20h${-s - 0.9}z`, i % 2 ? W : c)); };
const Door = ({ x, f = K, y = 172 }) => <>{R(x, y, 26, 240 - y, f)}{R(x + 5, y + 6, 16, 28, L)}<path d={`M${x + 21} ${y + 42}v6`} stroke={W} /></>;

// Each kind of business gets its own building. `g` is the glass colour: lit when chosen.
const BUILD = {
  cafe: [122, [8, 116, 106, 25, K, W], (g) => <>{P('M8 240V98L61 50l53 48v142z', W)}{P('M84 70V42h14v41', B)}{C(61, 92, 11, g)}{P('M61 81v22M50 92h22')}{R(18, 160, 54, 54, g)}{P('M32 184h24v9q0 12-12 12t-12-12zM56 187q9 0 8 7-1 5-9 5', W)}{P('M39 178q-4-5 0-9M48 178q-4-5 0-9')}<Door x={80} f={B} /><Awning x={8} y={141} w={106} c={Y} /></>],
  restaurant: [134, [10, 122, 114, 26, W, K], (g) => <>{P('M42 84V70M92 84V70')}{P('M30 54q3-26 37-26t37 26z', Y)}{P('M52 40l4-3M66 36l4 2M80 42l4-2')}{P('M27 54h80v7H27z', W)}{P('M31 61h72q0 11-9 11H40q-9 0-9-11z', Y)}{P('M10 240V98h16V84h82v14h16v142z', L)}{each([16, 88], (x) => <>{R(x, 162, 30, 48, g)}{P(`M${x + 6} 210v-13h18v13M${x + 15} 197v-10`)}{C(x + 15, 176, 4, W)}</>)}<Door x={54} /><Awning x={10} y={148} w={114} c={W} /></>],
  grocery: [176, [10, 112, 156, 30, B, W], (g) => <>{R(10, 100, 156, 140, L)}{R(4, 92, 168, 12, W)}{R(20, 164, 104, 46, g)}{P('M20 188h104')}{each([28, 42, 56, 70, 84, 98], (x, i) => <>{R(x, 172 - (i % 2) * 3, 8, 16 + (i % 2) * 3, i % 3 ? W : B)}{C(x + 8, 202, 5, i % 2 ? W : B)}</>)}<Door x={132} f={B} /><Awning x={10} y={142} w={156} c={Y} />{each([18, 58, 98], (x, i) => <>{each([6, 16, 26], (d) => C(x + d, 217, 6, i === 1 ? W : Y))}{R(x, 219, 32, 21, W)}{P(`M${x} 229h32`)}</>)}</>],
  clothing: [112, [8, 124, 96, 24, Y, K], (g) => <>{R(8, 34, 96, 206, W)}{P('M2 34h108l-7-12H9z', K)}{each([20, 66], (x) => <>{R(x, 50, 26, 30, B)}{P(`M${x + 13} 50v30M${x} 64h26`)}{R(x - 3, 80, 32, 5, W)}</>)}{P('M8 102h96')}{R(16, 156, 52, 66, g)}{P('M42 163v5M30 176l12-8 12 8')}{P('M33 172q9 7 18 0l11 7-5 10-5-2v22H32v-22l-5 2-5-10z', B)}<Door x={74} y={164} /></>],
  online: [164, [10, 126, 90, 26, W, K], (g) => <>{P('M10 240V92l37-28v28l37-28v28l37-28v28l33-25v173z', Y)}{each([20, 57, 94], (x) => P(`M${x + 4} 98h18v12h-18z`, g))}{R(18, 164, 76, 76, W)}{each([174, 184, 194], (y) => P(`M18 ${y}h76`))}{R(18, 204, 76, 36, g)}{R(26, 214, 28, 26, B)}{P('M40 214v9')}{R(58, 220, 26, 20, L)}{P('M71 220v7')}{R(110, 206, 34, 34, B)}{P('M127 206v12')}{R(114, 180, 26, 26, W)}{P('M127 180v9')}</>],
  streaming: [146, [16, 116, 114, 34, W, K], (g) => <>{R(16, 78, 114, 162, L)}{R(60, 22, 26, 94, K)}{P('M68 42l12 7-12 7z', Y)}{P('M68 66l12 7-12 7z', Y)}{P('M68 90l12 7-12 7z', Y)}{P('M6 110h134v44H6z', B)}{each([12, 30, 48, 66, 84, 102, 120, 134], (x) => <>{C(x, 113, 2.6, Y)}{C(x, 152, 2.6, Y)}</>)}{each([24, 98], (x) => <>{R(x, 170, 24, 42, g)}{P(`M${x + 5} 204l7-20 7 20`)}</>)}{R(56, 168, 34, 72, B)}{P('M73 168v72M66 200v8M80 200v8')}</>],
  delivery: [132, [10, 112, 112, 26, K, W], (g) => <>{P('M10 240V84h112v156z', W)}{each([10, 38, 66, 94], (x) => R(x, 74, 28, 12, x % 56 === 10 ? Y : W))}{P('M22 240v-56q0-32 44-32t44 32v56z', g)}{C(44, 224, 14, W)}{C(90, 224, 14, W)}{P('M44 224l14-24h22l10 24M58 200l12 24h-26M80 200l-10 24M80 200l-2-9h8M52 200h12')}{R(32, 176, 24, 20, B)}</>],
  fitness: [140, [10, 118, 120, 26, B, W], (g) => <>{P('M36 76v-14h68v14')}{R(26, 32, 13, 34, K)}{R(101, 32, 13, 34, K)}{R(39, 45, 62, 9, W)}{R(16, 40, 10, 18, K)}{R(114, 40, 10, 18, K)}{R(10, 76, 120, 164, W)}{each([18, 54, 90], (x) => R(x, 88, 32, 20, g))}{R(18, 154, 72, 62, g)}{C(48, 168, 6, W)}{P('M48 174l-3 17 9 10-3 13M45 191l-10 9-8-1M47 179l12 6 6-6M25 214h52l6-36h-8')}<Door x={98} f={Y} y={160} /></>],
  telecom: [108, [8, 122, 92, 24, W, K], (g) => <>{P('M42 74l12-56 12 56M46 56h16M49 40h10M42 74l20-18M66 74L46 56')}{P('M40 24q-6-9 0-18M30 28q-10-13 0-26M68 24q6-9 0-18M78 28q10-13 0-26')}{R(8, 74, 92, 166, L)}{R(3, 70, 102, 8, K)}{each([18, 64], (x) => R(x, 88, 26, 22, g))}{R(16, 156, 48, 62, g)}{R(28, 164, 24, 44, K)}{R(32, 169, 16, 30, W)}<Door x={70} y={164} f={B} /></>],
  devices: [136, [28, 112, 80, 24, W, K], (g) => <>{R(12, 104, 112, 136, g)}{R(2, 92, 132, 13, K)}{P('M40 142v98M96 142v98M12 142h112')}{P('M18 206h100M26 206v34M110 206v34')}{R(52, 182, 32, 22, B)}{P('M46 205h44')}{R(20, 186, 12, 19, W)}{R(103, 186, 12, 19, W)}</>],
  travel: [126, [10, 118, 106, 26, B, W], (g) => <>{P('M10 240V88q53-34 106 0v152z', W)}{P('M34 58l20-5-15-21 8-2 25 17 20-5q9-1 9 4t-8 7L60 64l-24 2z', Y)}{R(18, 156, 58, 60, g)}{C(47, 184, 19, W)}{P('M28 184h38M47 165q-15 19 0 38M47 165q15 19 0 38M40 216l7-13 7 13')}<Door x={82} f={Y} /></>],
};
function Shop({ s, on }) {
  const [w, [x, y, sw, sh, bg, ink], draw] = BUILD[s.type];
  // The sign shows the shop people know: "Trent (Zudio, Westside)" becomes "Zudio".
  const sign = s.name && nick(s);
  return <Ink viewBox={`0 0 ${w} 240`}>{draw(on ? '#ffd257' : '#a9d3e0')}{R(x, y, sw, sh, bg)}{sign && <text x={x + sw / 2} y={y + sh / 2} dominantBaseline="central" textAnchor="middle" stroke="none" fill={ink} fontWeight="850" fontSize={Math.min(17, (sw - 10) / (sign.length * 0.6))}>{sign}</text>}</Ink>;
}
export function Street({ shops, pick, onPick, money }) {
  return <div className="street" role="group" aria-label="Shops on your street">{shops.map((s) => { const w = BUILD[s.type][0]; return <button key={s.name} aria-pressed={pick === s.name} aria-label={`${s.name}, ${money(s.monthly)} a month`} style={{ flex: `${w} 0 0`, minWidth: w * 0.86, maxWidth: w * 1.3 }} onClick={() => onPick(s.name)}>
    <Shop s={s} on={pick === s.name} /><small>{money(s.monthly)}<br />a month</small></button>; })}</div>;
}

const SPOTS = {
  share: <>{R(8, 26, 50, 44, W)}{P('M4 26l6-18h48v18z', Y)}{P('M26 8l-3 18M42 8v18')}{R(15, 34, 18, 18, L)}{R(40, 38, 13, 32, B)}{R(68, 34, 20, 40, W)}{P('M68 34V16h15l9 18z', Y)}{R(73, 42, 10, 16, L)}</>,
  business: <>{P('M28 6h40v66l-7-5-6 5-7-5-7 5-6-5-7 5z', W)}{P('M36 18h24M36 28h16M36 38h20')}{R(34, 47, 28, 10, Y)}</>,
  price: <>{P('M12 40l30-30h32v32L44 72z', Y)}{C(63, 21, 5, W)}{P('M31 53l19-19M36 33h15v15', 'none', { strokeWidth: 5 })}</>,
  market: <>{P('M20 60q8-4 8-24 0-22 20-22t20 22q0 20 8 24z', B)}{P('M42 14q0-8 6-8t6 8')}{P('M40 62q8 14 16 0z', Y)}{P('M12 30q-4 8 0 18M84 30q4 8 0 18')}</>,
  read: <>{R(10, 44, 12, 28, B)}{R(28, 30, 12, 42, B)}{R(46, 52, 12, 20, B)}{C(58, 30, 21, L)}{P('M48 38V28M58 38V20M68 38v-6', 'none', { strokeWidth: 5 })}{P('M73 45l16 20', 'none', { strokeWidth: 7 })}</>,
  spread: <>{P('M22 38q0-32 26-32t26 32')}{each([[32, 34], [48, 30], [64, 34]], ([x, y], i) => <ellipse cx={x} cy={y} rx="9" ry="12" fill={i === 1 ? Y : W} />)}{P('M12 38h72l-9 34H21z', B)}{P('M16 50h64M19 61h58', 'none', { stroke: W })}</>,
  basics: <>{P('M10 42Q12 8 48 8t38 34q-9-8-18 0-10-8-20 0-10-8-20 0-9-8-18 0z', Y)}{P('M48 42v24q0 8-8 8-6 0-6-6M48 8V3')}{P('M48 8q-18 12-20 34M48 8q18 12 20 34')}</>,
};
export const Spot = ({ id }) => <Ink viewBox="0 0 96 78" className="spot">{SPOTS[id]}</Ink>;
export const Mark = () => <Ink viewBox="0 0 40 40" width="36" height="36">{R(5, 16, 30, 21, W)}{P('M3 16l4-12h26l4 12z', Y)}{P('M14 4l-2 12M26 4l2 12')}{R(22, 23, 8, 14, B)}{R(10, 23, 8, 8, K)}</Ink>;

const TABS = {
  overview: <path d="M4 10l1.500-6h13L20 10M5 10v10h14V10M3 10h18M14 20v-6h-4v6" />, learn: <path d="M12 6q-4-3-9-2v14q5-1 9 2 4-3 9-2V4q-5-1-9 2zm0 0v14" />,
  technical: <path d="M4 4v16h16.500M8.500 16v-5M13 16V7M17.500 16v-7" />,
  check: <path d="M4 13q4 2 6 6Q13 9 21 5" />,
  play: <><path d="M4 8h16l1.500 10-4-2h-11l-4 2z" /><path d="M8 10.500v4M6 12.500h4M16.500 12.500h.01" /></>, coach: <><circle cx="12" cy="12" r="9" /><path d="M9 9.500v1.500M15 9.500v1.500M8.500 14.500q3.500 3 7 0" /></>,
};
export const Icon = ({ name, size = 24 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{TABS[name]}</svg>;
