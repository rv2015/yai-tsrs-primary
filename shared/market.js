// A teaching model of markets, not a forecast. All returns are simulated.
export const ASSETS = [
  { id: 'cash', name: 'Savings', mean: 0.03, vol: 0.004, beta: 0, blurb: 'Steady and safe. Often only just keeps up with rising prices.' },
  { id: 'bonds', name: 'Bond fund', mean: 0.045, vol: 0.05, beta: 0.1, blurb: 'Loans to governments and companies. Smaller swings than shares.' },
  { id: 'index', name: 'Index fund', mean: 0.08, vol: 0.05, beta: 1, blurb: 'A slice of hundreds of companies at once. Bumpy, but spread out.' },
  { id: 'stock', name: 'Single company', mean: 0.08, vol: 0.32, beta: 1.2, blurb: 'One company. It can soar or collapse, and nobody knows which.' },
];
export const INFLATION = 0.03;

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const normal = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

const NEWS = {
  crash: ['Markets tumble', 'Fear spreads and share prices drop sharply. Selling now turns a paper loss into a real one.'],
  rebound: ['A strong rebound', 'Prices recover fast. People who sold in the fall mostly missed it.'],
  good: ['A good year', 'Company profits grew and shares followed.'],
  flat: ['A quiet year', 'Prices moved sideways. Patience is part of the job.'],
  bad: ['A rough patch', 'Shares slipped. This happens about one year in four.'],
};

// Ten years with one guaranteed crash and a rebound after it, so every player meets both.
export function makeScenario(seed, years = 10) {
  const r = rng(seed);
  const crash = 3 + Math.floor(r() * 3);
  const out = [];
  for (let y = 0; y < years; y++) {
    let kind;
    let market;
    if (y === crash) { kind = 'crash'; market = -0.28 - r() * 0.08; }
    else if (y === crash + 1) { kind = 'rebound'; market = 0.24 + r() * 0.08; }
    else {
      market = 0.09 + normal(r) * 0.1;
      market = Math.max(-0.12, Math.min(0.26, market));
      kind = market > 0.06 ? 'good' : market < -0.01 ? 'bad' : 'flat';
    }
    const returns = {};
    for (const a of ASSETS) {
      const x = a.id === 'cash' ? a.mean : a.mean + a.beta * (market - 0.08) + normal(r) * a.vol;
      returns[a.id] = Math.max(a.id === 'stock' ? -0.85 : -0.45, x);
    }
    if (kind === 'crash') returns.bonds = Math.max(returns.bonds, 0.01);
    out.push({ year: y + 1, kind, title: NEWS[kind][0], text: NEWS[kind][1], returns });
  }
  return out;
}

export const total = (h) => ASSETS.reduce((n, a) => n + (h[a.id] || 0), 0);

export function normalizeMix(mix) {
  const t = ASSETS.reduce((n, a) => n + Math.max(0, mix[a.id] || 0), 0);
  return Object.fromEntries(ASSETS.map((a) => [a.id, t ? Math.max(0, mix[a.id] || 0) / t : a.id === 'cash' ? 1 : 0]));
}

// Rebalance to the chosen mix, add the year's contribution, then apply that year's returns.
export function stepYear(holdings, mix, contribution, returns) {
  const m = normalizeMix(mix);
  const money = total(holdings) + contribution;
  return Object.fromEntries(ASSETS.map((a) => [a.id, money * m[a.id] * (1 + returns[a.id])]));
}

export function runFixed(start, mix, yearly, scenario) {
  let h = Object.fromEntries(ASSETS.map((a) => [a.id, start * normalizeMix(mix)[a.id]]));
  for (const y of scenario) h = stepYear(h, mix, yearly, y.returns);
  return total(h);
}

// Monthly compounding with deposits at the end of each month.
export function grow(start, monthly, annualRate, years) {
  const pts = [{ year: 0, value: start, paid: start }];
  let v = start;
  const m = (1 + annualRate) ** (1 / 12) - 1;
  for (let i = 1; i <= years * 12; i++) {
    v = v * (1 + m) + monthly;
    if (i % 12 === 0) pts.push({ year: i / 12, value: v, paid: start + monthly * i });
  }
  return pts;
}
