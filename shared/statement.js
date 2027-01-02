// Reads a bank statement saved as CSV. This runs in the browser, so the file itself never leaves the device.
import { analyze, LABELS } from './analysis.js';
import { companiesFor, matchCompany } from './business.js';
import { regionOf } from './region.js';

const fail = (m) => { throw new Error(m); };
const HELP = 'Please download your statement from your bank’s website as a CSV file and try again.';

export function splitRows(text) {
  const head = text.slice(0, 4000); const sep = [',', '\t', ';', '|'].map((s) => [head.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1];
  const rows = []; let row = []; let cell = ''; let quoted = false;
  const endCell = () => { row.push(cell.trim()); cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (c === sep) endCell();
    else if (c === '\n') { endCell(); rows.push(row); row = []; }
    else if (c !== '\r') cell += c;
  }
  endCell(); rows.push(row);
  return rows;
}

const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function parts(s) {
  const t = String(s || '').trim(); let m;
  if ((m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return { y: +m[1], m: +m[2], d: +m[3], sure: true };
  if ((m = t.match(/^(\d{1,2})[-/. ]?([a-z]{3})[a-z]*[-/. ,]*(\d{4}|\d{2})\b/i))) { const k = MON.indexOf(m[2].toLowerCase()); return k < 0 ? null : { y: +m[3], m: k + 1, d: +m[1], sure: true }; }
  if ((m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/))) return { y: +m[3], m: +m[2], d: +m[1] };
  return null;
}
const stamp = (p, monthFirst) => {
  const y = p.y < 100 ? 2000 + p.y : p.y; const [m, d] = monthFirst && !p.sure ? [p.d, p.m] : [p.m, p.d];
  const t = Date.UTC(y, m - 1, d); const x = new Date(t);
  return y > 1990 && y < 2100 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? t : NaN;
};
function amount(s) {
  const t = String(s ?? ''); const n = parseFloat(t.replace(/[^\d.]/g, '').replace(/^\./, ''));
  if (!Number.isFinite(n)) return null;
  return { n, minus: /^\s*\(|-\s*[^\d]*\d|\d\s*-\s*$/.test(t), cr: /\bcr\b|\d\s*cr\b/i.test(t), dr: /\bdr\b|\d\s*dr\b/i.test(t) };
}

// Finds which column is which from the heading row, whatever order the bank uses.
function columns(row) {
  const col = { text: [] };
  row.forEach((raw, i) => {
    const h = raw.toLowerCase().replace(/[^a-z/ ]/g, ' ').replace(/\s+/g, ' ').trim();
    const set = (k) => { if (col[k] === undefined) col[k] = i; };
    if (!h || h.length > 40) return;
    if (/\bdr ?\/ ?cr\b|\bcr ?\/ ?dr\b|debit ?\/ ?credit|^(transaction )?type$/.test(h)) set('type');
    else if (/\bdate\b|^dat$/.test(h)) { if (/value|post/.test(h)) set('date2'); else set('date'); }
    else if (/balance|\bbal\b/.test(h)) set('balance');
    else if (/debit|withdraw|\bdr\b|money out|paid out/.test(h)) set('out');
    else if (/credit(?! card)|deposit|\bcr\b|money in|paid in/.test(h)) set('in');
    else if (/amount/.test(h)) set('amount');
    else if (/descr|narration|particular|remark|detail|transaction ref|merchant|payee/.test(h)) col.text.push(i);
  });
  col.date ??= col.date2;
  return col.date !== undefined && (col.out !== undefined || col.amount !== undefined) && (col.text.length ? col : null);
}

const OUT = [
  [/credit ?card (?:bill|pay)|card payment|cc ?pay|\bcred club\b|billdesk.*card/i, 'LOAN_PAYMENTS', 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT'],
  [/\bsip\b|mutual fund|zerodha|groww|upstox|\bcdp\b|endowus|syfe|stashaway|fixed dep|\bfd\b|\brd\b|\bppf\b|savings|self transfer|own account/i, 'TRANSFER_OUT', 'TRANSFER_OUT_SAVINGS'],
  [/\bemi\b|\bloan\b|mortgage/i, 'LOAN_PAYMENTS'],
  [/interest|\bfees?\b|charges?\b|\bchrg|penalty|\bgst\b/i, 'BANK_FEES'],
  [/\brent\b|electric|power|water board|\bbescom\b|tata power|adani|\bsp (?:services|group)\b|town council|broadband|\bgas\b|insurance|\blic\b|conservancy/i, 'RENT_AND_UTILITIES'],
  [/bigbasket|blinkit|zepto|instamart|fairprice|\bntuc\b|cold storage|\bgiant\b|supermarket|super market|grocer|kirana|provision|minimart/i, 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_GROCERIES'],
  [/restaurant|caf[eé]|coffee|food|kitchen|dining|bakery|hawker|kopi|toast|biryani|dhaba|\btea\b/i, 'FOOD_AND_DRINK'],
  [/\buber\b(?! ?eats)|\bola\b|rapido|\bgrab\b(?! ?food)|gojek|\btada\b|metro|\bbus\b|\bmrt\b|simplygo|ez-?link|transit|petrol|\bfuel\b|\bhpcl\b|\bbpcl\b|indian oil|\bshell\b|esso|fastag|parking|taxi/i, 'TRANSPORTATION'],
  [/hospital|pharma|medic|clinic|doctor|apollo|\b1mg\b|dental|polyclinic/i, 'MEDICAL'],
  [/hotel|airline|flight|\birctc\b|railway|travel|airbnb|agoda|booking\.com/i, 'TRAVEL'],
  [/cinema|movie|bookmyshow|\bpvr\b|golden village|steam|playstation|concert/i, 'ENTERTAINMENT'],
  [/\bgym\b|fitness|salon|\bspa\b|barber|cult\.?fit/i, 'PERSONAL_CARE'],
];
const BY_TYPE = { cafe: 'FOOD_AND_DRINK', restaurant: 'FOOD_AND_DRINK', delivery: 'FOOD_AND_DRINK', clothing: 'GENERAL_MERCHANDISE', online: 'GENERAL_MERCHANDISE', devices: 'GENERAL_MERCHANDISE', streaming: 'ENTERTAINMENT', fitness: 'PERSONAL_CARE', telecom: 'RENT_AND_UTILITIES', travel: 'TRAVEL' };

function category(text, out, company) {
  const hit = OUT.find(([re]) => re.test(text)); const cat = (primary, detailed = primary) => ({ primary, detailed });
  if (out || company) {
    if (hit && (!company || ['LOAN_PAYMENTS', 'TRANSPORTATION'].includes(hit[1]))) return cat(hit[1], hit[2]);
    if (company?.type === 'grocery') return cat('FOOD_AND_DRINK', 'FOOD_AND_DRINK_GROCERIES');
    return cat(company ? BY_TYPE[company.type] : 'GENERAL_SERVICES');
  }
  if (/salary|payroll|\bsal\b|wages|interest|dividend/i.test(text)) return cat('INCOME');
  // Money from friends, refunds and moves between your own accounts are not income.
  if (/\bupi\b|paynow|refund|reversal|cashback|\bself\b|own account|transfer|\bfd\b|cash dep|payment received/i.test(text)) return cat('TRANSFER_IN');
  return cat('INCOME');
}

export function parseStatement(text, regionId) {
  const raw = String(text || '').replace(/^\uFEFF/, '');
  if (/^%PDF/.test(raw)) fail(`That is a PDF file. ${HELP}`);
  if (/^(PK|\uFFFD{2}|ÐÏ)/.test(raw) || raw.slice(0, 2000).includes('\u0000')) fail(`That is an Excel file. Open it, choose Save as, pick CSV, and try again.`);
  const grid = splitRows(raw); let col = null; let at = -1;
  for (let i = 0; i < Math.min(grid.length, 60) && !col; i++) { col = columns(grid[i]) || null; at = i; }
  if (!col) fail(`We could not find the date, description and amount columns in that file. ${HELP}`);

  const rows = [];
  for (const r of grid.slice(at + 1)) {
    const words = col.text.map((i) => r[i] || '').join(' ').trim(); const day = parts(r[col.date]);
    if (!day) { if (words && rows.length && !r[col.date] && !amount(r[col.out ?? col.amount]) && !(col.in !== undefined && amount(r[col.in]))) rows.at(-1).text += ` ${words}`; continue; }
    let value = null; // positive is money going out
    const o = col.out !== undefined && amount(r[col.out]); const i = col.in !== undefined && amount(r[col.in]);
    if (o && o.n) value = o.n; else if (i && i.n) value = -i.n;
    else if (col.amount !== undefined) {
      const a = amount(r[col.amount]); const type = col.type === undefined ? '' : (r[col.type] || '').toLowerCase();
      if (a && a.n) { const isIn = a.cr || /^c|deposit/.test(type); const isOut = a.dr || /^d|withdraw/.test(type); value = isIn ? -a.n : a.n; if (!isIn && !isOut) { rows.push({ day, text: words, value: a.minus ? -a.n : a.n, signed: true, balance: amount(r[col.balance]) }); continue; } }
    }
    if (value) rows.push({ day, text: words, value, balance: amount(r[col.balance]) });
  }
  // One signed column: most lines on a statement are spending, so the more common sign is money going out.
  const signed = rows.filter((r) => r.signed);
  if (signed.filter((r) => r.value < 0).length > signed.length / 2) for (const r of signed) r.value = -r.value;

  const loose = rows.filter((r) => !r.day.sure);
  const monthFirst = loose.some((r) => r.day.d > 12) ? false : loose.some((r) => r.day.m > 12) ? true : regionOf(regionId).id === 'us';
  const good = rows.map((r) => ({ ...r, time: stamp(r.day, monthFirst) })).filter((r) => Number.isFinite(r.time));
  if (!good.length) fail(`We found the right columns but no transactions in that file. ${HELP}`);

  const newest = good[0].time > good.at(-1).time ? good[0] : good.at(-1);
  const b = newest.balance;
  return {
    balance: b ? (b.minus || b.dr ? -b.n : b.n) : null,
    end: Math.max(...good.map((r) => r.time)),
    transactions: good.map((r) => {
      const c = matchCompany(r.text, regionId);
      return { date: new Date(r.time).toISOString().slice(0, 10), amount: r.value, name: r.text, merchant_name: c?.name, personal_finance_category: category(r.text, r.value > 0, c) };
    }),
  };
}

export function readStatement(text, regionId) {
  const s = parseStatement(text, regionId); const cash = s.balance !== null && s.balance >= 0;
  const a = analyze({ source: 'statement', region: regionId, transactions: s.transactions, accounts: cash ? [{ type: 'depository', balances: { current: s.balance } }] : [], unknown: [...(cash ? [] : ['cash']), 'debt'] }, s.end);
  // Shop names we do not recognise stay out of the results.
  const known = new Set(a.companies.map((c) => c.name));
  return { ...a, places: [], bills: a.bills.filter((x) => known.has(x.name)), subscriptions: a.subscriptions.filter((x) => known.has(x.name)) };
}

// What a signed-in person's browser sends to keep: rounded totals and recognised company names.
export const pack = (a) => ({
  region: a.region, months: a.months, count: a.count, income: a.income, saving: a.saving, cash: a.unknown.includes('cash') ? null : a.cash,
  categories: Object.fromEntries(a.categories.map((c) => [c.id, c.monthly])), companies: a.companies.map(({ name, monthly, visits, recent, times, day }) => ({ name, monthly, visits, recent, times, day })),
  subscriptions: a.subscriptions, flow: a.flow, bills: a.bills,
  detail: Object.fromEntries(a.categories.map((c) => [c.id, [c.count, c.recent]])),
});

// The server rebuilds the results from that, trusting only numbers in range and names from our own list.
export function unpack(p) {
  const r = regionOf(p?.region); if (r.id !== p?.region || r.provider !== 'upload') return null;
  const num = (v, max = 1e11) => (Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0); const whole = (v, max) => Math.round(num(v, max));
  const count = whole(p.count, 1e5); if (!count) return null;
  const list = companiesFor(r.id); const seen = new Set(); const named = (x, make) => (Array.isArray(x) ? x.slice(0, 60) : []).flatMap((c) => { const k = list.find((y) => y.name === c?.name); return k ? [make(k, c)] : []; });
  const companies = named(p.companies, (k, c) => ({ name: k.name, ticker: k.ticker, type: k.type, note: k.note, monthly: whole(c.monthly), visits: Math.max(1, whole(c.visits, 1000)), ...(Number.isFinite(c.recent) && { recent: whole(c.recent), times: whole(c.times, 1000) }), ...([0, 1, 2, 3, 4, 5, 6].includes(c.day) && { day: c.day }) })).filter((c) => !seen.has(c.name) && seen.add(c.name));
  const totals = Object.fromEntries(Object.keys(LABELS).map((id) => [id, whole(p.categories?.[id])]));
  const subscriptions = named(p.subscriptions, (k, c) => ({ name: k.name, monthly: Math.round(num(c.monthly) * 100) / 100 }));
  const flow = (Array.isArray(p.flow) ? p.flow.slice(0, 12) : []).map((f) => ({ in: whole(f?.in), out: whole(f?.out) }));
  const bills = named(p.bills, (k, c) => ({ name: k.name, monthly: Math.round(num(c.monthly) * 100) / 100, next: /^\d{4}-\d\d-\d\d$/.test(c.next) && Date.parse(c.next) ? c.next : null })).filter((b) => b.next);
  const detail = Object.fromEntries(Object.keys(LABELS).filter((id) => Array.isArray(p.detail?.[id])).map((id) => [id, { count: whole(p.detail[id][0], 1e5), recent: whole(p.detail[id][1]) }]));
  return analyze({ source: 'statement', region: r.id, totals: { bills, detail, flow, count, months: Math.max(1, num(p.months, 12)), income: whole(p.income), saving: whole(p.saving), cash: whole(p.cash), categories: totals, companies, subscriptions }, unknown: [...(Number.isFinite(p.cash) ? [] : ['cash']), 'debt'] });
}
