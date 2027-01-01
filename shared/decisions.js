import { play, region } from './region.js';

const m = (n) => Math.max(5, Math.round(n / 5) * 5);

// Each option changes cash, debt and invested money. `best` marks the usual strongest choice.
export function buildDecisions(a) {
  // Amounts are in the game's base money and shown in local money, so personal ones are converted first.
  const k = region().scale;
  const dining = m((a.categories.find((c) => c.id === 'dining')?.monthly / k || 200) * 0.25);
  const sub = a.subscriptions[0] || { name: 'a streaming plan', monthly: 15 * k };
  const subYear = m((sub.monthly / k) * 12);
  const pay = m(Math.max(200, (a.income / k) * 0.1 || 200));
  return [
    { q: 'Payday. What happens first?', why: 'Saving first means it happens before spending can use it up.', options: [
      { label: 'Spend, save what is left', cash: m(pay * 0.2) }, { label: `Save ${play(pay)} first`, cash: pay, best: true }, { label: 'Celebrate big', cash: -m(pay * 0.5) }] },
    { q: `${sub.name} costs ${play(subYear)} a year`, why: 'A small repeating payment is really a yearly bill. Keep it if you love it, on purpose.', options: [
      { label: 'Cancel if unused', cash: subYear, best: true }, { label: 'Ignore it', cash: 0 }, { label: 'Add one more', cash: -subYear }] },
    { q: 'Your card bill arrives', why: `Card interest near ${region().card} a year usually costs more than investing can be expected to earn.`, options: [
      { label: 'Pay the minimum', cash: -25, debt: 60 }, { label: 'Skip it', cash: 0, debt: 140 }, { label: 'Pay in full', cash: -200, debt: -200, best: true }] },
    { q: 'New phone, 24 easy payments', why: 'Easy payments still spend future pay. Used or later often gets most of the value.', options: [
      { label: 'Refurbished, paid now', cash: -180, best: true }, { label: 'Finance the new one', cash: -80, debt: 720 }, { label: 'Put it on the card', cash: 0, debt: 900 }] },
    { q: `Surprise: a ${play(400)} repair`, why: 'An emergency fund turns a crisis into an errand.', options: [
      { label: 'Card, deal with it later', cash: 0, debt: 400 }, { label: 'Payday loan', cash: 0, debt: 520 }, { label: 'Use emergency cash', cash: -400, best: true }] },
    { q: 'Friends want dinner, again', why: `Your bank data suggests trimming a quarter of eating out frees up about ${play(dining)} a month.`, options: [
      { label: 'Cook together', cash: dining, best: true }, { label: 'Order in for all', cash: -dining }, { label: 'Fancy place, on card', cash: 0, debt: dining * 2 }] },
    { q: 'A stranger promises 30% a month', why: 'Guaranteed high returns are the clearest sign of a scam.', options: [
      { label: 'Send a small test', cash: -150 }, { label: 'Go all in', cash: -500 }, { label: 'Block and report', cash: 0, best: true }] },
    { q: `You are ready to invest ${play(300)}`, why: 'A broad fund spreads risk over hundreds of companies. One tip is a bet on one.', options: [
      { label: 'Low-cost index fund', cash: -300, invested: 300, best: true }, { label: 'One hot stock tip', cash: -300, invested: 150 }, { label: 'Wait for the perfect day', cash: 0 }] },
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
