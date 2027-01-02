import assert from 'node:assert/strict';
import test from 'node:test';
import { guide, notices, readRound, runAgent } from '../shared/agent.js';
import { companiesIn, makePlan, planDone, TOOLS } from '../shared/agent-tools.js';
import { analyze } from '../shared/analysis.js';
import { SYSTEM } from '../shared/coach-prompt.js';
import { demoData } from '../shared/demo.js';

const now = Date.parse('2026-12-31');
const people = ['us', 'in', 'sg'].map((r) => analyze(demoData(now, r), now));
const empty = analyze({ accounts: [], transactions: [], source: 'demo', region: 'us' }, now);
const a = people[0];
const clean = (o) => assert.doesNotMatch(JSON.stringify(o), /undefined|NaN|Infinity|—|\[object|SS\$/);

test('the built-in guide picks the right tool for what people ask', () => {
  const kinds = (q, p = {}, at) => { const r = guide(a, p, q, at); clean(r); assert.ok(r.answer); return [r.cards.map((c) => c.kind + (c.topic || c.go || '')).join(), r.set]; };
  const [x, y] = ['Nike', 'Kroger'];
  assert.equal(kinds(`How does ${x} make money?`)[0], 'bars');
  assert.match(guide(a, {}, `compare ${x} and ${y}`).steps[0], /Compared Nike and Kroger/);
  assert.deepEqual(kinds(`make ${x} my favourite`)[1], { star: x });
  assert.deepEqual(kinds('these lessons are too easy')[1], { level: 2 });
  assert.equal(kinds('quiz me on index funds')[0], 'quizspread');
  assert.equal(kinds('Quiz me', { me: { missed: ['price1'] } })[0], 'quizprice');
  assert.equal(kinds('play money drive')[0], 'opengame:drive');
  assert.equal(kinds('What should I do next?')[0], 'plan');
  assert.equal(kinds('Am I ready to invest?')[0], 'checks');
  assert.match(guide(a, {}, 'what if I invest $1,200 a month for 20 years').steps[0], /\$1,200 a month for 20 years/);
  assert.equal(kinds('explain this please', {}, 'market')[0], 'quizmarket');
  for (const q of ['which stock should I buy?', 'What are the best shares?', `should I buy ${x}`]) assert.match(guide(a, {}, q).answer, /never pick shares/);
  assert.match(guide(a, {}, 'pay my bill from my bank account').answer, /can’t move money/);
});

test('every suggestion and notice leads somewhere real, in every country', () => {
  for (const p of [...people, empty]) {
    let todo = ['Quiz me', 'hello', ...notices(p, { me: { missed: ['share0'] } }).map((n) => n.ask), ...p.companies.map((c) => `How does ${c.name} make money?`)]; const seen = new Set();
    while (todo.length && seen.size < 200) {
      const q = todo.pop(); if (seen.has(q)) continue; seen.add(q);
      const r = guide(p, {}, q); clean(r); if (q !== 'hello') assert.doesNotMatch(r.answer, /didn’t catch/, q);
      if (p.region === 'in') assert.doesNotMatch(r.answer + JSON.stringify(r.cards), /\$/);
      todo.push(...r.next);
    }
    clean(notices(p, {}));
  }
});

test('finds companies by any name', () => {
  for (const p of people) for (const c of p.companies) assert.equal(companiesIn(p, `tell me about ${c.name.toUpperCase()}?`)[0], c);
  assert.deepEqual(companiesIn(a, 'nothing here'), []);
});

test('the AI can use tools, see results and then answer', async () => {
  const sent = []; const say = ['{"use":[{"tool":"compare","with":{"first":"Nike","second":"Kroger"}},{"tool":"delete_everything","with":{}},{"tool":"set_favourite","with":{"name":"Nike"}}]}', 'Sure!\n{"use":[],"say":"Nike keeps more — look.","next":["Quiz me",7,"Why?","More"]}'];
  const r = await runAgent(async (m) => { sent.push(m); return say.shift(); }, a, {}, [{ role: 'user', content: 'hi' }]);
  assert.equal(r.answer, 'Nike keeps more, look.'); assert.deepEqual(r.next, ['Quiz me', 'Why?']); assert.deepEqual(r.set, { star: 'Nike' });
  assert.equal(r.steps.length, 2); assert.equal(r.cards.length, 1); assert.match(sent[1].at(-1).content, /keeps_of_every_100/);
});

test('the AI cannot loop forever, and bad replies are survived', async () => {
  let n = 0; const r = await runAgent(async () => { n++; return '{"use":[{"tool":"my_companies","with":null}]}'; }, a, {}, []);
  assert.equal(n, 4); assert.equal(r.cards.length, 1); assert.ok(r.answer);
  assert.equal(readRound('Just words').say, 'Just words');
  assert.equal(readRound('{"use":[],"say":"Cut \\"off\\" here","next":["a').say, 'Cut "off" here');
  await assert.rejects(runAgent(async () => '{"use":[', a, {}, []));
});

test('tools refuse bad input', () => {
  for (const p of [...people, empty]) for (const t of Object.values(TOOLS)) for (const x of [{}, { name: 'constructor', topic: '__proto__', game: 'toString', level: '2', monthly: 'x', first: null, second: [] }, { monthly: 1e99, years: -4 }]) clean(t.run(p, x, {}));
  assert.ok(TOOLS.growth.run(a, { monthly: 1e99, years: 1e9 }).data.years <= 50);
  for (const id of Object.keys(TOOLS)) assert.match(SYSTEM, new RegExp(`- ${id} `));
});

test('the plan ticks itself off', () => {
  const p = makePlan(a, {}); assert.equal(p[0].id, 'setup'); assert.equal(planDone('setup', {}), false);
  assert.equal(planDone('setup', { me: { level: 0, star: 'Nike' } }), true); assert.equal(planDone('lesson:share', { lessons: { share: true } }), true); assert.equal(planDone('game:city', { city: 3 }), true);
  assert.equal(makePlan(a, { me: { level: 0, star: 'Nike', missed: ['share0'] } })[0].id, 'review');
});
