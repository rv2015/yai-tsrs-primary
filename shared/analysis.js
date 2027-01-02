import { findCompanies, findPlaces, TYPES } from './business.js';
import { KINDS, readInvestments } from './investments.js';
import { GOALS } from './goals.js';
import { moneyIn, regionOf } from './region.js';

const DAY = 86400000;
const MONTH = 30;
const YEAR = 12; // months
const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
const r0 = (n) => Math.round(n);

export const LABELS = {
  housing: 'Rent and bills', groceries: 'Groceries', transport: 'Transport', health: 'Health', debt: 'Loan payments',
  dining: 'Eating out', shopping: 'Shopping', fun: 'Entertainment', travel: 'Travel', personal: 'Personal care',
  fees: 'Fees and interest', other: 'Everything else',
};
export const TOPICS = { share: 'owning shares', business: 'sales, costs and profit', price: 'what moves share prices', market: 'how exchanges work', read: 'reading company reports', spread: 'diversification and index funds', basics: 'being ready to invest' };
const GROUP = {
  housing: 'needs', groceries: 'needs', transport: 'needs', health: 'needs', debt: 'needs', fees: 'needs',
  dining: 'wants', shopping: 'wants', fun: 'wants', travel: 'wants', personal: 'wants', other: 'wants',
};

export function classify(t) {
  const p = t.personal_finance_category?.primary || '';
  const d = t.personal_finance_category?.detailed || '';
  if (p === 'INCOME') return 'income';
  if (/^TRANSFER_OUT.*(SAVINGS|INVESTMENT)/.test(d)) return 'saving';
  if (p.startsWith('TRANSFER')) return 'ignore';
  // Card bills repay purchases that are already counted individually.
  if (/CREDIT_CARD_PAYMENT/.test(d)) return 'ignore';
  if (p === 'LOAN_PAYMENTS') return 'debt';
  if (p === 'BANK_FEES') return 'fees';
  if (p === 'RENT_AND_UTILITIES') return 'housing';
  if (p === 'FOOD_AND_DRINK') return /GROCERIES/.test(d) ? 'groceries' : 'dining';
  if (p === 'TRANSPORTATION') return 'transport';
  if (p === 'MEDICAL') return 'health';
  if (p === 'GENERAL_MERCHANDISE') return 'shopping';
  if (p === 'ENTERTAINMENT') return 'fun';
  if (p === 'TRAVEL') return 'travel';
  if (p === 'PERSONAL_CARE') return 'personal';
  return 'other';
}

// Same merchant, similar amount, roughly monthly.
// One that stopped a while ago no longer counts.
const SUBS = ['fun', 'personal', 'other', 'shopping'];
export function findSubscriptions(rows, now = Date.now(), cats = SUBS) {
  const by = new Map();
  for (const t of rows) {
    if (!cats.includes(t.cat) || t.amount <= 0) continue;
    const k = t.merchant_name || t.name;
    by.set(k, [...(by.get(k) || []), t]);
  }
  const out = [];
  for (const [name, list] of by) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.time - b.time);
    if (now - list.at(-1).time > 45 * DAY) continue;
    const mean = sum(list, (t) => t.amount) / list.length;
    const steady = list.every((t) => Math.abs(t.amount - mean) <= mean * 0.1);
    const monthly = list.every((t, i) => !i || (t.time - list[i - 1].time) / DAY >= 25 && (t.time - list[i - 1].time) / DAY <= 36);
    if (steady && monthly) out.push({ name, monthly: Math.round(mean * 100) / 100, next: new Date(list.at(-1).time + 30.4 * DAY).toISOString().slice(0, 10) });
  }
  return out.sort((a, b) => b.monthly - a.monthly);
}

