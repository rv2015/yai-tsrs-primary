import assert from 'node:assert/strict';
import test from 'node:test';
import { aiSummary, analyze, classify } from '../shared/analysis.js';
import { applyOption, buildDecisions } from '../shared/decisions.js';
import { demoData } from '../shared/demo.js';
import { COMPANIES, pickTypes, TYPES } from '../shared/business.js';
import { applyReturns, direction, makeSeason, SLOTS, trade, worth } from '../shared/exchange.js';
import { grow, matchOrder, spread } from '../shared/market.js';
import { goPublic, newShop, runQuarter, SHOPS } from '../shared/shop.js';

const now = Date.parse('2026-12-31');
const a = analyze(demoData(now), now);

test('demo analysis adds up', () => {
  assert.equal(a.income, 3300);
  assert.equal(a.spending, a.needs + a.wants);
  assert.equal(a.left, a.income - a.spending);
  assert.ok(a.left > 0 && a.left < 1000, `left ${a.left}`);
  assert.equal(a.cardDebt, 1580);
  assert.equal(a.saving, 150);
});
test('finds real subscriptions, not groceries or varied shopping', () => {
  assert.deepEqual(a.subscriptions.map((s) => s.name).sort(), ['Netflix', 'Planet Fitness', 'Spotify']);
});
test('card payments and transfers are not counted as spending', () => {
  const c = (primary, detailed) => classify({ personal_finance_category: { primary, detailed } });
  assert.equal(c('LOAN_PAYMENTS', 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT'), 'ignore');
  assert.equal(c('TRANSFER_IN', 'TRANSFER_IN_ACCOUNT_TRANSFER'), 'ignore');
  assert.equal(c('TRANSFER_OUT', 'TRANSFER_OUT_SAVINGS'), 'saving');
});
test('AI summary holds only totals and recognised companies', () => {
  const s = JSON.stringify(aiSummary(a));
  const known = new Set(a.companies.map((c) => c.name));
  for (const t of demoData(now).transactions) { assert.ok(!s.includes(t.date)); if (!known.has(t.name)) assert.ok(!s.includes(t.name), t.name); }
  for (const x of demoData(now).accounts) assert.ok(!s.includes(x.name));
});
test('finds the companies behind the spending', () => {
  assert.ok(a.companies.length >= 9);
  assert.ok(a.companies.every((c) => TYPES[c.type] && c.monthly > 0));
  assert.equal(a.companies.find((c) => c.name === 'Verizon').monthly, 45);
  const e = analyze({ transactions: [{ date: '2026-12-20', amount: 9, name: 'TARGETED ADS LLC', personal_finance_category: { primary: 'GENERAL_SERVICES' } }] }, now);
  assert.equal(e.companies.length, 0);
  assert.equal(pickTypes([]).length, 3);
});
test('every kind of business is complete and its split is $100', () => {
  for (const [id, t] of Object.entries(TYPES)) { assert.equal(t.split.reduce((n, x) => n + x[1], 0), 100, id); assert.equal(t.split.at(-1)[0], 'Profit'); assert.equal(t.events.length, 3); for (const e of t.events) assert.ok(Math.abs(e[1]) > 0.035); }
  for (const c of COMPANIES) assert.ok(TYPES[c.type], c.name);
});
test('empty bank data does not crash', () => {
  const e = analyze({ accounts: [], transactions: [] }, now);
  assert.equal(e.spending, 0);
  assert.equal(buildDecisions(e).length, 10);
});
test('compound growth matches the closed form', () => {
  const end = grow(1000, 100, 0.07, 10).at(-1);
  const m = 1.07 ** (1 / 12) - 1;
  assert.ok(Math.abs(end.value - (1000 * 1.07 ** 10 + 100 * ((1.07 ** 10 - 1) / m))) < 0.01);
  assert.equal(end.paid, 13000);
});
test('each season has six company stories, one crash, then a rebound', () => {
  for (let s = 0; s < 300; s++) {
    const y = makeSeason(['cafe', 'streaming', 'grocery'], s);
    assert.equal(y.length, 8);
    const i = y.findIndex((x) => x.kind === 'crash');
    assert.equal(y[i + 1].kind, 'rebound');
    assert.equal(new Set(y.map((x) => x.headline)).size, 8);
    for (const x of y) { assert.ok(SLOTS.every((k) => Number.isFinite(x.returns[k]))); assert.notEqual(direction(x.returns[x.slot]), 'flat', x.headline); }
  }
});
test('trades never create or lose money, or go below zero', () => {
  let h = { cash: 1000, a: 0, b: 0, c: 0, index: 0 };
  h = trade(trade(trade(h, 'a', 700), 'b', 900), 'a', -100);
  assert.equal(worth(h), 1000); assert.equal(h.cash, 100); assert.equal(h.b, 300);
  assert.equal(trade(h, 'c', -50), h);
  assert.equal(applyReturns(h, { a: 0.1, b: 0, c: 0, index: 0 }).a, 660);
});
test('exchange matches best price first and rests what is left', () => {
  const book = { last: 20, bids: [{ price: 19, size: 5 }], asks: [{ price: 21, size: 5 }, { price: 22, size: 5 }] };
  const m = matchOrder(book, 'buy', 8);
  assert.deepEqual(m.fills, [{ price: 21, size: 5 }, { price: 22, size: 3 }]); assert.equal(m.book.last, 22);
  const l = matchOrder(book, 'buy', 8, 21);
  assert.equal(l.left, 3); assert.deepEqual(l.book.bids[0], { price: 21, size: 3, you: true });
  assert.equal(book.asks[0].size, 5);
});
test('owning more companies narrows the range of results', () => {
  const w = (n) => { const x = spread(n, 4); return x[950] - x[50]; };
  assert.ok(w(1) > w(10) && w(10) > w(50) * 0.99);
});
test('every shop can profit with good choices and lose with bad ones', () => {
  for (const type of Object.keys(SHOPS)) {
    const t = SHOPS[type]; let best = -1e9; let at;
    for (let price = t.min; price <= t.max; price += t.step) for (const quality of [1, 2, 3, 4, 5]) for (const staff of [1, 2, 3, 4, 5, 6]) for (const ads of [0, 2000, 5000]) {
      const p = runQuarter(newShop(type, 1), { price, quality, staff, ads }).last.profit; if (p > best) { best = p; at = { price, quality, staff, ads }; }
    }
    const start = runQuarter(newShop(type, 1), { price: t.price, quality: 3, staff: 3, ads: 2000 }).last.profit;
    console.log(type, 'best', Math.round(best), JSON.stringify(at), 'start', Math.round(start));
    assert.ok(best > 5000 && best < 40000, `${type} ${best}`);
    assert.ok(at.price > t.min && at.price < t.max);
    assert.ok(runQuarter(newShop(type, 1), { price: t.min, quality: 5, staff: 1, ads: 5000 }).last.profit < 0);
    let s = goPublic(runQuarter(newShop(type, 1), at), 0.3);
    assert.ok(s.raised > 0); const was = s.price;
    s = runQuarter(s, { price: t.max, quality: 1, staff: 1, ads: 0 });
    assert.ok(s.price < was, `${type} bad quarter should lower the price`);
  }
});
test('each decision has three options, one best, and best play beats worst', () => {
  const ds = buildDecisions(a);
  for (const d of ds) { assert.equal(d.options.length, 3); assert.equal(d.options.filter((o) => o.best).length, 1); }
  const net = (s) => s.cash + s.invested - s.debt;
  const start = { cash: 500, debt: 300, invested: 0, good: 0 };
  const best = ds.reduce((s, d) => applyOption(s, d.options.find((o) => o.best)), start);
  for (let i = 0; i < 3; i++) assert.ok(net(best) > net(ds.reduce((s, d) => applyOption(s, d.options[i]), start)));
  assert.equal(applyOption({ cash: 10, debt: 0, invested: 0, good: 0 }, { cash: -50 }).debt, 40);
});
