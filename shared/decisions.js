import { cast, nick } from './personal.js';
import { play, region } from './region.js';

const m = (n) => Math.max(5, Math.round(n / 5) * 5);

// Each option changes cash, debt and invested money. `best` marks the usual strongest choice.
// The drive starts from the person's own cash and card debt, kept within a range that makes a fair game.
export function startMoney(a) {
  const k = region().scale; const unknown = a.unknown || []; const fit = (v, lo, hi) => m(Math.min(hi, Math.max(lo, v / k)));
  return { cash: unknown.includes('cash') || !a.cash ? 500 : fit(a.cash, 300, 5000), debt: unknown.includes('debt') || !a.count ? 300 : a.cardDebt > 0 ? fit(a.cardDebt, 50, 5000) : 0, invested: 0, good: 0 };
}

export function buildDecisions(a, me) {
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
  return [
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
