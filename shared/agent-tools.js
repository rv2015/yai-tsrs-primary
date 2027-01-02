// What Penny can do. Each tool reads the learner's own data or asks the app to do something, and nothing here can move money.
// The AI chooses tools by name. The built-in guide in agent.js uses the same ones when there is no AI.
import { FITS } from './goals.js';
import { KINDS } from './investments.js';
import { TOPICS } from './analysis.js';
import { profitShare, TYPES } from './business.js';
import { grow } from './market.js';
import { kept, nick } from './personal.js';
import { LESSONS } from './progress.js';
import { moneyIn, regionOf, wordsIn } from './region.js';

export const GAMES = { shop: 'Run the Business', city: 'Stock City', drive: 'Money Drive' };
export const LEVELS = ['New to this', 'Knows a bit', 'Fairly confident'];
const title = (id) => TOPICS[id];
const cash = (a) => (n, d) => moneyIn(regionOf(a.region), n, d);
const say = (a, t) => wordsIn(regionOf(a.region), t);
const clean = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();

// Finds the companies someone pays by any of their names: "Zudio" and "Trent" are the same company. Earliest mention first.
export function companiesIn(a, text) {
  const t = ` ${clean(text)} `;
  const at = (c) => Math.min(...[nick(c), c.name, c.name.split(' (')[0], ...(c.name.match(/\(([^)]+)/)?.[1].split(',') || [])]
    .map(clean).filter((n) => n.length > 1).flatMap((n) => [n, n.replace(/ s$/, ''), n.split(' ')[0].length > 4 ? n.split(' ')[0] : n]).map((n) => t.indexOf(` ${n} `)).filter((i) => i >= 0), Infinity);
  return a.companies.map((c) => [c, at(c)]).filter((x) => x[1] < Infinity).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
}
const unknownCompany = (a, name) => ({ error: `${String(name || 'That').slice(0, 40)} is not in the companies they pay. They pay: ${a.companies.map(nick).join(', ') || 'none we recognise'}.` });
const topic = (id) => (LESSONS.includes(id) ? id : null);

export function checks(a) {
  const $ = cash(a); const no = (k) => a.unknown?.includes(k); const card = regionOf(a.region).card;
  return [
    no('debt') ? ['Card debt', null, 'Your statement does not show it. Check it yourself.'] : a.cardDebt > 0 ? ['Card debt', false, `${$(a.cardDebt)} owed. Cards often charge about ${card} a year.`] : ['Card debt', true, 'None that we can see.'],
    no('cash') ? ['Emergency cash', null, 'Your statement does not show your balance. Three months of needs is a common aim.'] : ['Emergency cash', a.runway >= 3, `Covers about ${a.runway} ${a.runway === 1 ? 'month' : 'months'} of needs. Three or more is a common aim.`],
    ['Money left each month', a.left > 0, a.left > 0 ? `About ${$(a.left)}.` : 'Nothing left over on average.'],
  ];
}

