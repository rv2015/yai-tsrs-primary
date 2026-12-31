const LESSONS = ['share', 'business', 'price', 'market', 'read', 'spread', 'basics'];
const best = (list, key, max) => Math.max(0, ...list.map((p) => (Number.isFinite(p?.[key]) ? Math.min(max, Math.round(p[key])) : 0)));

// Keeps the best of several saves, so playing signed out and then signing in never loses anything.
export function mergeProgress(...list) {
  return {
    lessons: Object.fromEntries(LESSONS.filter((id) => list.some((p) => p?.lessons?.[id] === true)).map((id) => [id, true])),
    shop: best(list, 'shop', 1e9), city: best(list, 'city', 8), drive: best(list, 'drive', 10),
  };
}
