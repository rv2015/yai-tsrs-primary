// Every figure on the Technical page, worked out in one place. Null means the source does not tell us.
import { profitShare, TYPES } from './business.js';
import { kept } from './personal.js';

const DAY = 86400000;
const pct = (part, whole) => (whole > 0 ? (part / whole) * 100 : null);

// Net worth now, worked backwards through money in and out, and forwards if the usual month repeats.
// It cannot see changes in share prices. Without card balances it follows cash alone.
function path(a, net, cash) {
  const now = net ?? cash; if (now === null || !a.flow?.length) return null;
  const past = [{ at: 0, value: now }]; for (const f of [...a.flow].reverse().slice(0, 6)) past.unshift({ at: past[0].at - 1, value: past[0].value - f.in + f.out });
  const ahead = Array.from({ length: 7 }, (_, i) => ({ at: i, value: now + a.left * i })); const first = past[0].value; const change = now - first;
  return { kind: net === null ? 'Cash' : 'Net worth', past, ahead, months: past.length - 1, first, now, later: ahead[6].value, change, changePct: first > 0 ? (change / first) * 100 : null };
}

// What stands out, most urgent first. `ask` is what Penny gets when someone wants it explained.
export function signals(a, f, money) {
  const list = []; const add = (kind, title, text, ask) => list.push({ kind, title, text, ask });
  if (f.debt > 0) add('watch', `Card balance of ${money(f.debt)}`, 'Card interest usually costs more than investments can be expected to earn.', 'Am I ready to invest?');
  if (f.runway !== null && f.runway < 3) add('watch', `Cash for ${f.runway} ${f.runway === 1 ? 'month' : 'months'} of needs`, 'Three months or more is a common aim before investing.', 'Am I ready to invest?');
  if (f.saved !== null) add(f.saved >= 20 ? 'good' : f.saved < 0 ? 'watch' : 'info', f.saved < 0 ? 'Spending is above income' : `Savings rate of ${Math.round(f.saved)}%`, f.saved < 0 ? `About ${money(-a.left)} more goes out than comes in each month.` : `About ${money(a.left)} is left over in a usual month.`, f.saved > 0 ? `What if I invest ${money(Math.max(1, Math.round(a.left / 4)))} a month for 20 years?` : 'Am I ready to invest?');
  if (f.gain !== null && f.gain !== 0) add(f.gain > 0 ? 'good' : 'info', `Investments ${f.gain > 0 ? 'up' : 'down'} ${Math.abs(f.gainPct).toFixed(1)}%`, `${f.gain > 0 ? 'A gain' : 'A loss'} of ${money(Math.abs(f.gain))} on what was paid. Prices move both ways.`, 'What do I already own?');
  if (f.holdings[0]?.share > 50 && f.holdings.length > 1) add('info', `${Math.round(f.holdings[0].share)}% is in ${f.holdings[0].name}`, f.holdings[0].kind === 'fund' ? 'A fund spreads that money over many companies.' : 'One story can move most of the total.', 'What is an index fund?');
  return list;
}

export function figures(a, now = Date.now()) {
  const no = (k) => Boolean(a.unknown?.includes(k));
  const cash = no('cash') ? null : a.cash; const debt = no('debt') ? null : a.cardDebt; const invested = no('debt') ? null : a.invested;
  const total = a.companies.reduce((n, c) => n + c.monthly, 0); const profit = a.companies.reduce((n, c) => n + kept(c), 0);
  const companies = a.companies.map((c) => ({ ...c, kind: TYPES[c.type].label, share: pct(c.monthly, total), margin: profitShare(c.type), kept: kept(c), cost: TYPES[c.type].split[0] }));
  const groups = [...new Set(a.companies.map((c) => c.type))].map((type) => { const list = a.companies.filter((c) => c.type === type); const monthly = list.reduce((n, c) => n + c.monthly, 0); return { type, label: TYPES[type].label, count: list.length, monthly, share: pct(monthly, total) }; }).sort((x, y) => y.monthly - x.monthly);
  const places = a.places || []; const rest = Math.max(0, a.spending - total); const own = a.own || { holdings: [], moves: null, state: 'none' }; const held = own.holdings.reduce((n, h) => n + h.value, 0);
  const priced = own.holdings.filter((h) => h.cost); const paid = priced.reduce((n, h) => n + h.cost, 0); const gain = paid ? priced.reduce((n, h) => n + h.value, 0) - paid : null;
  const net = cash === null || debt === null ? null : cash + invested - debt; const assets = cash === null || invested === null ? null : cash + invested;
  // A saved statement gets older, so each bill moves on to its next date.
  const bills = (a.bills || []).map((b) => { let t = Date.parse(b.next); while (t < now - DAY) t += 30.4 * DAY; return { ...b, due: t }; }).sort((x, y) => x.due - y.due);
  const recent = a.categories.some((c) => c.recent !== undefined) ? a.categories.filter((c) => c.recent > 0).sort((x, y) => y.recent - x.recent) : null;
  return {
    gain, gainPct: gain === null ? null : (gain / paid) * 100, cashPart: pct(cash, assets), investedPart: pct(invested, assets), leverage: assets === null || debt === null ? null : pct(debt, assets), path: path(a, net, cash), bills, recent, recentTotal: recent && recent.reduce((n, c) => n + c.recent, 0),
    places, rest, own, held, holdings: own.holdings.map((h) => ({ ...h, share: pct(h.value, held), change: h.cost ? h.value - h.cost : null })),
    cash, debt, invested, net, runway: cash === null || !a.needs ? null : a.runway,
    saved: a.income > 0 ? pct(a.left, a.income) : null, needs: pct(a.needs, a.income), wants: pct(a.wants, a.income), owed: debt === null || !a.income ? null : pct(debt, a.income), repeating: pct(a.subsTotal, a.spending),
    companies, groups, total, profit, margin: pct(profit, total), ofSpending: pct(total, a.spending), flow: a.flow?.length > 1 ? a.flow : [],
  };
}
