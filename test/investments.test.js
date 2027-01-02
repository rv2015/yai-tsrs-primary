import assert from 'node:assert/strict';
import test from 'node:test';
import { guide, notices } from '../shared/agent.js';
import { aiSummary, analyze } from '../shared/analysis.js';
import { demoData } from '../shared/demo.js';
import { figures } from '../shared/figures.js';
import { readInvestments } from '../shared/investments.js';
import { cast } from '../shared/personal.js';

const now = Date.parse('2026-12-31'); const DAY = 86400000;
const t = (days, amount, name, detailed) => ({ date: new Date(now - days * DAY).toISOString().slice(0, 10), name, amount, personal_finance_category: { primary: detailed.match(/^(FOOD_AND_DRINK|TRAVEL|TRANSFER_OUT|INCOME)/)[0], detailed } });

test('every payment is accounted for, over a whole year', () => {
  const a = analyze({ source: 'plaid', transactions: [t(1, 120, 'KFC', 'FOOD_AND_DRINK_FAST_FOOD'), t(200, 240, 'Corner Bistro', 'FOOD_AND_DRINK_RESTAURANT'), t(355, 1200, 'Lake Lodge', 'TRAVEL_LODGING'), t(3, 500, 'Zelle to Jo Smith', 'TRANSFER_OUT_ACCOUNT_TRANSFER'), t(400, 9999, 'Too old', 'TRAVEL_LODGING'), t(20, -4000, 'Pay', 'INCOME_WAGES')] }, now);
  assert.equal(a.months > 11.5, true); assert.equal(a.count, 5); assert.deepEqual(a.companies.map((c) => c.ticker), ['YUM']);
  assert.deepEqual(a.places.map((p) => [p.name, p.type]), [['Lake Lodge', 'travel'], ['Corner Bistro', 'restaurant']]); // no people, no transfers
  const f = figures(a); assert.ok(Math.abs(f.total + f.places.reduce((n, p) => n + p.monthly, 0) - a.spending) <= 3);
  assert.doesNotMatch(JSON.stringify(aiSummary(a)), /Lake Lodge|Corner Bistro|Jo Smith/);
  for (const r of ['us', 'in', 'sg']) { const d = analyze(demoData(now, r), now); const g = figures(d); assert.ok(Math.abs(g.total + g.places.reduce((n, p) => n + p.monthly, 0) - d.spending) <= 12, r); }
});

test('with no company we know, lessons use the kinds of business they pay', () => {
  const a = analyze({ source: 'plaid', transactions: [t(1, 90, 'Corner Bistro', 'FOOD_AND_DRINK_RESTAURANT'), t(5, 300, 'Lake Lodge', 'TRAVEL_LODGING')] }, now); const c = cast(a);
  assert.equal(c.real, false); assert.deepEqual(c.all.map((x) => x.type).sort(), ['restaurant', 'travel']); assert.ok(c.all[0].monthly > 0); assert.doesNotMatch(JSON.stringify(c), /Bistro|Lodge/);
});

test('investments are grouped, and gaps stay gaps', () => {
  const s = (id, type, ticker, extra) => ({ security_id: id, name: `Name ${id}`, type, ticker_symbol: ticker, ...extra }); const h = (id, value, cost, code = 'USD') => ({ security_id: id, institution_value: value, cost_basis: cost, iso_currency_code: code });
  const own = readInvestments({ state: 'ok', securities: [s('a', 'equity', 'NKE'), s('b', 'etf', 'VTI'), s('c', 'cash', 'USD', { is_cash_equivalent: true }), s('d', 'mystery')], holdings: [h('a', 100, 80), h('a', 50, 40), h('b', 300, null), h('c', 20, 20), h('d', 10, 5), h('b', 999, 1, 'EUR'), h('gone', 0, 0)],
    activity: [{ type: 'buy', subtype: 'buy', amount: 100, fees: 1 }, { type: 'sell', subtype: 'sell', amount: -60 }, { type: 'cash', subtype: 'dividend', amount: -7 }, { type: 'fee', subtype: 'management fee', amount: 3 }, { type: 'cash', subtype: 'deposit', amount: -500 }] }, 'us');
  assert.deepEqual(own.holdings.map((x) => [x.ticker, x.kind, x.value, x.cost, x.company]), [['VTI', 'fund', 300, null, null], ['NKE', 'share', 150, 120, 'Nike'], [null, 'cash', 20, null, null], [null, 'other', 10, 5, null]]);
  assert.deepEqual(own.moves, { bought: 100, sold: 60, earned: 7, fees: 4, count: 5 }); assert.equal(own.foreign, 1);
  assert.deepEqual(readInvestments(undefined, 'us'), { state: 'none', foreign: 0, moves: null, holdings: [] });
});

test('Penny can explain what someone owns, without judging it', () => {
  const a = analyze(demoData(now, 'us'), now); const r = guide(a, {}, 'What do I already own?');
  assert.equal(r.cards[0].kind, 'bars'); assert.match(r.answer, /part owner of (Nike|Netflix)/); assert.match(r.answer, /go down/); assert.ok(notices(a, {}).some((n) => n.ask === 'What do I already own?'));
  assert.match(JSON.stringify(aiSummary(a)), /investments_they_own.*NKE/); assert.match(guide(analyze(demoData(now, 'in'), now), {}, 'show my investments').answer, /can’t see any/);
  assert.doesNotMatch(JSON.stringify(aiSummary({ ...a, own: { ...a.own, holdings: [{ name: 'Smith Family Trust', ticker: null, kind: 'other', value: 5 }] } })), /Smith/);
});
