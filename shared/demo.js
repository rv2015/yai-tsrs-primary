// An invented person's bank data, with familiar shops.
// Sample bank data in the same shape Plaid returns, so it exercises the same analysis code.
// Positive amounts are money going out, as in Plaid's API.
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);

export function demoData(now = Date.now()) {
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
      iso_currency_code: 'USD',
      personal_finance_category: { primary, detailed: detailed || primary },
    });

  for (let m = 0; m < 3; m++) {
    const d = m * 30;
    add(d + 1, 'Brightside Studio Payroll', -1650, 'INCOME', 'INCOME_WAGES');
    add(d + 15, 'Brightside Studio Payroll', -1650, 'INCOME', 'INCOME_WAGES');
    add(d + 27, 'Maple Court Apartments', 1390, 'RENT_AND_UTILITIES', 'RENT_AND_UTILITIES_RENT');
    add(d + 20, 'City Power', 74 + m * 6, 'RENT_AND_UTILITIES', 'RENT_AND_UTILITIES_GAS_AND_ELECTRICITY');
    add(d + 18, 'Verizon', 45, 'RENT_AND_UTILITIES', 'RENT_AND_UTILITIES_INTERNET_AND_CABLE');
    add(d + 9, 'Metro Transit Pass', 68, 'TRANSPORTATION', 'TRANSPORTATION_PUBLIC_TRANSIT');
    add(d + 5, 'Netflix', 17.99, 'ENTERTAINMENT', 'ENTERTAINMENT_TV_AND_MOVIES');
    add(d + 12, 'Spotify', 11.99, 'ENTERTAINMENT', 'ENTERTAINMENT_MUSIC_AND_AUDIO');
    add(d + 22, 'Planet Fitness', 25, 'PERSONAL_CARE', 'PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS');
    add(d + 23, 'Credit Card Interest', 31.4, 'BANK_FEES', 'BANK_FEES_INTEREST_CHARGE');
    add(d + 25, 'Transfer to Savings', 150, 'TRANSFER_OUT', 'TRANSFER_OUT_SAVINGS');
    [3, 10, 17, 24].forEach((x, i) => add(d + x, 'Kroger', 72 + ((i * 7 + m * 3) % 19), 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_GROCERIES'));
    [2, 6, 8, 13, 16, 21, 26, 29].forEach((x, i) =>
      add(d + x, i % 2 ? 'Chipotle' : 'DoorDash', 23 + ((i * 11 + m * 5) % 21), 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_RESTAURANT'));
    [4, 7, 11, 15, 19, 23, 28].forEach((x, i) => add(d + x, 'Starbucks', 5.5 + (i % 3), 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_COFFEE'));
    add(d + 14, 'Nike', 86 + m * 14, 'GENERAL_MERCHANDISE', 'GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES');
    add(d + 7, 'Amazon', 59 - m * 8, 'GENERAL_MERCHANDISE', 'GENERAL_MERCHANDISE_ELECTRONICS');
  }
  add(40, 'Account overdraft fee', 34, 'BANK_FEES', 'BANK_FEES_OVERDRAFT_FEES');

  return {
    source: 'demo',
    accounts: [
      { name: 'Everyday Checking', type: 'depository', subtype: 'checking', balances: { current: 1240.55 } },
      { name: 'Rainy Day Savings', type: 'depository', subtype: 'savings', balances: { current: 1875 } },
      { name: 'Blue Card', type: 'credit', subtype: 'credit card', balances: { current: 1580.2, limit: 4000 } },
    ],
    transactions: tx,
  };
}
