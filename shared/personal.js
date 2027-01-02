// Turns someone's spending and answers into the cast for every lesson and game.
import { profitShare, TYPES } from './business.js';
import { FITS } from './goals.js';
import { moneyIn, region, regionOf } from './region.js';

// "Trent (Zudio, Westside)": people know the shop as Zudio, and the company you could own a share of is Trent.
export const nick = (c) => c.name.match(/\(([^,)]+)/)?.[1] || c.name;
export const owner = (c) => c.name.split(' (')[0];
export const an = (noun) => `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`;
export const kept = (c) => (c.monthly * profitShare(c.type)) / 100;

const EVERYDAY = [['cafe', 40], ['grocery', 300], ['streaming', 15], ['clothing', 60]];
export function cast(a, me = {}) {
  const real = a.companies.length > 0;
  // No company we know: use the kinds of business they pay, with their own amounts, then everyday ones.
  const own = [...new Set((a.places || []).map((p) => p.type).filter(Boolean))].map((type) => [type, a.places.filter((p) => p.type === type).reduce((n, p) => n + p.monthly, 0) / region().scale]);
  const list = real ? [...a.companies] : [...own, ...EVERYDAY.filter(([t]) => own.length < 2 && !own.some(([x]) => x === t))].map(([type, n]) => ({ name: an(TYPES[type].noun), type, monthly: n * region().scale, note: '' }));
  const star = list.find((c) => c.name === me.star) || list[0];
  const all = [star, ...list.filter((c) => c !== star)];
  // One company for each kind of business, the favourite first, so lessons meet as many as possible.
  const kinds = all.filter((c, i) => all.findIndex((x) => x.type === c.type) === i);
  const by = [...kinds].sort((x, y) => profitShare(x.type) - profitShare(y.type));
  // A thin and a fat profit margin to compare. Someone with one kind of business gets an everyday partner for it.
  const other = (c) => { const type = profitShare(c.type) > 8 ? 'grocery' : 'streaming'; return { name: an(TYPES[type].noun), type, monthly: (type === 'grocery' ? 300 : 15) * region().scale, note: '' }; };
  const pair = by.length > 1 ? [by[0], by.at(-1)] : [by[0], other(by[0])].sort((x, y) => profitShare(x.type) - profitShare(y.type));
  // Companies not already met as the favourite or in the pair come first.
  const rest = kinds.filter((c) => c !== star && !pair.includes(c)); const host = (i) => (i ? rest[i - 1] || kinds[i % kinds.length] : star);
  const total = list.reduce((n, c) => n + c.monthly, 0);
  const groups = kinds.map((c) => ({ type: c.type, monthly: list.filter((x) => x.type === c.type).reduce((n, x) => n + x.monthly, 0) })).sort((x, y) => y.monthly - x.monthly);
  return { real, star, all, kinds, host, low: pair[0], high: pair[1], total, groups };
}

export const DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

// Things that are only true of this person, most surprising first. `ask` is a question for Penny.
export function facts(a, me = {}) {
  const r = regionOf(a.region); const $ = (n, d) => moneyIn(r, n, d); const list = []; const cs = a.companies; if (!cs.length) return list;
  const make = (c) => `How does ${nick(c)} make money?`; const star = cs.find((c) => c.name === me.star) || cs[0];
  const both = (a.own?.holdings || []).filter((h) => h.company).map((h) => [h, cs.find((c) => c.name === h.company)]).find(([, c]) => c);
  if (both) list.push({ id: 'both', title: `You are on both sides of ${nick(both[1])}`, text: `You pay it about ${$(both[1].monthly * 12)} a year, and you own ${$(both[0].value)} of it. Part of any profit it makes from you belongs to you, though it is a very tiny part.`, ask: 'What do I already own?' });
  // A month that differs clearly from the usual one, in money as well as in percent.
  const moved = a.months >= 2 ? cs.filter((c) => c.recent !== undefined && Math.abs(c.recent - c.monthly) >= Math.max(c.monthly * 0.3, 10 * r.scale)).sort((x, y) => Math.abs(y.recent - y.monthly) - Math.abs(x.recent - x.monthly))[0] : null;
  if (moved) { const up = moved.recent > moved.monthly; list.push({ id: 'moved', company: nick(moved), title: `${nick(moved)} got ${up ? 'more' : 'less'} from you lately`, text: `${$(moved.recent)} in the last 30 days, against ${$(moved.monthly)} in a usual month. One customer changes nothing. When many do the same, sales ${up ? 'rise' : 'fall'} and the share price can follow.`, ask: `What news would move ${nick(moved)}?` }); }
  const often = [...cs].sort((x, y) => y.visits - x.visits)[0];
  if (often.visits > 1) list.push({ id: 'often', title: `${nick(often)} sees you the most`, text: `You pay it about ${times(often.visits)} a month${Number.isInteger(often.day) ? `, most often on ${DAYS[often.day]}` : ''}. Customers who keep coming back are what owners value most, because next month’s sales are easier to count on.`, ask: make(often) });
  const goal = r.id === 'in' ? 1e7 : 1e6; const need = goal / (kept(star) * 12); const round = 10 ** Math.max(0, Math.floor(Math.log10(need)) - 1);
  list.push({ id: 'crowd', title: `How many of you ${nick(star)} would need`, text: `About ${(Math.round(need / round) * round).toLocaleString(r.locale)} customers who spend like you, to make ${$(goal)} of profit in a year at a typical margin. That is why size matters so much.`, ask: make(star) });
  return list;
}

