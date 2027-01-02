// What someone owns, and what happened in their investment accounts over the last year.
import { companiesFor } from './business.js';
import { regionOf } from './region.js';

export const KINDS = { share: 'Company shares', fund: 'Funds', bond: 'Bonds', cash: 'Cash waiting', crypto: 'Crypto', other: 'Other' };
const KIND = { equity: 'share', etf: 'fund', 'mutual fund': 'fund', 'fixed income': 'bond', cash: 'cash', cryptocurrency: 'crypto' };
const r0 = Math.round;

// `state`: ok, none (no such account), ask (needs connecting again), wait (still arriving) or error.
export function readInvestments({ state = 'none', holdings = [], securities = [], activity = [] } = {}, region) {
  const code = regionOf(region).code; const by = new Map(); let foreign = 0;
  for (const h of holdings) {
    if (h.iso_currency_code && h.iso_currency_code !== code) { foreign += 1; continue; }
    const s = securities.find((x) => x.security_id === h.security_id) || {}; const value = Number(h.institution_value) || 0; if (!value) continue;
    const kind = s.is_cash_equivalent ? 'cash' : KIND[s.type] || 'other'; const ticker = kind === 'cash' ? null : s.ticker_symbol || null; const key = ticker || s.security_id || h.security_id;
    const company = kind === 'share' && ticker ? companiesFor(region).find((c) => c.ticker === ticker)?.name || null : null;
    const e = by.get(key) || { name: String(kind === 'cash' ? 'Cash' : s.name || ticker || 'Unnamed holding').slice(0, 60), ticker, kind, company, value: 0, cost: 0 };
    e.value += value; e.cost = e.cost === null || !Number.isFinite(h.cost_basis) || kind === 'cash' ? null : e.cost + h.cost_basis; // one missing cost makes the total unknown
    by.set(key, e);
  }
  const moves = { bought: 0, sold: 0, earned: 0, fees: 0, count: activity.length };
  for (const t of activity) {
    if (t.iso_currency_code && t.iso_currency_code !== code) continue;
    const n = Number(t.amount) || 0; const sub = t.subtype || ''; // positive is money leaving the account's cash
    if (t.type === 'buy') moves.bought += n; else if (t.type === 'sell') moves.sold -= n;
    else if (t.type === 'fee' && !/dividend|interest/.test(sub)) moves.fees += n; else if (/dividend|interest/.test(sub) && n < 0) moves.earned -= n;
    if (t.type !== 'fee' && Number(t.fees) > 0) moves.fees += t.fees;
  }
  for (const k of ['bought', 'sold', 'earned', 'fees']) moves[k] = Math.max(0, r0(moves[k]));
  return { state, foreign, moves: activity.length ? moves : null, holdings: [...by.values()].map((h) => ({ ...h, value: r0(h.value), cost: h.cost === null ? null : r0(h.cost) })).filter((h) => h.value).sort((x, y) => y.value - x.value) };
}
