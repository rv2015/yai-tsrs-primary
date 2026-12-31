import assert from 'node:assert/strict';
import test from 'node:test';
import { aiSummary, analyze, classify } from '../shared/analysis.js';
import { applyOption, buildDecisions } from '../shared/decisions.js';
import { demoData } from '../shared/demo.js';
import { ASSETS, grow, makeScenario, normalizeMix, stepYear, total } from '../shared/market.js';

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
  assert.deepEqual(a.subscriptions.map((s) => s.name).sort(), ['Pulse Gym', 'StreamBox', 'TuneCloud Music']);
});
test('card payments and transfers are not counted as spending', () => {
  const c = (primary, detailed) => classify({ personal_finance_category: { primary, detailed } });
  assert.equal(c('LOAN_PAYMENTS', 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT'), 'ignore');
  assert.equal(c('TRANSFER_IN', 'TRANSFER_IN_ACCOUNT_TRANSFER'), 'ignore');
  assert.equal(c('TRANSFER_OUT', 'TRANSFER_OUT_SAVINGS'), 'saving');
});
test('AI summary leaks no merchants, accounts or dates', () => {
  const s = JSON.stringify(aiSummary(a));
  for (const t of demoData(now).transactions) assert.ok(!s.includes(t.name) && !s.includes(t.date));
  for (const x of demoData(now).accounts) assert.ok(!s.includes(x.name));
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
test('every scenario has one crash followed by a rebound', () => {
  for (let s = 0; s < 300; s++) {
    const y = makeScenario(s);
    const i = y.findIndex((x) => x.kind === 'crash');
    assert.equal(y.filter((x) => x.kind === 'crash').length, 1);
    assert.equal(y[i + 1].kind, 'rebound');
    assert.ok(y[i].returns.index < -0.1);
  }
});
test('simulated averages stay near their stated assumptions', () => {
  const mean = (id) => { let n = 0; let t = 0; for (let s = 0; s < 3000; s++) for (const y of makeScenario(s)) { t += y.returns[id]; n++; } return t / n; };
  assert.ok(Math.abs(mean('index') - 0.08) < 0.025, `index ${mean('index')}`);
  assert.ok(mean('bonds') > mean('cash') && mean('index') > mean('bonds'));
});
test('mix is normalised and money is conserved at zero return', () => {
  const zero = Object.fromEntries(ASSETS.map((x) => [x.id, 0]));
  assert.equal(normalizeMix({}).cash, 1);
  assert.ok(Math.abs(total(stepYear({ cash: 500 }, { index: 3, bonds: 1 }, 100, zero)) - 600) < 1e-9);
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
