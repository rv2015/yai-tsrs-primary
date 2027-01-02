import assert from 'node:assert/strict';
import test from 'node:test';
import { guide, notices } from '../shared/agent.js';
import { makePlan } from '../shared/agent-tools.js';
import { aiSummary, analyze } from '../shared/analysis.js';
import { demoData } from '../shared/demo.js';
import { GOALS } from '../shared/goals.js';
import { aimFor, facts } from '../shared/personal.js';
import { mergeProgress } from '../shared/progress.js';
import { pack, unpack } from '../shared/statement.js';

const now = Date.parse('2026-12-31'); const DAY = 86400000; const bad = /undefined|NaN|Infinity|null|—|SS\$|\[object/;
const pay = (days, amount, name) => { const d = new Date(now - days * DAY).toISOString().slice(0, 10); return { date: d, name, amount, personal_finance_category: { primary: 'FOOD_AND_DRINK', detailed: 'FOOD_AND_DRINK_COFFEE' } }; };

test('habits and changes come from the payments themselves', () => {
  const weekly = Array.from({ length: 12 }, (_, i) => pay(i * 7 + 6, 5, 'Starbucks')); // every Friday
  const a = analyze({ source: 'plaid', transactions: [...weekly, pay(3, 90, 'Nike'), pay(80, 30, 'Nike')] }, now); const c = Object.fromEntries(a.companies.map((x) => [x.name, x]));
  assert.equal(c.Starbucks.day, 5); assert.equal(c.Nike.day, undefined); assert.equal(c.Nike.recent, 90); assert.equal(c.Nike.times, 1);
  const f = facts(a); assert.match(f.find((x) => x.id === 'often').text, /4 times a month, most often on Fridays/); assert.match(f.find((x) => x.id === 'moved').title, /Nike got more/);
  const even = analyze({ source: 'plaid', transactions: Array.from({ length: 21 }, (_, i) => pay(i, 5, 'Starbucks')) }, now); assert.equal(even.companies[0].day, undefined);
});

test('every fact, aim and plan reads well, in every country and for every goal', () => {
  const none = analyze({ accounts: [], transactions: [] }, now);
  for (const a of [...['us', 'in', 'sg'].map((r) => analyze(demoData(now, r), now)), none, { ...none, unknown: ['cash', 'debt'] }, unpack(pack(analyze(demoData(now, 'in'), now)))]) {
    for (const x of [...facts(a), ...notices(a, {})]) { assert.doesNotMatch(JSON.stringify(x), bad); assert.doesNotMatch(guide(a, {}, x.ask).answer, /didn’t catch/, x.ask); if (a.region === 'in') assert.doesNotMatch(JSON.stringify(x), /\$/); }
    const aims = Object.keys(GOALS).map((g) => aimFor(g, a)); for (const x of aims) { assert.ok(x.lines.length); assert.doesNotMatch(JSON.stringify(x), bad); } assert.equal(new Set(aims.map((x) => x.title)).size, 4);
  }
  const a = analyze(demoData(now), now); assert.equal(makePlan(a, { me: { level: 0, star: 'Nike', goal: 'safe' } })[0].id, 'lesson:basics'); assert.equal(makePlan(a, { me: { level: 0, star: 'Nike', goal: 'business' } })[1].id, 'game:shop');
  assert.equal(aimFor('safe', a, {}, { lessons: { basics: true, spread: true } }).go, 'game:drive');
});

test('the goal is saved, unknown goals are not, and habits stay out of the AI', () => {
  assert.equal(mergeProgress({ me: { goal: 'own' } }).me.goal, 'own'); for (const goal of ['__proto__', 'evil', 3]) assert.equal(mergeProgress({ me: { goal } }).me, undefined);
  const a = analyze(demoData(now), now); const s = aiSummary(a, { me: { goal: 'own' } }); assert.equal(s.their_goal, GOALS.own); assert.doesNotMatch(JSON.stringify(s), /visits|recent|"day"/);
});
