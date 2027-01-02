// Everything that changes by country: money, names of markets, and how people bring in their own spending.
// `provider` is the switch: 'plaid' connects a bank, 'upload' reads a statement file on the person's own device.
// `scale` turns the games' base amounts into everyday local amounts ($5 coffee, ₹250 coffee).
export const REGIONS = {
  us: { id: 'us', name: 'United States', provider: 'plaid', code: 'USD', money: 'US dollars', symbol: '$', locale: 'en-US', scale: 1, unit: 'dollar', cents: 'cents', cent: 'cent', card: '20%',
    market: '', fund: '' },
  in: { id: 'in', name: 'India', provider: 'upload', code: 'INR', money: 'Indian rupees', symbol: '₹', locale: 'en-IN', scale: 50, unit: 'rupee', cents: 'paise', cent: 'paisa', card: '40%',
    market: 'India’s two main exchanges are the NSE and the BSE, and people usually keep their shares in a demat account.', fund: 'In India, many index funds follow the Nifty 50, a list of 50 large companies.' },
  sg: { id: 'sg', name: 'Singapore', provider: 'upload', code: 'SGD', money: 'Singapore dollars', symbol: 'S$', locale: 'en-SG', scale: 1, unit: 'dollar', cents: 'cents', cent: 'cent', card: '27%',
    market: 'Singapore’s exchange is the SGX. Shares bought there are often kept in a CDP account.', fund: 'Singapore’s best known index, the Straits Times Index, follows only 30 companies, so it is a narrower mix than a world index.' },
};
// From a two-letter country code. Null for a country the app does not cover yet.
export const regionFor = (code) => (/^(US|IN|SG)$/.test(code || '') ? code.toLowerCase() : null);
export const regionOf = (id) => (Object.hasOwn(REGIONS, id) ? REGIONS[id] : REGIONS.us);

export const moneyIn = (r, n, d = 0) => {
  const text = Math.abs(d ? n : Math.round(n)).toLocaleString(r.locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  return `${n < 0 && /[1-9]/.test(text) ? '-' : ''}${r.symbol}${text}`;
};
export const wordsIn = (r, t) => (r.id === 'us' ? t : t.replace(/(?<![A-Z])\$(?=\d)/g, r.symbol).replace(/\bdollar/g, r.unit).replace(/\bcents\b/g, r.cents).replace(/\bcent\b/g, r.cent));

// The pages show one country at a time. The server never uses this: it passes a region instead.
let now = REGIONS.us;
export const setRegion = (id) => { now = regionOf(id); };
export const region = () => now;
// Real local amounts, such as someone's spending.
export const money = (n, d) => moneyIn(now, n, d);
// Pretend amounts from games and labs.
export const play = (n, d) => moneyIn(now, n * now.scale, d);
// Text about parts of a whole, such as "$2 of every $100", which is true in any currency.
export const local = (t) => wordsIn(now, t);
export const short = (n) => {
  const s = now.symbol;
  if (now.id === 'in' && n >= 1e5) return n >= 1e7 ? `${s}${(n / 1e7).toFixed(1)} cr` : `${s}${(n / 1e5).toFixed(1)} lakh`;
  return n >= 1e6 ? `${s}${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${s}${Math.round(n / 1000)}k` : `${s}${Math.round(n)}`;
};
// Company sized pretend amounts, given in millions. India counts in crore (10 million).
export const large = (m) => (now.id === 'in' ? `${money((m * now.scale) / 10)} crore` : `${money(m)}M`);
