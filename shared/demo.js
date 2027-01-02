import { regionOf } from './region.js';
// An invented person's bank data, with familiar shops.
// Sample bank data in the same shape Plaid returns, so it exercises the same analysis code.
// Positive amounts are money going out, as in Plaid's API.
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);

// Who the sample shopper pays in each country. Same life, local shops and prices.
const LIFE = {
  us: { pay: 1650, rent: ['Maple Court Apartments', 1390], power: ['City Power', 74, 6], phone: ['Verizon', 45], pass: ['Metro Transit Pass', 68], tv: ['Netflix', 17.99], music: ['Spotify', 11.99], gym: ['Planet Fitness', 25], interest: 31.4, save: 150, food: ['Kroger', 72, 1],
    eat: ['DoorDash', 'Chipotle', 23, 1], coffee: ['Starbucks', 5.5, 1], clothes: ['Nike', 86, 14], online: ['Amazon', 59, 8], fee: 34, balances: [1240.55, 1875, 1580.2] },
  in: { pay: 36000, rent: ['Lakeview Residency Rent', 21000], power: ['City Electricity', 1850, 120], phone: ['Airtel', 599], pass: ['Metro Card', 1400], tv: ['Netflix', 499], music: ['Spotify', 139], gym: ['Neighbourhood Gym', 1200], interest: 880, save: 5000, food: ['DMart', 1450, 25],
    eat: ['Zomato', 'Domino’s', 340, 12], coffee: ['Starbucks', 290, 30], clothes: ['Zudio', 1500, 250], online: ['Flipkart', 1300, 150], fee: 590, balances: [38500, 62000, 26500] },
  sg: { pay: 1950, rent: ['Room Rent', 1250], power: ['City Utilities', 62, 4], phone: ['Singtel', 35], pass: ['Transit Card', 95], tv: ['Netflix', 19.98], music: ['Spotify', 11.98], gym: ['Neighbourhood Gym', 60], interest: 28.5, save: 300, food: ['Sheng Siong', 58, 1],
    eat: ['Grab', 'Old Chang Kee', 14, 0.5], coffee: ['Starbucks', 7.5, 1], clothes: ['Uniqlo', 69, 12], online: ['Shopee', 54, 7], fee: 30, balances: [2650, 5400, 1320] },
};

// The American sample shopper also owns a little.
const has = (id, value, cost) => ({ security_id: id, institution_value: value, cost_basis: cost, iso_currency_code: 'USD' });
const OWNS = {
  state: 'ok', holdings: [has('fund', 642, 560), has('nke', 118, 150), has('nflx', 96, 70), has('cash', 24, null)],
  securities: [{ security_id: 'fund', name: 'Whole Market Index Fund', ticker_symbol: null, type: 'mutual fund' }, { security_id: 'nke', name: 'Nike', ticker_symbol: 'NKE', type: 'equity' }, { security_id: 'nflx', name: 'Netflix', ticker_symbol: 'NFLX', type: 'equity' }, { security_id: 'cash', name: 'US Dollar', type: 'cash', is_cash_equivalent: true }],
  activity: [{ type: 'buy', subtype: 'buy', amount: 300 }, { type: 'sell', subtype: 'sell', amount: -45 }, { type: 'cash', subtype: 'dividend', amount: -9 }, { type: 'fee', subtype: 'account fee', amount: 2 }],
};

export function demoData(now = Date.now(), region = 'us') {
  const L = LIFE[region] || LIFE.us; const place = regionOf(region);
  const tx = [];
  let id = 0;
  const add = (daysAgo, name, amount, primary, detailed) =>
    tx.push({
      transaction_id: `demo-${id++}`,
      date: iso(now - daysAgo * DAY),
      name,
      merchant_name: name,
      amount,
      pending: false,
      iso_currency_code: place.code,
      personal_finance_category: { primary, detailed: detailed || primary },
    });

  for (let m = 0; m < 3; m++) {
    const d = m * 30;
    add(d + 1, 'Brightside Studio Payroll', -L.pay, 'INCOME', 'INCOME_WAGES');
    add(d + 15, 'Brightside Studio Payroll', -L.pay, 'INCOME', 'INCOME_WAGES');
    add(d + 27, ...L.rent, 'RENT_AND_UTILITIES', 'RENT_AND_UTILITIES_RENT');
    add(d + 20, L.power[0], L.power[1] + m * L.power[2], 'RENT_AND_UTILITIES', 'RENT_AND_UTILITIES_GAS_AND_ELECTRICITY');
    add(d + 18, ...L.phone, 'RENT_AND_UTILITIES', 'RENT_AND_UTILITIES_INTERNET_AND_CABLE');
    add(d + 9, ...L.pass, 'TRANSPORTATION', 'TRANSPORTATION_PUBLIC_TRANSIT');
    add(d + 5, ...L.tv, 'ENTERTAINMENT', 'ENTERTAINMENT_TV_AND_MOVIES');
    add(d + 12, ...L.music, 'ENTERTAINMENT', 'ENTERTAINMENT_MUSIC_AND_AUDIO');
    add(d + 22, ...L.gym, 'PERSONAL_CARE', 'PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS');
    add(d + 23, 'Credit Card Interest', L.interest, 'BANK_FEES', 'BANK_FEES_INTEREST_CHARGE');
    add(d + 25, 'Transfer to Savings', L.save, 'TRANSFER_OUT', 'TRANSFER_OUT_SAVINGS');
    [3, 10, 17, 24].forEach((x, i) => add(d + x, L.food[0], L.food[1] + ((i * 7 + m * 3) % 19) * L.food[2], 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_GROCERIES'));
    [2, 6, 8, 13, 16, 21, 26, 29].forEach((x, i) =>
      add(d + x, L.eat[i % 2], L.eat[2] + ((i * 11 + m * 5) % 21) * L.eat[3], 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_RESTAURANT'));
    [4, 7, 11, 15, 19, 23, 28].forEach((x, i) => add(d + x, L.coffee[0], L.coffee[1] + (i % 3) * L.coffee[2], 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_COFFEE'));
    add(d + 14, L.clothes[0], L.clothes[1] + m * L.clothes[2], 'GENERAL_MERCHANDISE', 'GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES');
    add(d + 7, L.online[0], L.online[1] - m * L.online[2], 'GENERAL_MERCHANDISE', 'GENERAL_MERCHANDISE_ELECTRONICS');
  }
  add(40, 'Account overdraft fee', L.fee, 'BANK_FEES', 'BANK_FEES_OVERDRAFT_FEES');

  return {
    source: 'demo',
    region: place.id,
    accounts: [
      { name: 'Everyday Checking', type: 'depository', subtype: 'checking', balances: { current: L.balances[0] } },
      { name: 'Rainy Day Savings', type: 'depository', subtype: 'savings', balances: { current: L.balances[1] } },
      ...(place.id === 'us' ? [{ name: 'Starter Investments', type: 'investment', subtype: 'brokerage', balances: { current: 880 } }] : []),
      { name: 'Blue Card', type: 'credit', subtype: 'credit card', balances: { current: L.balances[2] } },
    ],
    transactions: tx,
    ...(place.id === 'us' && { investments: OWNS }),
  };
}
