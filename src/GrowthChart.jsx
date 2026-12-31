import { useMemo, useState } from 'react';
import { grow } from '../shared/market.js';

const usd = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const short = (n) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${Math.round(n)}`);

export default function GrowthChart({ suggested = 100 }) {
  const [monthly, setMonthly] = useState(Math.max(20, Math.min(1000, Math.round(suggested / 10) * 10)));
  const [years, setYears] = useState(30);
  const [rate, setRate] = useState(6);
  const [hover, setHover] = useState(null);
  const pts = useMemo(() => grow(0, monthly, rate / 100, years), [monthly, rate, years]);
  const W = 640; const H = 290; const L = 54; const R = 16; const T = 16; const B = 30;
  const max = Math.max(pts.at(-1).value, pts.at(-1).paid) * 1.05;
  const x = (y) => L + (y / years) * (W - L - R); const y = (v) => H - B - (v / max) * (H - T - B);
  const path = (k) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.year).toFixed(1)},${y(p[k]).toFixed(1)}`).join('');
  const p = pts[hover ?? pts.length - 1];
  const move = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(years, Math.round((((e.clientX - b.left) / b.width) * W - L) / (W - L - R) * years))));
  };
  const Range = ({ label, value, set, min, max: hi, step, show }) => (
    <label className="range"><span>{label}<b>{show(value)}</b></span><input type="range" min={min} max={hi} step={step} value={value} onChange={(e) => set(+e.target.value)} /></label>
  );
  return (
    <section className="calc" aria-label="Growth calculator">
      <div className="calc-inputs">
        {Range({ label: 'Invest each month', value: monthly, set: setMonthly, min: 20, max: 1000, step: 10, show: usd })}
        {Range({ label: 'For', value: years, set: setYears, min: 5, max: 45, step: 1, show: (v) => `${v} years` })}
        {Range({ label: 'Average yearly return', value: rate, set: setRate, min: 0, max: 10, step: 0.5, show: (v) => `${v}%` })}
      </div>
      <p className="calc-out" aria-live="polite">Year {p.year}: <b>{usd(p.value)}</b> <span>from {usd(p.paid)} paid in</span></p>
      <div className="legend"><span><i style={{ background: 'var(--c1)' }} />Value</span><span><i style={{ background: 'var(--c2)' }} />What you paid in</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`After ${years} years, ${usd(pts.at(-1).value)} from ${usd(pts.at(-1).paid)} paid in`} onPointerMove={move} onPointerLeave={() => setHover(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((k) => <g key={k}><line x1={L} x2={W - R} y1={y(k * max)} y2={y(k * max)} className="grid" /><text x={L - 8} y={y(k * max) + 4} textAnchor="end">{short(k * max)}</text></g>)}
        {[0, 0.5, 1].map((k) => <text key={k} x={x(k * years)} y={H - 8} textAnchor={k === 0 ? 'start' : k === 1 ? 'end' : 'middle'}>Year {Math.round(k * years)}</text>)}
        <path d={path('paid')} stroke="var(--c2)" /><path d={path('value')} stroke="var(--c1)" />
        {hover != null && <line x1={x(p.year)} x2={x(p.year)} y1={T} y2={H - B} className="cross" />}
        <circle cx={x(p.year)} cy={y(p.paid)} r="5" fill="var(--c2)" /><circle cx={x(p.year)} cy={y(p.value)} r="5" fill="var(--c1)" />
      </svg>
      <details><summary>Show as a table</summary><table><thead><tr><th>Year</th><th>Value</th><th>Paid in</th></tr></thead><tbody>{pts.filter((q) => q.year % 5 === 0 || q.year === years).map((q) => <tr key={q.year}><td>{q.year}</td><td>{usd(q.value)}</td><td>{usd(q.paid)}</td></tr>)}</tbody></table></details>
      <p className="fine">An example with a steady return. Real markets rise and fall, and fees, taxes and rising prices reduce the result.</p>
    </section>
  );
}