// What matters most for their goal, in their own numbers, and one thing to do next.
export function aimFor(goal, a, me = {}, progress = {}) {
  const r = regionOf(a.region); const $ = (n, d) => moneyIn(r, n, d); const no = (k) => a.unknown?.includes(k); const cs = a.companies; const star = cs.find((c) => c.name === me.star) || cs[0]; const own = a.own?.holdings || []; const lines = [];
  const span = (n) => (n > 24 ? 'more than two years' : `about ${n} ${n === 1 ? 'month' : 'months'}`); const aim = a.needs * 3;
  const debt = () => { if (no('debt')) lines.push('Your data does not show card debt, so check that yourself.'); else if (a.cardDebt > 0) lines.push(a.left > 0 ? `You owe ${$(a.cardDebt)} on cards. If all ${$(a.left)} left over each month went there, it would be gone in ${span(Math.ceil(a.cardDebt / a.left))}, before interest.` : `You owe ${$(a.cardDebt)} on cards, and nothing is left over each month to pay it down yet.`); else lines.push('We see no card debt, which is a strong start.'); };
  const cash = () => { if (no('cash')) lines.push('Your data does not show your cash, so we cannot say how long it would last.'); else if (!aim) lines.push(`You have ${$(a.cash)} in cash.`); else if (a.cash >= aim) lines.push(`Your cash covers ${a.runway} months of needs. Three is a common aim, so you are there.`); else lines.push(`You have ${$(a.cash)} in cash, and three months of your needs is ${$(aim)}.${a.left > 0 ? ` Saving what is left over would close the gap in ${span(Math.ceil((aim - a.cash) / a.left))}.` : ''}`); };
  let title;
  if (goal === 'safe') { title = 'Your basics, step by step'; debt(); cash(); }
  else if (goal === 'start') { title = 'How close you are to a first share'; debt(); cash(); if (star) lines.push(`You already know ${nick(star)} as a customer. Learning how it earns is good practice, and not a reason to buy it.`); }
  else if (goal === 'own') {
    title = own.length ? 'What you own, in plain words' : 'You don’t seem to own anything yet';
    if (own.length) { const all = own.reduce((n, h) => n + h.value, 0); const part = Math.round((own[0].value / all) * 100); lines.push(`You own ${$(all)} across ${own.length} ${own.length === 1 ? 'holding' : 'holdings'}, and ${part}% of it is in ${own[0].name}.`); lines.push(own[0].kind === 'fund' ? 'That is a fund, so it is already split between many companies.' : own[0].kind === 'share' ? 'That is one company, so its news moves your total the most.' : 'It is worth knowing what moves its value.'); const paid = own.filter((h) => h.cost); const gain = paid.reduce((n, h) => n + h.value - h.cost, 0); if (paid.length) lines.push(gain === 0 ? 'Where we know what you paid, it is worth the same today.' : `Where we know what you paid, you are ${gain > 0 ? 'up' : 'down'} ${$(Math.abs(gain))}. It is only final when you sell.`); }
    else lines.push('We see no investments in your data. If yours are somewhere else, you can connect that account too.', 'Until then, this page shows the businesses you pay, which is what owners own.');
  } else {
    title = star ? `${nick(star)}, from the owner’s side` : 'Your spending, from the owner’s side';
    if (star) { const t = TYPES[star.type]; lines.push(`You bring ${nick(star)} about ${$(star.monthly * 12)} a year. A typical ${t.noun} keeps ${$(kept(star) * 12)} of that.`, `The biggest bill is ${t.split[0][0].toLowerCase()}, at about ${t.split[0][1]}% of sales.`); const best = [...cs].sort((x, y) => kept(y) - kept(x))[0]; if (best !== star) lines.push(`The business that likely earns the most from you is ${nick(best)}, with ${$(kept(best) * 12)} a year.`); }
    else lines.push('We don’t see a big public company in your payments yet, so the lessons use the kinds of business you do pay.');
  }
  const [lessons, game] = FITS[goal] || FITS.business; const next = lessons.find((id) => !progress.lessons?.[id]);
  return { title, lines, go: next ? `lesson:${next}` : `game:${game}` };
}
