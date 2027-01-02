import { profitShare, TYPES } from './business.js';
import { cast, facts, nick } from './personal.js';
import { money, play, region } from './region.js';

const m = (n) => Math.max(5, Math.round(n / 5) * 5);

// Each option changes cash, debt and invested money. `best` marks the usual strongest choice.
// The drive starts from the person's own cash and card debt, kept within a range that makes a fair game.
export function startMoney(a) {
  const k = region().scale; const unknown = a.unknown || []; const fit = (v, lo, hi) => m(Math.min(hi, Math.max(lo, v / k)));
  return { cash: unknown.includes('cash') || !a.cash ? 500 : fit(a.cash, 300, 5000), debt: unknown.includes('debt') || !a.count ? 300 : a.cardDebt > 0 ? fit(a.cardDebt, 50, 5000) : 0, invested: 0, good: 0 };
}

// Which questions come first for each goal. The rest follow on the next drive.
const FIRST = {
  none: ['slice', 'margin', 'news', 'holding', 'runway', 'moved', 'twins'],
  start: ['news', 'slice', 'runway', 'margin', 'twins', 'fees', 'moved'],
  business: ['margin', 'moved', 'slice', 'twins', 'news', 'holding', 'fees'],
  own: ['holding', 'twins', 'news', 'fees', 'slice', 'margin', 'moved'],
  safe: ['runway', 'sub', 'phone', 'news', 'dinner', 'fees', 'slice'],
};
const SWAP = [1, 3, 5, 8];

// Questions that only make sense for this person. Each is left out when their data does not support it.
function extras(a, me, pay) {
  const { star, real, low, high } = cast(a, me); const S = nick(star); const own = (a.own?.holdings || []).filter((h) => h.kind !== 'cash' && h.value > 0); const all = (a.own?.holdings || []).reduce((n, h) => n + h.value, 0);
  const moved = facts(a, me).find((x) => x.id === 'moved'); const twin = real && a.companies.map((c) => [c, a.companies.find((x) => x !== c && x.type === c.type)]).find(([, x]) => x); const no = (k) => a.unknown?.includes(k);
  const top = own[0]; const fund = top?.kind === 'fund'; const debt = !no('debt') && a.cardDebt > 0; const safe = !no('cash') && a.runway !== null && a.runway !== undefined && a.needs > 0;
  return {
    slice: real && { q: `You pay ${S} about ${money(star.monthly * 12)} a year. How much of it do you own?`, why: 'None, however loyal you are. Customers own what they bought, and only shares make you an owner.', options: [{ label: 'A tiny slice', cash: 0 }, { label: 'None of it', cash: 0, best: true }, { label: 'More every year', cash: 0 }] },
    margin: real && low.name !== high.name && a.companies.includes(low) && a.companies.includes(high) && profitShare(low.type) < profitShare(high.type) && { q: `Who likely keeps more of each ${money(100)} you spend?`, why: `A typical ${TYPES[high.type].noun} keeps about ${profitShare(high.type)}%, and a typical ${TYPES[low.type].noun} about ${profitShare(low.type)}%. The kind of business matters more than how busy it looks.`, options: [{ label: nick(high), cash: 0, best: true }, { label: nick(low), cash: 0 }, { label: 'Both the same', cash: 0 }] },
    news: real && { q: `Imagine great news about ${S}. What now?`, why: 'By the time you read good news, other buyers have read it too, so the price has often moved already.', options: [{ label: 'Buy before it rises', cash: -200, invested: 160 }, { label: 'Borrow to buy more', debt: 300, invested: 240 }, { label: 'Ask what the price expects', cash: 0, best: true }] },
    holding: top && all > 0 && { q: `${Math.round((top.value / all) * 100)}% of what you own is in ${top.name.slice(0, 34)}`, why: fund ? 'A fund can already hold many companies. Knowing which ones tells you how spread out you really are.' : 'One holding can swing your whole total. Knowing what it is and how big it is comes before any decision.', options: [{ label: 'Sell in a hurry', cash: 0, investedPct: -0.05 }, { label: fund ? 'Look at what is inside' : 'Check if that is a lot', cash: 0, best: true }, { label: 'Copy a friend', cash: -150, invested: 110 }] },
    runway: safe && !(a.runway >= 3 && debt) && (a.runway >= 3 ? { q: `Your cash covers ${a.runway} months of needs`, why: 'Three months is a common safety net. Money beyond it, which you will not need for years, is the part that can take risk.', options: [{ label: 'Invest all of it', cash: -400, invested: 380 }, { label: 'Never invest any', cash: 0 }, { label: 'Keep a net, invest spare', cash: -200, invested: 200, best: true }] }
      : { q: `Your cash covers ${a.runway} ${a.runway === 1 ? 'month' : 'months'} of needs`, why: 'Without a cushion, one bad month can force you to sell shares at a bad time. Three months of needs is a common aim.', options: [{ label: 'Build a cushion first', cash: pay, best: true }, { label: 'Invest it all now', cash: -300, invested: 280 }, { label: 'Hope for the best', cash: 0 }] }),
    moved: moved && { q: `${moved.title}. What does that tell an owner?`, why: 'You are one customer. It only matters to the share price when very many people do the same, and when buyers did not expect it.', options: [{ label: 'Act on it today', cash: -200, invested: 170 }, { label: 'It is one small clue', cash: 0, best: true }, { label: 'Everyone is doing it', cash: -100, invested: 80 }] },
    twins: twin && { q: `You use ${nick(twin[0])} and ${nick(twin[1])}. Shares in both would`, why: `Both are ${TYPES[twin[0].type].label.toLowerCase()}, so one headline could move them together. Spreading works best across different kinds of business.`, options: [{ label: 'Remove all risk', cash: 0 }, { label: 'Spread it widely', cash: 0 }, { label: 'Lean on one industry', cash: 0, best: true }] },
  };
}

