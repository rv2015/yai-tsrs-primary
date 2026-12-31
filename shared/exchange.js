// Stock City: eight simulated quarters. Moves are larger and tidier than real ones, on purpose.
import { TYPES } from './business.js';
import { rng } from './market.js';

const normal = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const shuffle = (a, r) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export const SLOTS = ['a', 'b', 'c', 'index'];

export function makeSeason(types, seed) {
  const r = rng(seed);
  const crash = 3 + Math.floor(r() * 2);
  const order = shuffle([0, 1, 2, 0, 1, 2], r);
  const decks = types.map((t) => shuffle(TYPES[t].events, r));
  const out = [];
  for (let q = 0; q < 8; q++) {
    const returns = {};
    const kind = q === crash ? 'crash' : q === crash + 1 ? 'rebound' : 'company';
    if (kind === 'company') {
      const k = order.pop();
      const [headline, move, why] = decks[k].pop();
      const drift = 0.018 + normal(r) * 0.008;
      SLOTS.slice(0, 3).forEach((s, i) => { returns[s] = i === k ? move + normal(r) * 0.008 : drift + Math.max(-0.035, Math.min(0.035, normal(r) * 0.018)); });
      returns.index = drift + (returns[SLOTS[k]] - drift) * 0.08;
      out.push({ kind, slot: SLOTS[k], headline, why, returns });
    } else {
      const base = kind === 'crash' ? -0.22 - r() * 0.05 : 0.17 + r() * 0.05;
      SLOTS.forEach((s) => { returns[s] = base + (s === 'index' ? 0 : normal(r) * 0.03); });
      out.push({ kind, slot: 'index', returns, headline: kind === 'crash' ? 'Fear of a recession sweeps the whole market' : 'Fears fade and buyers return',
        why: kind === 'crash' ? 'Almost everything fell together, even healthy businesses. Spreading across companies does not protect you from this, but time and cash you set aside can.' : 'Prices often turn before the news feels good, so people who sold tend to miss it. It is not always this quick.' });
    }
  }
  return out;
}

export const direction = (x) => (x > 0.03 ? 'up' : x < -0.03 ? 'down' : 'flat');
export const worth = (h) => h.cash + SLOTS.reduce((n, s) => n + h[s], 0);

// Move money between cash and one slot. Returns the same object when nothing can move.
export function trade(h, slot, amount) {
  const x = amount > 0 ? Math.min(amount, h.cash) : Math.max(amount, -h[slot]);
  return Math.abs(x) < 0.5 ? h : { ...h, cash: h.cash - x, [slot]: h[slot] + x };
}
export const applyReturns = (h, ret) => ({ cash: h.cash, ...Object.fromEntries(SLOTS.map((s) => [s, h[s] * (1 + ret[s])])) });
