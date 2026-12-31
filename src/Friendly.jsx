// The drawn parts of the app: Penny the guide, the shop street and the menu icons.
const MOUTH = { hi: 'M45 66q15 16 30 0', happy: 'M42 63h36q-3 20-18 20t-18-20z', think: 'M51 72q9-6 18 0' };

export function Penny({ mood = 'hi', size = 120 }) {
  return <svg className={`penny ${mood}`} width={size} height={size * 1.12} viewBox="0 0 120 134" aria-hidden="true">
    <ellipse cx="60" cy="129" rx="30" ry="4" fill="#201600" opacity=".16" />
    <path d="M48 106v18h-9M72 106v18h9" fill="none" stroke="#201600" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <path d={mood === 'think' ? 'M100 72q14 12-14 14' : mood === 'happy' ? 'M102 52l12-20' : 'M12 72q-8 8-4 20'} fill="none" stroke="#201600" strokeWidth="6" strokeLinecap="round" />
    <path className="wave" d={mood === 'happy' ? 'M18 52L6 32' : mood === 'think' ? 'M14 74q-10 8-4 20' : 'M104 56l12-22'} fill="none" stroke="#201600" strokeWidth="6" strokeLinecap="round" />
    <circle cx="60" cy="62" r="50" fill="#c98500" /><circle cx="60" cy="58" r="50" fill="#f3af00" /><circle cx="60" cy="58" r="41" fill="#ffc93d" />
    <path d="M27 42q7-15 21-20" fill="none" stroke="#fff3cf" strokeWidth="6" strokeLinecap="round" />
    <g className="eyes" fill="#201600"><ellipse cx="45" cy="50" rx="5.5" ry="7.5" /><ellipse cx="75" cy="50" rx="5.5" ry="7.5" /><circle cx="47" cy="47" r="2" fill="#fff" /><circle cx="77" cy="47" r="2" fill="#fff" /></g>
    {mood === 'think' && <path d="M38 36l12 2M70 33l12-3" stroke="#201600" strokeWidth="4" strokeLinecap="round" />}
    <circle cx="33" cy="63" r="6" fill="#f08a3c" opacity=".55" /><circle cx="87" cy="63" r="6" fill="#f08a3c" opacity=".55" />
    <path d={MOUTH[mood]} fill={mood === 'happy' ? '#201600' : 'none'} stroke="#201600" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}
export const Says = ({ mood, children, size = 84 }) => <div className="says"><Penny mood={mood} size={size} /><div className="bubble">{children}</div></div>;

// One simple picture per kind of business, drawn in a 48 by 48 box.
const GOODS = {
  cafe: <><path d="M10 18h24v12a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10z" fill="#fff" /><path d="M34 21h4a4 4 0 0 1 0 11h-5" fill="none" stroke="#fff" strokeWidth="4" /><path d="M17 13q-3-4 0-7M26 13q-3-4 0-7" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></>,
  restaurant: <><path d="M8 21q2-13 16-13t16 13z" fill="#f3af00" /><path d="M7 24h34v5q-4 4-8 0-5 4-9 0-5 4-9 0-4 4-8 0z" fill="#6fae52" /><path d="M8 33h32q0 8-8 8H16q-8 0-8-8z" fill="#c98500" /></>,
  grocery: <><path d="M24 14c-12-5-17 5-14 15 3 11 9 14 14 11 5 3 11 0 14-11 3-10-2-20-14-15z" fill="#d9483b" /><path d="M24 15q-1-6 3-10" fill="none" stroke="#201600" strokeWidth="3" strokeLinecap="round" /><path d="M27 10q3-6 10-5-2 7-10 5z" fill="#6fae52" /></>,
  clothing: <path d="M17 8q7 7 14 0l12 7-5 10-5-2v18H15V23l-5 2-5-10z" fill="#fff" />,
  online: <><path d="M7 16l17-8 17 8v18l-17 8-17-8z" fill="#e0a24a" /><path d="M7 16l17 8 17-8-17-8z" fill="#f2c27a" /><path d="M24 24v18" stroke="#b3772a" strokeWidth="2.5" /><path d="M15 12l17 8v7" fill="none" stroke="#fff" strokeWidth="4" /></>,
  streaming: <><rect x="5" y="9" width="38" height="26" rx="5" fill="#201600" /><path d="M20 15l12 7-12 7z" fill="#f3af00" /><path d="M16 40h16" stroke="#201600" strokeWidth="4" strokeLinecap="round" /></>,
  delivery: <><path d="M24 4a15 15 0 0 1 15 15c0 11-15 25-15 25S9 30 9 19A15 15 0 0 1 24 4z" fill="#d9483b" /><circle cx="24" cy="19" r="6.5" fill="#fff" /></>,
  fitness: <><path d="M12 24h24" stroke="#fff" strokeWidth="5" /><rect x="9" y="12" width="7" height="24" rx="3" fill="#201600" /><rect x="32" y="12" width="7" height="24" rx="3" fill="#201600" /><path d="M5 18v12M43 18v12" stroke="#201600" strokeWidth="5" strokeLinecap="round" /></>,
  telecom: <><rect x="13" y="4" width="22" height="40" rx="5" fill="#201600" /><rect x="16" y="9" width="16" height="27" rx="1" fill="#dff3fa" /><path d="M20 31v-5M24 31v-10M28 31V16" stroke="#207796" strokeWidth="3" /></>,
  devices: <><rect x="9" y="10" width="30" height="21" rx="3" fill="#201600" /><rect x="12" y="13" width="24" height="15" fill="#dff3fa" /><path d="M4 36h40" stroke="#201600" strokeWidth="5" strokeLinecap="round" /></>,
  travel: <path d="M21 6q3-4 6 0v12l16 10v5l-16-5v8l5 4v3l-8-2-8 2v-3l5-4v-8L5 33v-5l16-10z" fill="#fff" />,
};
export const Goods = ({ type, size = 44 }) => <svg width={size} height={size} viewBox="0 0 48 48" className={`goods ${type}`} aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#5bb0cc" /><g transform="translate(6 6) scale(.75)">{GOODS[type]}</g></svg>;

