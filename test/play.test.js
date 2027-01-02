import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze } from '../shared/analysis.js';
import { buildDecisions } from '../shared/decisions.js';
import { demoData } from '../shared/demo.js';
import { makeSeason, SLOTS, worth } from '../shared/exchange.js';
import { GOALS } from '../shared/goals.js';
import { clue, districts, happenings, kept100, ownMix, shopChoices } from '../shared/play.js';
import { canList, newShop, runQuarter, SHOPS } from '../shared/shop.js';

const now = Date.parse('2026-12-31'); const bad = /undefined|NaN|Infinity|null|false|—|SS\$|\[object/;
const people = ['us', 'in', 'sg'].map((r) => analyze(demoData(now, r), now)); const empty = analyze({ accounts: [], transactions: [] }, now);

test('the drive asks ten sound questions, new ones each time, in the order of the goal', () => {
  for (const a of [...people, empty, { ...empty, unknown: ['cash', 'debt'] }, { ...people[0], runway: 5, cardDebt: 0 }]) for (const goal of [undefined, ...Object.keys(GOALS)]) for (let round = 0; round < 5; round++) {
    const ds = buildDecisions(a, { goal }, round); assert.equal(ds.length, 10); assert.equal(new Set(ds.map((d) => d.q)).size, 10); assert.doesNotMatch(JSON.stringify(ds), bad);
    for (const d of ds) { assert.equal(d.options.length, 3); assert.equal(d.options.filter((o) => o.best).length, 1); for (const o of d.options) assert.ok(o.label.length <= 30, o.label); }
    if (a.companies.length) assert.notDeepEqual(ds, buildDecisions(a, { goal }, round + 1));
  }
  assert.match(buildDecisions(people[0], { goal: 'own' })[1].q, /% of what you own is in/); assert.match(buildDecisions(people[0], { goal: 'safe' })[1].q, /Your cash covers/);
});

test('what happens to the shop reads well and never makes it impossible to list', () => {
  for (const a of [...people, empty]) for (const type of Object.keys(SHOPS)) {
    const mine = shopChoices(a).find((c) => c.type === type); const ev = happenings(a, {}, type, mine); assert.equal(ev.length, 8); assert.doesNotMatch(JSON.stringify(ev.slice(1)), bad);
    const t = SHOPS[type]; let ok = false;
    for (let price = t.min; price <= t.max && !ok; price += t.step) for (const staff of [2, 3, 4, 5]) { let s = newShop(type, 3, ev); for (let q = 0; q < 4; q++) s = runQuarter(s, { price, quality: 3, staff, ads: 2000 }); if (canList(s)) { ok = true; assert.ok(Number.isInteger(kept100(s.history))); break; } }
    assert.ok(ok, type);
  }
  const mine = { ...people[0].companies[0], name: 'Starbucks', type: 'cafe', day: 5, visits: 4 }; assert.match(happenings(people[0], {}, 'cafe', mine)[1].title, /Fridays/);
});

test('the city uses their industries and their real mix', () => {
  for (const a of [...people, empty]) { const d = districts(a, {}); assert.ok(d.length >= 3); assert.equal(new Set(d.map((x) => x.id)).size, d.length); for (const ev of makeSeason(d.slice(0, 3).map((x) => x.id), 4)) assert.doesNotMatch(clue(ev, d[SLOTS.indexOf(ev.slot)]?.id), bad); }
  assert.equal(districts(people[0], {}, 'travel')[0].id, 'travel');
  const a = people[0]; const d = districts(a, { star: 'Nike' }).slice(0, 3); const m = ownMix(a, d); assert.equal(worth(m.mix), 10000); assert.ok(m.mix.index > m.mix.a && m.mix.a > 0); assert.equal(ownMix(people[1], d), null);
});
