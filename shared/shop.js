// Run the Business: a small shop economy. All amounts are per quarter.
import { rng } from './market.js';
import { play } from './region.js';
export const SHOPS = {
  cafe: { name: 'Coffee shop', unit: 'cup', goods: 'Coffee and milk', price: 5, min: 2.5, max: 9, step: 0.25, cost: 1.5, base: 14200, elastic: 2.3, cap: 3700, rent: 11000, wage: 6500 },
  restaurant: { name: 'Restaurant', unit: 'meal', goods: 'Ingredients', price: 13, min: 7, max: 24, step: 0.5, cost: 4.2, base: 6900, elastic: 2.3, cap: 1500, rent: 14000, wage: 7500 },
  clothing: { name: 'Clothing shop', unit: 'item', goods: 'Making the clothes', price: 45, min: 25, max: 90, step: 1, cost: 17, base: 1800, elastic: 2.3, cap: 480, rent: 13000, wage: 6500 },
  grocery: { name: 'Grocery shop', unit: 'basket', goods: 'Buying the food', price: 32, min: 24, max: 48, step: 0.5, cost: 21, base: 4300, elastic: 3.6, cap: 1900, rent: 17000, wage: 6500 },
};
// The shop someone runs matches a company they pay, their favourite first.
export const shopFor = (a, me = {}) => [...a.companies].sort((x, y) => (y.name === me.star) - (x.name === me.star)).find((c) => SHOPS[c.type]);
export const SHARES = 100000;
export const START = { quality: 3, staff: 3, ads: 2000 };

export function newShop(type, seed, events = []) { return { type, events, cash: 20000, q: 0, rep: 3, stores: 1, noise: Array.from({ length: 8 }, rng(seed)), listed: false, owned: 1, price: 0, multiple: 15, last: null, history: [] }; }

export function runQuarter(s, plan) {
  const t = SHOPS[s.type]; const st = s.stores; const ev = s.events?.[s.q] || {};
  // Reputation follows quality slowly, so cutting corners costs you later.
  const rep = s.rep + (plan.quality - s.rep) * 0.5;
  const demand = Math.round(t.base * st ** 0.92 * (plan.price / t.price) ** -t.elastic * (0.49 + 0.17 * rep) * (0.86 + 0.34 * (1 - Math.exp(-plan.ads / (3500 * st)))) * (0.95 + s.noise[s.q] * 0.1) * (ev.demand || 1));
  const capacity = plan.staff * t.cap;
  const sold = Math.min(demand, capacity);
  const sales = sold * plan.price;
  const goods = sold * t.cost * (0.79 + 0.07 * plan.quality) * (ev.cost || 1);
  const staff = plan.staff * t.wage; const rent = t.rent * st; const ads = plan.ads;
  const profit = sales - goods - staff - rent - ads;
  const r = { demand, capacity, sold, sales, goods, staff, rent, ads, profit, lost: demand - sold };
  const n = { ...s, q: s.q + 1, rep, cash: s.cash + profit, last: r, history: [...s.history, { profit, sales, price: s.price }] };
  if (s.listed) {
    const hoped = s.hoped; const surprise = (profit - hoped) / Math.max(4000, Math.abs(hoped));
    n.multiple = Math.max(9, Math.min(24, s.multiple * (1 + Math.max(-0.25, Math.min(0.2, surprise * 0.5)))));
    n.price = sharePrice(profit, n.multiple, sales);
    n.surprise = surprise; n.hoped = Math.max(3000, profit * 1.04); n.oldPrice = s.price;
    n.history.at(-1).price = n.price;
  }
  return n;
}
// Yearly profit per share times what buyers pay for each $1 of it. Loss makers keep a small value from their sales.
export const sharePrice = (profit, multiple, sales) => Math.max((sales * 4 * 0.12) / SHARES, (profit * 4 * multiple) / SHARES);

export const canList = (s) => s.last && s.last.profit > 3000;
export function goPublic(s, part) {
  const price = sharePrice(s.last.profit, 15, s.last.sales);
  const raised = price * SHARES * part;
  return { ...s, listed: true, price, first: price, owned: 1 - part, raised, cash: s.cash + raised, multiple: 15, stores: 2, hoped: s.last.profit * 1.5 };
}

export function explain(s) {
  const r = s.last; const t = SHOPS[s.type];
  if (r.lost > r.demand * 0.08) return `You turned away ${r.lost.toLocaleString('en-US')} customers because you did not have enough staff. More staff costs money, but each lost sale does too.`;
  if (r.capacity > r.sold * 1.45) return 'Your staff had time to spare. You paid for work you did not need, so a smaller team or more customers would raise profit.';
  const per = (r.sales - r.goods) / r.sold;
  if (per < t.price * 0.42 && s.type !== 'grocery') return `After ${t.goods.toLowerCase()}, you keep only ${play(per, 2)} per ${t.unit}. That has to pay for staff and rent before you see any profit.`;
  if (s.rep < 2.4) return 'Low quality is catching up with you. Your reputation is slipping, and fewer people come back.';
  if (r.profit > 0) return `Each ${t.unit} left you ${play(per, 2)} after ${t.goods.toLowerCase()}. You sold enough to cover staff and rent, and the rest is profit.`;
  return 'Fixed costs like rent do not shrink when sales do. You need more customers, or more money from each one.';
}
