// Repeatable random numbers, so a game can be replayed and tested.
export const rng = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Monthly compounding with deposits at the end of each month.
export function grow(start, monthly, annualRate, years) {
  const pts = [{ year: 0, value: start, paid: start }];
  let v = start;
  const m = (1 + annualRate) ** (1 / 12) - 1;
  for (let i = 1; i <= years * 12; i++) {
    v = v * (1 + m) + monthly;
    if (i % 12 === 0) pts.push({ year: i / 12, value: v, paid: start + monthly * i });
  }
  return pts;
}

// 1,000 simulated ten-year results for $1,000 split over n similar companies.
export function spread(n, seed, runs = 1000) {
  const r = rng(seed); const nor = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const out = [];
  for (let k = 0; k < runs; k++) {
    const market = nor() * 0.38; let v = 0;
    for (let i = 0; i < n; i++) v += Math.exp(0.7 - 0.38 ** 2 / 2 - 0.85 ** 2 / 2 + market + nor() * 0.85);
    out.push((v / n) * 1000);
  }
  return out.sort((a, b) => a - b);
}

// A tiny exchange. Orders match best price first.
export function matchOrder(book, side, size, limit) {
  const other = side === 'buy' ? 'asks' : 'bids';
  const levels = book[other].map((l) => ({ ...l })); const fills = []; let left = size;
  while (left && levels.length && (limit == null || (side === 'buy' ? levels[0].price <= limit : levels[0].price >= limit))) {
    const l = levels[0]; const x = Math.min(left, l.size);
    fills.push({ price: l.price, size: x }); left -= x; l.size -= x;
    if (!l.size) levels.shift();
  }
  const next = { ...book, [other]: levels, last: fills.length ? fills.at(-1).price : book.last };
  if (left && limit != null) {
    const mine = side === 'buy' ? 'bids' : 'asks'; const rows = book[mine].map((l) => ({ ...l })); const same = rows.find((l) => l.price === limit);
    if (same) { same.size += left; same.you = true; } else rows.push({ price: limit, size: left, you: true });
    next[mine] = rows.sort((a, b) => (side === 'buy' ? b.price - a.price : a.price - b.price));
  }
  return { book: next, fills, left };
}