// `round` counts drives, so driving again brings other questions.
export function buildDecisions(a, me = {}, round = 0) {
  // Amounts are in the game's base money and shown in local money, so personal ones are converted first.
  const k = region().scale;
  const dining = m((a.categories.find((c) => c.id === 'dining')?.monthly / k || 200) * 0.25);
  const sub = a.subscriptions[0] || { name: 'a streaming plan', monthly: 15 * k };
  const subYear = m((sub.monthly / k) * 12);
  const pay = m(Math.max(200, (a.income / k) * 0.1 || 200));
  const { star, real } = cast(a, me); const { debt } = startMoney(a); const S = nick(star);
  const treat = a.companies.find((c) => ['delivery', 'restaurant'].includes(c.type));
  const spare = a.left > 0 ? a.left / k : 0; const chip = m(Math.min(debt || 200, Math.max(100, spare)));
  const invest = m(Math.min(500, Math.max(100, spare / 2 || 300)));
  const safety = (a.unknown || []).includes('cash') || !a.runway ? '' : ` Your own cash covers about ${a.runway} months of needs.`;
  const base = [
    { q: a.income ? `Payday: about ${play(m(a.income / k))} this month` : 'Payday. What happens first?', why: 'Saving first means it happens before spending can use it up.', options: [
      { label: 'Spend, save what is left', cash: m(pay * 0.2) }, { label: `Save ${play(pay)} first`, cash: pay, best: true }, { label: 'Celebrate big', cash: -m(pay * 0.5) }] },
    { q: `${sub.name} costs ${play(subYear)} a year`, why: 'A small repeating payment is really a yearly bill. Keep it if you love it, on purpose.', options: [
      { label: 'Cancel if unused', cash: subYear, best: true }, { label: 'Ignore it', cash: 0 }, { label: 'Add one more', cash: -subYear }] },
    { q: debt ? `Your card still owes ${play(debt)}` : `A ${play(200)} card bill arrives`, why: `Card interest near ${region().card} a year usually costs more than investing can be expected to earn.`, options: [
      { label: 'Pay the minimum', cash: -25, debt: debt ? 60 : 190 }, { label: 'Skip it', cash: 0, debt: debt ? 140 : 240 }, { label: chip >= (debt || 200) ? 'Pay in full' : `Pay ${play(chip)} off it`, cash: -chip, debt: debt ? -chip : 0, best: true }] },
    { q: 'New phone, 24 easy payments', why: 'Easy payments still spend future pay. Used or later often gets most of the value.', options: [
      { label: 'Refurbished, paid now', cash: -180, best: true }, { label: 'Finance the new one', cash: -80, debt: 720 }, { label: 'Put it on the card', cash: 0, debt: 900 }] },
    { q: `Surprise: a ${play(400)} repair`, why: `An emergency fund turns a crisis into an errand.${safety}`, options: [
      { label: 'Card, deal with it later', cash: 0, debt: 400 }, { label: 'Payday loan', cash: 0, debt: 520 }, { label: 'Use emergency cash', cash: -400, best: true }] },
    { q: treat ? `Friends want ${nick(treat)}, again` : 'Friends want dinner, again', why: treat ? `You pay ${nick(treat)} about ${play(treat.monthly / k)} a month. Trimming a quarter of all eating out frees up about ${play(dining)}.` : `Trimming a quarter of eating out frees up about ${play(dining)} a month.`, options: [
      { label: 'Cook together', cash: dining, best: true }, { label: 'Order in for all', cash: -dining }, { label: 'Fancy place, on card', cash: 0, debt: dining * 2 }] },
    { q: 'A stranger promises 30% a month', why: 'Guaranteed high returns are the clearest sign of a scam.', options: [
      { label: 'Send a small test', cash: -150 }, { label: 'Go all in', cash: -500 }, { label: 'Block and report', cash: 0, best: true }] },
    { q: `You are ready to invest ${play(invest)}`, why: real ? `You know ${S} well as a customer, but it is still one company. A broad fund spreads the risk over hundreds.` : 'A broad fund spreads risk over hundreds of companies. One tip is a bet on one.', options: [
      { label: 'Low-cost index fund', cash: -invest, invested: invest, best: true }, { label: 'All in one company', cash: -invest, invested: m(invest / 2) }, { label: 'Wait for the perfect day', cash: 0 }] },
    { q: 'Two funds, same investments', why: 'Fees come out every year whether the fund rises or falls, and they compound too.', options: [
      { label: '1.5% yearly fee', cash: -200, invested: 170 }, { label: '0.1% yearly fee', cash: -200, invested: 200, best: true }, { label: 'Not sure, pick the logo', cash: -200, invested: 180 }] },
    { q: 'The market drops 25%', why: 'Selling after a fall locks in the loss. Money needed soon should not be in shares at all.', options: [
      { label: 'Sell everything', cash: 0, investedPct: -0.25, sell: true }, { label: 'Borrow to buy', cash: 0, debt: 500, invested: 500 }, { label: 'Hold and keep going', cash: 0, best: true }] },
  ];
  const pool = { ...extras(a, me, pay), sub: base[1], phone: base[3], dinner: base[5], fees: base[8] };
  const order = [...new Set([...(FIRST[me.goal] || FIRST.none), ...Object.keys(pool)])].filter((id) => pool[id]);
  SWAP.forEach((at, i) => { base[at] = pool[order[(round * SWAP.length + i) % order.length]]; });
  return base;
}

export function applyOption(s, o) {
  let invested = s.invested * (1 + (o.investedPct || 0)) + (o.invested || 0);
  let cash = s.cash + (o.cash || 0);
  let debt = Math.max(0, s.debt + (o.debt || 0));
  if (o.sell) { cash += invested; invested = 0; }
  // Spending more cash than you have becomes debt.
  if (cash < 0) { debt -= cash; cash = 0; }
  return { cash, debt, invested, good: s.good + (o.best ? 1 : 0) };
}
