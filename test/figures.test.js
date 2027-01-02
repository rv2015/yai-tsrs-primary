import assert from 'node:assert/strict';
import test from 'node:test';
import { aiSummary, analyze } from '../shared/analysis.js';
import { demoData } from '../shared/demo.js';
import { guide } from '../shared/agent.js';
import { figures, signals } from '../shared/figures.js';
import { pack, unpack } from '../shared/statement.js';

const now = Date.parse('2026-12-31'); const DAY = 86400000;
const near = (x, y, by = 1) => assert.ok(Math.abs(x - y) <= by, `${x} is not near ${y}`);

test('figures add up, in every country', () => {
  for (const r of ['us', 'in', 'sg']) {
    const a = analyze(demoData(now, r), now); const f = figures(a);
    assert.equal(f.net, a.cash + a.invested - a.cardDebt); near(f.needs + f.wants + f.saved, 100);
    near(f.companies.reduce((n, c) => n + c.share, 0), 100, 0.01); near(f.groups.reduce((n, c) => n + c.share, 0), 100, 0.01); near(f.profit, (f.total * f.margin) / 100, 0.01);
    assert.equal(f.flow.length, 3);
    // The three periods describe the same spending as the monthly average.
    near(f.flow.reduce((n, x) => n + x.out, 0) / (a.months * a.spending), 1, 0.03); near(f.flow.reduce((n, x) => n + x.in, 0) / (a.months * a.income), 1, 0.03);
    assert.equal(aiSummary(a).flow, undefined);
  }
});

test('only full periods are compared, and unknowns stay unknown', () => {
  const t = (days, amount, primary) => ({ date: new Date(now - days * DAY).toISOString().slice(0, 10), name: 'x', amount, personal_finance_category: { primary, detailed: primary } });
  const a = analyze({ source: 'statement', region: 'in', transactions: [t(2, 50, 'TRAVEL'), t(40, 70, 'TRAVEL'), t(40, -500, 'INCOME')], unknown: ['cash', 'debt'] }, now);
  assert.deepEqual(a.flow, [{ in: 0, out: 50 }]); const f = figures(a);
  for (const k of ['cash', 'debt', 'invested', 'net', 'runway', 'owed']) assert.equal(f[k], null, k);
  assert.deepEqual(f.flow, []);
  const none = figures(analyze({ accounts: [], transactions: [] }, now)); assert.equal(none.saved, null); assert.equal(none.margin, null); assert.doesNotMatch(JSON.stringify(none), /NaN/);
  assert.deepEqual(figures({ ...a, flow: undefined }).flow, []); // results saved before this page existed
});

test('a saved statement keeps its periods and ignores bad ones', () => {
  const a = analyze(demoData(now, 'sg'), now); assert.deepEqual(unpack(pack(a)).flow, a.flow);
  assert.deepEqual(unpack({ ...pack(a), flow: [{ in: -5, out: 'x' }, null, { in: 1e20 }, ...Array(20).fill({})] }).flow.slice(0, 3), [{ in: 0, out: 0 }, { in: 0, out: 0 }, { in: 1e11, out: 0 }]);
  assert.equal(unpack({ ...pack(a), flow: Array(40).fill({}) }).flow.length, 12);
  assert.deepEqual(unpack({ ...pack(a), flow: 'no' }).flow, []);
});

test('net worth over time, insights and regular payments come from real numbers', () => {
  for (const r of ['us', 'in', 'sg']) {
    const a = analyze(demoData(now, r), now); const f = figures(a, now); const p = f.path;
    assert.equal(p.now, f.net); assert.equal(p.months, 3); assert.equal(p.first, f.net - a.flow.reduce((n, x) => n + x.in - x.out, 0)); assert.equal(p.later, f.net + a.left * 6);
    near(f.cashPart + f.investedPart, 100); assert.equal(f.recentTotal, a.categories.reduce((n, c) => n + c.recent, 0)); near(f.recentTotal, a.flow.at(-1).out, 8);
    assert.ok(f.bills.length >= 5); assert.ok(f.bills.every((b) => b.due >= now - DAY && b.due < now + 32 * DAY), JSON.stringify(f.bills));
    for (const s of signals(a, f, (n) => `$${n}`)) { assert.doesNotMatch(JSON.stringify(s), /undefined|NaN|null|—/); assert.doesNotMatch(guide(a, {}, s.ask).answer, /didn’t catch/); }
    assert.doesNotMatch(JSON.stringify(aiSummary(a)), /Apartments|Residency|Room Rent/);
  }
  const a = analyze(demoData(now, 'in'), now); const s = unpack(pack({ ...a, unknown: ['debt'] })); const f = figures(s, now + 100 * DAY);
  assert.equal(f.net, null); assert.equal(f.path.kind, 'Cash'); assert.equal(f.leverage, null); assert.ok(f.recent.length); assert.ok(f.bills.length && f.bills.every((b) => b.due >= now + 99 * DAY)); assert.doesNotMatch(JSON.stringify(s.bills), /Residency/);
  const bare = figures({ ...a, bills: undefined, flow: undefined, categories: a.categories.map(({ id, label, monthly }) => ({ id, label, monthly })) }, now); assert.equal(bare.path, null); assert.equal(bare.recent, null); assert.deepEqual(bare.bills, []);
  assert.equal(figures(analyze({ accounts: [], transactions: [] }, now), now).cashPart, null);
});
