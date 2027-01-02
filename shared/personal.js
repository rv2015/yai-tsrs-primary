// Turns someone's spending and answers into the cast for every lesson and game.
import { profitShare, TYPES } from './business.js';
import { region } from './region.js';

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