const names = '"a company they pay"';
export const owns = (a) => a.own?.holdings || [];
export const TOOLS = {
  my_companies: { with: '{}', what: 'Ranks the companies they pay by monthly spend, with the profit a typical business like it keeps.',
    run: (a) => {
      if (!a.companies.length) return { error: 'No well-known public companies in their data yet.' };
      const $ = cash(a); const list = [...a.companies].sort((x, y) => y.monthly - x.monthly).slice(0, 7);
      return { step: `Went through ${a.companies.length} ${a.companies.length === 1 ? 'company' : 'companies'} you pay`, card: { kind: 'bars', title: 'What you pay each month', rows: list.map((c) => [nick(c), c.monthly, $(c.monthly)]) },
        data: list.map((c) => ({ company: nick(c), kind: TYPES[c.type].noun, paid_a_month: $(c.monthly), typical_profit_from_that: $(kept(c), 2) })) };
    } },
  company: { with: `{"name":${names}}`, what: 'How one company they pay makes money, where their money goes and what could move its shares.',
    run: (a, { name }) => {
      const c = companiesIn(a, name)[0]; if (!c) return unknownCompany(a, name);
      const $ = cash(a); const t = TYPES[c.type]; const m = Math.max(c.monthly, 1);
      return { step: `Opened up ${nick(c)}`, company: c, card: { kind: 'bars', title: `Where ${$(m)} a month goes`, rows: t.split.map(([n, s]) => [n, s, $((m * s) / 100, m < 1000 ? 2 : 0), n === 'Profit']), note: `Typical for ${t.label.toLowerCase()}, rounded. Not ${nick(c)}’s real accounts.` },
        data: { company: c.name, kind: t.noun, how_it_earns: say(a, `${t.how} ${c.note}`), paid_a_month: $(c.monthly), paid_a_year: $(c.monthly * 12), typical_split_of_100: Object.fromEntries(t.split), typical_profit_from_their_month: $(kept(c), 2), example_news_that_moves_this_industry: t.events.map(([h, up, why]) => ({ news: say(a, h), shares: up > 0 ? 'usually up' : 'usually down', why: say(a, why) })) } };
    } },
  compare: { with: `{"first":${names},"second":${names}}`, what: 'Puts two companies they pay side by side: what each keeps from the same spending.',
    run: (a, { first, second }) => {
      const pair = [first, second].map((n) => companiesIn(a, n)[0]); const gone = pair.findIndex((c) => !c);
      if (gone >= 0) return unknownCompany(a, [first, second][gone]); if (pair[0] === pair[1]) return { error: 'Those are the same company.' };
      const $ = cash(a);
      return { step: `Compared ${pair.map(nick).join(' and ')}`, pair, card: { kind: 'bars', title: `Kept as profit from every ${$(100)} of sales`, rows: pair.map((c) => [nick(c), profitShare(c.type), $(profitShare(c.type)), true]), note: 'Typical for each kind of business, rounded. Not their real accounts.' },
        data: pair.map((c) => ({ company: nick(c), kind: TYPES[c.type].noun, keeps_of_every_100: profitShare(c.type), biggest_cost: TYPES[c.type].split[0][0], they_pay_a_month: $(c.monthly), typical_profit_from_that: $(kept(c), 2) })) };
    } },
  my_investments: { with: '{}', what: 'Shows the investments they already own, how much sits in each, and what they bought, sold and earned in the last year.',
    run: (a) => {
      const list = owns(a); const $ = cash(a); if (!list.length) return { error: 'No investments in their data. They may have some elsewhere.' };
      const all = list.reduce((n, h) => n + h.value, 0); const top = list[0]; const part = Math.round((top.value / all) * 100); const both = list.filter((h) => h.company && a.companies.some((c) => c.name === h.company));
      return { step: `Looked at the ${list.length} ${list.length === 1 ? 'thing' : 'things'} you own`, top, part, both, all: $(all), card: { kind: 'bars', title: 'What you own today', rows: list.slice(0, 7).map((h) => [h.name, h.value, $(h.value)]), note: 'Values come from your investment accounts and can be a day or more old.' },
        data: { total: $(all), holdings: list.slice(0, 10).map((h) => ({ ...(h.ticker && { name: h.name, symbol: h.ticker }), kind: KINDS[h.kind], value: $(h.value), part_of_total: `${Math.round((h.value / all) * 100)}%` })), companies_they_both_pay_and_own: both.map((h) => h.name), last_year: a.own.moves && { bought: $(a.own.moves.bought), sold: $(a.own.moves.sold), dividends_and_interest: $(a.own.moves.earned), fees: $(a.own.moves.fees) } } };
    } },
  growth: { with: '{"monthly":number,"years":number}', what: 'Shows what putting in an amount every month could become at made-up yearly growth rates.',
    run: (a, x) => {
      const r = regionOf(a.region); const $ = cash(a); const monthly = Math.min(1e5 * r.scale, Math.max(1, Math.round(Number(x.monthly) || 0))); const years = Math.min(50, Math.max(1, Math.round(Number(x.years) || 10)));
      if (!(Number(x.monthly) > 0)) return { error: 'Ask how much a month.' };
      const end = (rate) => grow(0, monthly, rate, years).at(-1).value; const paid = monthly * 12 * years; const rows = [['You put in', paid], ['If it lost 2% a year', end(-0.02)], ['If it grew 3% a year', end(0.03)], ['If it grew 6% a year', end(0.06)]];
      return { step: `Worked out ${$(monthly)} a month for ${years} ${years === 1 ? 'year' : 'years'}`, card: { kind: 'bars', title: `${$(monthly)} a month for ${years} ${years === 1 ? 'year' : 'years'}`, rows: rows.map(([n, v], i) => [n, v, $(v), i > 0]), note: 'The growth rates are made up, and real results jump around. No fees, tax or rising prices included.' },
        data: { monthly: $(monthly), years, results: Object.fromEntries(rows.map(([n, v]) => [n, $(v)])), warning: 'Made-up rates, not predictions.' } };
    } },
  ready_to_invest: { with: '{}', what: 'Checks card debt, emergency cash and money left over, which usually come before investing.',
    run: (a) => { const list = checks(a); return { step: 'Checked your money basics', list, card: { kind: 'checks', title: 'Before investing', rows: list }, data: list.map(([what, ok, text]) => ({ what, fine: ok === null ? 'not known' : ok, text })) }; } },
  my_progress: { with: '{}', what: 'Shows finished lessons, hard topics, games tried and a plan of what to do next.',
    run: (a, _, p) => {
      const plan = makePlan(a, p); const done = LESSONS.filter((id) => p?.lessons?.[id]);
      return { step: 'Looked at what you have learned so far', plan, done: done.length, card: { kind: 'plan', title: 'Your next steps', rows: plan },
        data: { lessons_finished: done.map(title), questions_to_try_again: p?.me?.missed?.length || 0, games_played: Object.keys(GAMES).filter((g) => p?.[g]).map((g) => GAMES[g]), suggested_next: plan.map((s) => s.text) } };
    } },
  quiz: { with: `{"topic":one of ${LESSONS.join('|')}}`, what: `Asks them one question right in the chat. Topics: ${LESSONS.map((id) => `${id} = ${TOPICS[id]}`).join(', ')}.`,
    run: (a, x) => (topic(x.topic) ? { step: `Picked a question about ${title(x.topic)}`, card: { kind: 'quiz', topic: x.topic }, data: 'The question is now on their screen. Do not write your own question.' } : { error: 'Unknown topic.' }) },
  open_lesson: { with: '{"topic":same topics as quiz}', what: 'Puts a button in the chat that opens a lesson.',
    run: (a, x) => (topic(x.topic) ? { step: `Found your lesson on ${title(x.topic)}`, card: { kind: 'open', go: `lesson:${x.topic}` }, data: 'A button for the lesson is on their screen.' } : { error: 'Unknown topic.' }) },
  start_game: { with: `{"game":one of ${Object.keys(GAMES).join('|')}}`, what: 'Puts a button in the chat that starts a 3D game: shop = run a shop and sell shares in it, city = trade on the news, drive = debt, saving and scams.',
    run: (a, x) => (Object.hasOwn(GAMES, x.game) ? { step: `Got ${GAMES[x.game]} ready`, card: { kind: 'open', go: `game:${x.game}` }, data: 'A button for the game is on their screen.' } : { error: 'Unknown game.' }) },
  set_favourite: { with: `{"name":${names}}`, what: 'Rebuilds every lesson and game around one company they pay.',
    run: (a, { name }) => { const c = companiesIn(a, name)[0]; return c ? { step: `Rebuilt your lessons around ${nick(c)}`, company: c, set: { star: c.name }, data: 'Done. They can undo it.' } : unknownCompany(a, name); } },
  set_level: { with: '{"level":0|1|2}', what: '0 = new to this, 1 = knows a bit, 2 = fairly confident. Changes how deep the lessons go.',
    run: (a, x) => ([0, 1, 2].includes(x.level) ? { step: `Set your lessons to “${LEVELS[x.level]}”`, set: { level: x.level }, data: 'Done. They can undo it.' } : { error: 'Level must be 0, 1 or 2.' }) },
};

