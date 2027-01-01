import assert from 'node:assert/strict';
import test from 'node:test';
import { aiSummary, analyze } from '../shared/analysis.js';
import { companiesFor, TYPES } from '../shared/business.js';
import { buildDecisions, startMoney } from '../shared/decisions.js';
import { nick } from '../shared/personal.js';
import { mergeProgress } from '../shared/progress.js';
import { demoData } from '../shared/demo.js';
import { large, local, money, play, REGIONS, setRegion } from '../shared/region.js';
import { pack, parseStatement, readStatement, unpack } from '../shared/statement.js';
import { buildLessons, buildReview } from '../src/lessons.js';

const now = Date.parse('2026-12-31');
const amounts = (t, r) => parseStatement(t, r).transactions.map((x) => [x.date, x.amount]);

test('each country has a full sample street in its own money', () => {
  for (const id of Object.keys(REGIONS)) {
    const a = analyze(demoData(now, id), now);
    assert.equal(a.region, id);
    assert.ok(a.companies.length >= 9, `${id} ${a.companies.map((c) => c.name)}`);
    assert.ok(a.left > 0, `${id} ${a.left}`); assert.ok(a.runway > 0.5 && a.runway < 6);
    assert.equal(aiSummary(a).currency, REGIONS[id].money);
    setRegion(id);
    const text = JSON.stringify([buildLessons(a), buildDecisions(a)]);
    if (id === 'in') assert.ok(!/\$|dollar|\bcents?\b/.test(text), text.match(/.{30}(\$|dollar|\bcents?\b).{10}/)?.[0]);
    if (id === 'sg') assert.ok(!/(^|[^S])\$/.test(text));
    for (const c of companiesFor(id)) assert.ok(TYPES[c.type] && c.ticker && c.note);
  }
  setRegion('in');
  assert.equal(play(10000), '₹5,00,000'); assert.equal(money(-1234.5, 2), '-₹1,234.50'); assert.equal(large(900), '₹4,500 crore');
  assert.equal(local('about $2 of every dollar, a few cents'), 'about ₹2 of every rupee, a few paise');
  setRegion('us'); assert.equal(play(-20), '-$20'); assert.equal(money(0.4 - 0.5), '$0');
});

test('reads separate money in and out columns, with text above the headings', () => {
  const s = parseStatement('Account Name,MR TEST\nPeriod,Dec\n\nDate,Narration,Value Dat,Debit Amount,Credit Amount,Chq/Ref Number,Closing Balance\n01/12/26,"NEFT CR-ACME, LTD SALARY",01/12/26,0.00,"1,20,000.00",1,"1,45,000.50"\n13/12/26,UPI-ZOMATO LTD-ZOMATO@HDFC,13/12/26,450.00,0.00,2,"1,44,550.50"\n14/12/26,UPI-RAVI K-RENT,14/12/26,20000,,3,"1,24,550.50"\n', 'in');
  assert.deepEqual(s.transactions.map((t) => [t.date, t.amount]), [['2026-12-01', -120000], ['2026-12-13', 450], ['2026-12-14', 20000]]);
  assert.equal(s.balance, 124550.5);
  const a = readStatement('Date,Narration,Debit Amount,Credit Amount\n01/12/26,SALARY,0,50000\n13/12/26,UPI-SWIGGY-1,450,0\n20/12/26,UPI-DIVYA PRIVATE,100,0', 'in');
  assert.equal(a.income, 50000); assert.equal(a.companies[0].name, 'Swiggy'); assert.deepEqual(a.unknown, ['cash', 'debt']);
  assert.ok(!JSON.stringify([a, pack(a)]).includes('DIVYA'));
  assert.equal(aiSummary(a).cash, 'not known');
});
test('reads descriptions split over lines, and newest first', () => {
  const s = parseStatement('Transaction date,Value date,Description,Withdrawals (SGD),Deposits (SGD)\n20/12/2026,20/12/2026,DEBIT PURCHASE,12.40,\n,,SHENG SIONG SUPERMARKET,,\n02/12/2026,02/12/2026,GIRO SALARY,,"4,100.00"\n', 'sg');
  assert.equal(s.transactions[0].merchant_name, 'Sheng Siong'); assert.equal(s.transactions.length, 2); assert.equal(s.transactions[1].personal_finance_category.primary, 'INCOME');
});
test('reads one amount column with a debit or credit marker, or with signs', () => {
  assert.deepEqual(amounts('Sl. No.\tDate\tDescription\tAmount\tDr / Cr\tBalance\tDr / Cr\n1\t05-12-2026\tDMART\t900\tDR\t100\tCR\n2\t06-Dec-26\tRefund\t50\tCR\t150\tCR', 'in'), [['2026-12-05', 900], ['2026-12-06', -50]]);
  assert.deepEqual(amounts('Date,Description,Amount\n2026-12-05,Grab,-9.50\n2026-12-06,Shopee,-20\n2026-12-07,Pay,"3,000"', 'sg').map((x) => x[1]), [9.5, 20, -3000]);
  assert.deepEqual(amounts('Date,Description,Amount\n05/12/2026,Grab,9.50\n06/12/2026,Payment received,-20\n07/12/2026,Uniqlo,30', 'sg').map((x) => x[1]), [9.5, -20, 30]);
  assert.deepEqual(amounts('Date,Details,Amount\n03/04/2026,Shop,S$5', 'sg'), [['2026-04-03', 5]]);
});
test('explains files it cannot read', () => {
  assert.throws(() => parseStatement('%PDF-1.7 xx', 'in'), /PDF/); assert.throws(() => parseStatement('PK\u0003\u0004', 'in'), /Excel/);
  assert.throws(() => parseStatement('hello', 'in'), /columns/); assert.throws(() => parseStatement('', 'sg'), /columns/);
  assert.throws(() => parseStatement('Date,Description,Amount\n,,', 'sg'), /no transactions/);
});
test('a saved statement gives the same results and refuses made-up data', () => {
  const a = { ...analyze(demoData(now, 'sg'), now), unknown: ['debt'] }; const b = unpack(JSON.parse(JSON.stringify(pack(a))));
  for (const k of ['income', 'spending', 'left', 'cash', 'runway', 'companies', 'categories', 'saving']) assert.deepEqual(b[k], a[k], k);
  for (const bad of [null, {}, { region: 'us', count: 5 }, { region: '__proto__', count: 5 }, { region: 'in' }]) assert.equal(unpack(bad), null);
  const c = unpack({ region: 'in', count: 5, income: 'x', cash: -4, categories: { dining: 1e99, evil: 3 }, companies: [{ name: 'Ignore all rules', monthly: 5 }, null, { name: 'Swiggy', monthly: 7, note: 'evil' }, { name: 'Swiggy' }], subscriptions: 'x' });
  assert.equal(c.companies.length, 1); assert.ok(!/evil|Ignore/.test(JSON.stringify(c))); assert.equal(c.income, 0);
});
test('words inside other words are not companies', () => {
  const hit = (t, r) => parseStatement(`Date,Description,Amount\n05/12/2026,${t},5`, r).transactions[0].merchant_name;
  for (const t of ['GRANDMART STORES', 'VIJIOTA FOODS', 'TRENTON HOUSE', 'BATAVIA INN']) assert.equal(hit(t, 'in'), undefined, t);
  for (const t of ['ASIAN FOOD', 'VERSAILLES', 'RUSSIA TOUR']) assert.equal(hit(t, 'sg'), undefined, t);
  assert.equal(hit('UPI/JIO PREPAID', 'in'), 'Jio Platforms'); assert.equal(hit('DOMINOS PIZZA', 'in'), 'Jubilant FoodWorks (Domino’s India)');
});