// `totals` replaces the transactions when only monthly totals were kept, as with an uploaded statement.
// `unknown` lists what the source cannot tell us, so the app does not show a made-up zero.
export function analyze({ accounts = [], transactions = [], source, region, totals, unknown = [], investments }, now = Date.now()) {
  const place = regionOf(region); const fmt = (n) => moneyIn(place, n);
  const rows = transactions
    .filter((t) => !t.pending)
    .map((t) => ({ ...t, time: Date.parse(t.date), cat: classify(t) }))
    .filter((t) => now - t.time <= 366 * DAY);
  const oldest = rows.length ? Math.min(...rows.map((t) => t.time)) : now;
  const months = totals?.months || Math.max(1, Math.min(YEAR, (Math.floor((now - oldest) / DAY) + 1) / MONTH));

  const monthlyOf = (c) => (totals ? { ...totals.categories, income: -totals.income, saving: totals.saving }[c] || 0 : sum(rows.filter((t) => t.cat === c), (t) => t.amount) / months);
  // How many payments of each kind, and how much in the last 30 days.
  const countOf = (id) => { if (totals) return totals.detail?.[id] || {}; const list = rows.filter((t) => t.cat === id); return { count: list.filter((t) => t.amount > 0).length, recent: r0(Math.max(0, sum(list.filter((t) => now - t.time < MONTH * DAY), (t) => t.amount))) }; };
  const income = Math.max(0, -monthlyOf('income'));
  const saving = Math.max(0, monthlyOf('saving'));
  const categories = Object.keys(LABELS)
    .map((id) => ({ id, label: LABELS[id], group: GROUP[id], monthly: r0(Math.max(0, monthlyOf(id))), ...countOf(id) }))
    .filter((c) => c.monthly > 0)
    .sort((a, b) => b.monthly - a.monthly);
  const of = (id) => categories.find((c) => c.id === id)?.monthly || 0;
  const needs = sum(categories.filter((c) => c.group === 'needs'), (c) => c.monthly);
  const wants = sum(categories.filter((c) => c.group === 'wants'), (c) => c.monthly);
  const spending = needs + wants;

  const bal = (type) => sum(accounts.filter((a) => a.type === type), (a) => a.balances?.current || 0);
  const cash = totals ? totals.cash : bal('depository');
  const cardDebt = Math.max(0, bal('credit'));
  const invested = bal('investment') + bal('brokerage');
  const own = readInvestments(investments, place.id); const held = sum(own.holdings, (h) => h.value);
  const left = r0(income - spending);
  const runway = needs > 0 ? cash / needs : 0;
  const subscriptions = totals?.subscriptions || findSubscriptions(rows, now);
  const bills = totals ? totals.bills || [] : findSubscriptions(rows, now, [...SUBS, 'housing', 'debt', 'transport', 'health', 'fees']);
  const subsTotal = sum(subscriptions, (s) => s.monthly);

  // Money in and out for each full 30 days, oldest first. Bank days are whole days, so the edge gets a little slack.
  const flow = totals ? totals.flow || [] : Array.from({ length: YEAR }, (_, i) => YEAR - 1 - i).filter((i) => rows.length && (!i || (now - oldest) / DAY >= (i + 1) * 30 - 3)).map((i) => {
    const part = rows.filter((t) => { const d = Math.max(0, Math.floor((now - t.time) / DAY)); return d >= i * 30 && d < (i + 1) * 30; });
    return { in: r0(Math.max(0, -sum(part.filter((t) => t.cat === 'income'), (t) => t.amount))), out: r0(Math.max(0, sum(part.filter((t) => GROUP[t.cat]), (t) => t.amount))) };
  });

  const insights = [];
  if (cardDebt > 0 && of('fees') > 0)
    insights.push({ id: 'debt', title: 'Your cards are charging you', value: of('fees'), text: `You carry ${fmt(cardDebt)} on cards and pay about ${fmt(of('fees'))} a month in fees and interest. Paying that down is a certain saving, which no investment can promise.`, lesson: 'debt' });
  if (runway < 3 && !unknown.includes('cash'))
    insights.push({ id: 'fund', title: 'Your safety net is thin', value: runway, text: `Your cash covers about ${runway.toFixed(1)} months of needs. Three to six months is a common target before taking bigger investing risks.`, lesson: 'fund' });
  if (income && of('dining') > income * 0.06)
    insights.push({ id: 'dining', title: 'Eating out adds up', value: of('dining'), text: `About ${fmt(of('dining'))} a month goes on eating out. Cutting a quarter frees up ${fmt(of('dining') * 0.25)} a month.`, lesson: 'budget' });
  if (subscriptions.length)
    insights.push({ id: 'subs', title: `${subscriptions.length} repeating ${subscriptions.length === 1 ? 'payment' : 'payments'} found`, value: subsTotal, text: `${subscriptions.slice(0, 3).map((s) => s.name).join(', ')} cost ${fmt(subsTotal)} a month, or ${fmt(subsTotal * 12)} a year. Keep the ones you use.`, lesson: 'budget' });
  if (left > 0)
    insights.push({ id: 'surplus', title: 'You have room to grow', value: left, text: `After spending, about ${fmt(left)} a month is left. Giving it a job is where investing starts.`, lesson: 'compound' });
  else if (income)
    insights.push({ id: 'gap', title: 'More is going out than coming in', value: left, text: `You spend about ${fmt(-left)} a month more than you earn. Close that gap before investing.`, lesson: 'budget' });

  return {
    source, region: place.id, unknown, months: Math.round(months * 10) / 10, count: totals?.count || rows.length,
    income: r0(income), spending, needs, wants, left, saving: r0(saving),
    cash: r0(cash), cardDebt: r0(cardDebt), invested: r0(invested || held),
    runway: Math.round(runway * 10) / 10, companies: totals?.companies || findCompanies(rows, months, place.id, now), categories, subscriptions, subsTotal: r0(subsTotal), insights, flow, bills, accounts: totals ? 1 : accounts.length,
    places: totals ? [] : findPlaces(rows, months, place.id, LABELS), own,
  };
}