// What to do next, best first. Steps tick themselves off from real progress.
export function makePlan(a, p = {}) {
  const me = p.me || {}; const [fit, play] = FITS[me.goal] || [[], null]; const next = [...new Set([...fit, ...LESSONS])].filter((id) => !p.lessons?.[id]).slice(0, 2); const n = me.missed?.length || 0;
  const game = [play, ...Object.keys(GAMES)].find((g) => g && !p[g]);
  return [
    (me.level == null || (a.companies.length > 0 && !me.star)) && { id: 'setup', text: 'Tell me what you know', why: 'Two taps, and every lesson fits you' },
    n > 0 && { id: 'review', text: `Try ${n === 1 ? 'a question' : `${n} questions`} again`, why: 'These tripped you up last time' },
    next[0] && { id: `lesson:${next[0]}`, text: `Learn about ${title(next[0])}`, why: fit.includes(next[0]) ? 'Fits your goal' : 'Your next lesson' },
    game && { id: `game:${game}`, text: `Play ${GAMES[game]}`, why: { shop: 'See profit from the owner’s side', city: 'Practise reading the news', drive: 'Practise the basics first' }[game] },
    next[1] && { id: `lesson:${next[1]}`, text: `Learn about ${title(next[1])}`, why: 'Then this one' },
  ].filter(Boolean).slice(0, 3);
}
export function planDone(id, p = {}, a) {
  const [kind, x] = id.split(':'); const me = p.me || {};
  return kind === 'lesson' ? Boolean(p.lessons?.[x]) : kind === 'game' ? Boolean(p[x]) : kind === 'review' ? !me.missed?.length : me.level != null && Boolean(me.star || !a?.companies.length);
}
