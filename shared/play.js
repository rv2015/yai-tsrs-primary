// What makes each game personal: which shop, what happens to it, what the city starts with, and how it compares with real life.
import { profitShare, TYPES } from './business.js';
import { an, DAYS, facts, nick } from './personal.js';
import { SHOPS } from './shop.js';
import { SLOTS } from './exchange.js';

const starFirst = (a, me = {}) => [...a.companies].sort((x, y) => (y.name === me.star) - (x.name === me.star));

// One company for each kind of shop they could run, their favourite first.
export const shopChoices = (a, me) => starFirst(a, me).filter((c, i, all) => SHOPS[c.type] && all.findIndex((x) => x.type === c.type) === i);

// One happening for each quarter after the first. `demand` and `cost` change that quarter only.
export function happenings(a, me, type, mine) {
  const t = SHOPS[type]; const who = mine && nick(mine); const noun = TYPES[type].noun; const goods = t.goods.toLowerCase();
  const moved = facts(a, me).find((x) => x.id === 'moved'); const up = moved && / more from you /.test(moved.title); const at = moved?.company;
  const ride = a.companies.find((c) => c.type === 'delivery'); const near = a.companies.find((c) => c.type !== type && ['fitness', 'grocery', 'clothing', 'cafe', 'restaurant'].includes(c.type));
  return [
    null,
    Number.isInteger(mine?.day) ? { title: `${DAYS[mine.day]} get busy`, text: `You mostly go to ${who} on ${DAYS[mine.day]}. Your own customers have picked the same day, so you need enough staff for it.`, demand: 1.1 }
      : { title: 'Regulars find you', text: mine?.visits > 1 ? `People who come about ${mine.visits} times a month, as you do at ${who}, start to make this their usual place.` : 'The first customers come back and bring friends.', demand: 1.08 },
    { title: 'A rival opens across the road', text: who ? `It is a big ${noun}, the kind of business ${who} is. Some of your customers go and have a look.` : `It is a big ${noun}. Some of your customers go and have a look.`, demand: 0.88 },
    moved ? { title: up ? 'Customers spend more' : 'Customers cut back', text: up ? `You paid ${at} more than usual lately. This quarter your customers do the same here.` : `You paid ${at} less than usual lately. This quarter your customers do the same here.`, demand: up ? 1.12 : 0.9 }
      : { title: 'A kind review', text: 'Someone writes about you online, and a few more people walk in.', demand: 1.06 },
    { title: `${t.goods} ${type === 'cafe' || type === 'restaurant' ? 'cost' : 'costs'} more`, text: `${who ? `${who} would face this too. ` : ''}What you pay for ${goods} is up 12%. You can raise prices, accept less profit, or change the quality.`, cost: 1.12 },
    ride ? { title: 'A delivery app calls', text: `You use ${nick(ride)} as a customer. Now an app like it sends you orders and keeps a cut of each one.`, demand: 1.16, cost: 1.12 }
      : near ? { title: `${an(TYPES[near.type].noun).replace(/^a/, 'A')} moves in next door`, text: `It is the kind of place ${nick(near)} is, and its visitors walk past your window.`, demand: 1.1 }
        : { title: 'A new bus stop', text: 'More people walk past your window every day.', demand: 1.1 },
    { title: 'Money gets tight', text: a.companies.length > 2 ? `People look through their spending, as you could with your ${a.companies.length} companies, and drop what they miss least.` : 'People look through their spending and drop what they miss least.', demand: 0.88 },
    { title: 'The busy season', text: 'Everyone is out shopping. It is your last quarter, so make it count.', demand: 1.14 },
  ];
}

// How much of each 100 in sales the player kept, next to a typical business of that kind.
export function kept100(history) {
  const sales = history.reduce((n, h) => n + (h.sales || 0), 0);
  return sales > 0 ? Math.round((history.reduce((n, h) => n + h.profit, 0) / sales) * 100) : null;
}

// Every industry they could put in the city, and the company they know it from.
export const districts = (a, me, first) => { const list = starFirst(a, me); return [...new Set([...(first ? [first] : []), ...list.map((c) => c.type), 'cafe', 'streaming', 'clothing'])].map((id) => ({ id, like: list.find((c) => c.type === id)?.name || null })).filter((d, i) => d.like || i < 3 || d.id === first); };

// Real holdings as a starting mix for the city, in steps of 500 out of 10,000. Null when nothing fits.
export function ownMix(a, types) {
  const sums = { a: 0, b: 0, c: 0, index: 0 }; let cash = 0; let out = 0;
  for (const h of a.own?.holdings || []) {
    if (!(h.value > 0)) continue;
    const type = h.kind === 'share' && a.companies.find((c) => c.name === h.company)?.type; const i = types.findIndex((t) => t.id === type);
    if (h.kind === 'fund') sums.index += h.value; else if (h.kind === 'cash') cash += h.value; else if (type && i >= 0) sums[SLOTS[i]] += h.value; else out += 1;
  }
  const all = cash + Object.values(sums).reduce((n, v) => n + v, 0); if (all === cash) return null;
  const mix = Object.fromEntries(SLOTS.map((s) => [s, Math.floor((sums[s] / all) * 20) * 500])); const used = SLOTS.reduce((n, s) => n + mix[s], 0);
  return used ? { mix: { cash: 10000 - used, ...mix }, out } : null;
}

// A clue for people who are new to this. It points at what to think about and never gives the answer.
export function clue(ev, type) {
  if (ev.kind !== 'company') return 'This story is about almost every company at once, not one industry.';
  const t = TYPES[type]; const [cost, share] = t.split[0];
  return `${an(t.noun).replace(/^a/, 'A')} keeps about ${profitShare(type)}% of its sales as profit. Its biggest cost is ${cost.toLowerCase()}, at about ${share}%. Does this news help or hurt that?`;
}