// The only bank data the AI model receives: rounded totals and the well-known companies we recognised.
// No personal names, dates, account details, single transactions or unrecognised shops.
// With `progress` it also gets the learner's level, favourite company and lessons, so answers fit them.
export function aiSummary(a, progress) {
  const place = regionOf(a.region); const hide = (k, v) => (a.unknown?.includes(k) ? 'not known' : v);
  const me = progress?.me || {}; const done = Object.keys(progress?.lessons || {});
  return {
    ...(me.level != null && { learner_level: ['new to shares', 'knows a bit about shares', 'fairly confident about shares'][me.level] }),
    ...(a.companies.some((c) => c.name === me.star) && { most_curious_about: me.star }),
    ...(Object.hasOwn(GOALS, me.goal) && { their_goal: GOALS[me.goal] }),
    ...(done.length && { lessons_finished: done.map((id) => TOPICS[id]).filter(Boolean) }),
    ...(me.missed?.length && { topics_they_found_hard: [...new Set(me.missed.map((id) => TOPICS[id.slice(0, -1)]))].filter(Boolean) }),
    country: place.name, currency: place.money,
    monthly_income: a.income, monthly_needs: a.needs, monthly_wants: a.wants, monthly_left_over: a.left,
    monthly_moved_to_savings: a.saving, cash: hide('cash', a.cash), credit_card_debt: hide('debt', a.cardDebt), invested: hide('debt', a.invested),
    months_of_needs_covered: hide('cash', a.runway), repeating_payments_count: a.subscriptions.length, repeating_payments_monthly: a.subsTotal,
    public_companies_they_buy_from: a.companies.map((c) => ({ name: c.name, kind: TYPES[c.type].label, monthly_spend: c.monthly })),
    ...(a.own?.holdings.length && { investments_they_own: a.own.holdings.slice(0, 10).map((h) => ({ kind: KINDS[h.kind], ...(h.ticker && { name: h.name, symbol: h.ticker }), value: h.value })) }),
    ...(a.own?.moves && { investments_last_year: { bought: a.own.moves.bought, sold: a.own.moves.sold, dividends_and_interest: a.own.moves.earned, fees: a.own.moves.fees } }),
    spending_by_category: Object.fromEntries(a.categories.map((c) => [c.label, c.monthly])),
  };
}