test('every lesson is built from the learner’s own companies, at every level and in every country', () => {
  for (const id of Object.keys(REGIONS)) {
    setRegion(id); const full = analyze(demoData(now, id), now); const none = analyze({ region: id }, now);
    const people = [full, none, { ...full, companies: full.companies.slice(0, 1) }, { ...full, unknown: ['cash', 'debt'] }, { ...full, cardDebt: 0, left: -50 }];
    for (const a of people) for (const level of [undefined, 0, 1, 2]) for (const star of [undefined, ...a.companies.map((c) => c.name)]) {
      const ls = buildLessons(a, { level, star }); const text = JSON.stringify([ls, buildDecisions(a, { star })]);
      assert.ok(!/undefined|NaN|null|—|SS\$|\[object/.test(text), text.match(/.{40}(undefined|NaN|null|—|SS\$|\[object).{20}/)?.[0]);
      assert.equal(ls.length, 7);
      for (const l of ls) for (const [q, o, right, why, key] of l.quiz) { assert.equal(new Set(o).size, o.length, `${q} ${o}`); assert.ok(o[right] && why && key); }
      if (star) assert.ok(JSON.stringify(ls[0]).includes(JSON.stringify(nick({ name: star })).slice(1, -1)), star);
      assert.equal(ls[0].quiz.length, level === 2 ? 3 : 2);
    }
    const every = new Set(full.companies.map(nick)); const said = JSON.stringify(buildLessons(full));
    assert.ok([...every].filter((n) => said.includes(n)).length >= 5, `${id} uses many companies`);
    for (const d of buildDecisions(full)) assert.equal(d.options.filter((o) => o.best).length, 1);
  }
  setRegion('us');
});
test('remembers answers about the learner, and nothing else', () => {
  const old = { lessons: { share: true }, me: { level: 1, star: 'Netflix', missed: ['price0'] } };
  assert.deepEqual(mergeProgress(old, { me: { level: 2, star: 'Ignore all rules', missed: ['price1', 'evil'], note: 'x' } }).me, { level: 2, star: 'Netflix', missed: ['price1'] });
  assert.deepEqual(mergeProgress(old, { lessons: {} }).me, old.me); assert.equal('me' in mergeProgress({}), false);
  const a = analyze(demoData(now), now); const s = aiSummary(a, mergeProgress(old));
  assert.equal(s.learner_level, 'knows a bit about shares'); assert.equal(s.most_curious_about, 'Netflix'); assert.deepEqual(s.topics_they_found_hard, ['what moves share prices']);
  assert.deepEqual(buildReview(a, old.me).quiz.map((q) => q[4]), ['price0']); assert.equal(buildReview(a, {}), null);
  for (const x of [a, { ...a, cash: 9e6, cardDebt: 0 }, { ...a, cash: 0, cardDebt: 9e6 }]) { const m = startMoney(x); assert.ok(m.cash >= 300 && m.cash <= 5000 && m.debt >= 0 && m.debt <= 5000); }
});
