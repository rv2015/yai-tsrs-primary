import { isCompany } from './business.js';
import { GOALS } from './goals.js';

export const LESSONS = ['share', 'business', 'price', 'market', 'read', 'spread', 'basics'];
const best = (list, key, max) => Math.max(0, ...list.map((p) => (Number.isFinite(p?.[key]) ? Math.min(max, Math.round(p[key])) : 0)));

// What the learner told us or got wrong. The newest answer wins, and only values the app knows are kept.
function about(list) {
  const me = {};
  for (const m of list.map((p) => p?.me).filter((x) => x && typeof x === 'object')) {
    if ([0, 1, 2].includes(m.level)) me.level = m.level;
    if (typeof m.goal === 'string' && Object.hasOwn(GOALS, m.goal)) me.goal = m.goal;
    if (typeof m.star === 'string' && isCompany(m.star)) me.star = m.star;
    if (Array.isArray(m.missed)) me.missed = LESSONS.flatMap((l) => [0, 1, 2].map((i) => l + i)).filter((id) => m.missed.includes(id));
  }
  return Object.keys(me).length ? { me } : {};
}

// Keeps the best of several saves, so playing signed out and then signing in never loses anything.
export function mergeProgress(...list) {
  return {
    lessons: Object.fromEntries(LESSONS.filter((id) => list.some((p) => p?.lessons?.[id] === true)).map((id) => [id, true])),
    shop: best(list, 'shop', 1e9), city: best(list, 'city', 8), drive: best(list, 'drive', 10), ...about(list),
  };
}