const PAINT = [['#fff3d6', '#f3af00'], ['#dff3fa', '#14536a'], ['#f7c948', '#207796'], ['#ffffff', '#e2714f'], ['#a9dcec', '#f3af00']];
function Building({ type, i }) {
  const [wall, trim] = PAINT[i % PAINT.length]; const h = [168, 196, 152, 184, 208][(i * 3) % 5]; const y = 220 - h; const id = `aw${i}`;
  return <svg viewBox="0 0 120 220" aria-hidden="true"><defs><clipPath id={id}><path d="M4 140h112l4 20a10 10 0 0 1-20 0 10 10 0 0 1-20 0 10 10 0 0 1-20 0 10 10 0 0 1-20 0 10 10 0 0 1-20 0 10 10 0 0 1-20 0z" /></clipPath></defs>
    <rect x="6" y={y + 6} width="108" height={h} fill={wall} /><rect x="92" y={y + 6} width="22" height={h} fill="#201600" opacity=".07" /><rect x="2" y={y} width="116" height="10" rx="3" fill={trim} />
    {h > 180 && [24, 72].map((x) => <g key={x}><rect x={x} y={y + 20} width="24" height="22" rx="3" fill="#7cc3da" /><path d={`M${x + 12} ${y + 20}v22`} stroke="#fff" strokeWidth="2.5" /></g>)}
    <g transform="translate(37 86)"><circle cx="23" cy="25" r="27" fill="#201600" opacity=".13" /><circle cx="23" cy="22" r="27" fill="#fff" /><circle cx="23" cy="22" r="23.5" fill="#5bb0cc" /><g transform="translate(5.5 4.5) scale(.73)">{GOODS[type]}</g></g>
    <rect x="14" y="160" width="54" height="42" rx="3" fill="#ffe6a3" /><path d="M41 160v42" stroke={trim} strokeWidth="3" /><rect x="14" y="160" width="54" height="42" rx="3" fill="none" stroke={trim} strokeWidth="4" />
    <rect x="77" y="160" width="28" height="60" rx="3" fill={trim} /><rect x="82" y="168" width="18" height="24" rx="2" fill="#ffe6a3" /><circle cx="99" cy="200" r="2.4" fill="#fff" />
    <rect x="8" y="162" width="104" height="12" fill="#201600" opacity=".12" /><g clipPath={`url(#${id})`}><rect y="138" width="120" height="36" fill="#fff" />{[0, 40, 80].map((x) => <rect key={x} x={x} y="138" width="20" height="36" fill={trim} />)}</g></svg>;
}
export function Street({ shops, pick, onPick, money }) {
  return <div className="street" role="group" aria-label="Shops on your street">{shops.map((s, i) => <button key={s.name} aria-pressed={pick === s.name} onClick={() => onPick(s.name)}>
    <Building type={s.type} i={i} /><b>{s.name}</b><small>{money(s.monthly)} a month</small></button>)}</div>;
}

const TABS = {
  overview: <><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" /></>, learn: <path d="M12 6q-4-3-9-2v14q5-1 9 2 4-3 9-2V4q-5-1-9 2zm0 0v14" />,
  play: <><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M7.5 10.5v4M5.500 12.500h4M16 11.500h.01M18 13.500h.01" /></>, coach: <><path d="M4 4h16v12h-8l-5 4v-4H4z" /><path d="M8 9h8M8 12h5" /></>,
  check: <path d="M5 13l5 5L20 7" />,
};
export const Icon = ({ name, size = 24 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{TABS[name]}</svg>;
