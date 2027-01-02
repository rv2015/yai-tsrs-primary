// Every figure on the Technical page, worked out in one place. Null means the source does not tell us.
import { profitShare, TYPES } from './business.js';
import { kept } from './personal.js';

const pct = (part, whole) => (whole > 0 ? (part / whole) * 100 : null);
export function figures(a) {
  const no = (k) => Boolean(a.unknown?.includes(k));
  const cash = no('cash') ? null : a.cash; const debt = no('debt') ? null : a.cardDebt; const invested = no('debt') ? null : a.invested;
  const total = a.companies.reduce((n, c) => n + c.monthly, 0); const profit = a.companies.reduce((n, c) => n + kept(c), 0);
  const companies = a.companies.map((c) => ({ ...c, kind: TYPES[c.type].label, share: pct(c.monthly, total), margin: profitShare(c.type), kept: kept(c), cost: TYPES[c.type].split[0] }));
  const groups = [...new Set(a.companies.map((c) => c.type))].map((type) => { const list = a.companies.filter((c) => c.type === type); const monthly = list.reduce((n, c) => n + c.monthly, 0); return { type, label: TYPES[type].label, count: list.length, monthly, share: pct(monthly, total) }; }).sort((x, y) => y.monthly - x.monthly);
  const places = a.places || []; const rest = Math.max(0, a.spending - total); const own = a.own || { holdings: [], moves: null, state: 'none' }; const held = own.holdings.reduce((n, h) => n + h.value, 0);
  return {
    places, rest, own, held, holdings: own.holdings.map((h) => ({ ...h, share: pct(h.value, held), change: h.cost ? h.value - h.cost : null })),
    cash, debt, invested, net: cash === null || debt === null ? null : cash + invested - debt, runway: cash === null || !a.needs ? null : a.runway,
    saved: a.income > 0 ? pct(a.left, a.income) : null, needs: pct(a.needs, a.income), wants: pct(a.wants, a.income), owed: debt === null || !a.income ? null : pct(debt, a.income), repeating: pct(a.subsTotal, a.spending),
    companies, groups, total, profit, margin: pct(profit, total), ofSpending: pct(total, a.spending), flow: a.flow?.length > 1 ? a.flow : [],
  };
}
