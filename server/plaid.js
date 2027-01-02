const HOSTS = { sandbox: 'https://sandbox.plaid.com', production: 'https://production.plaid.com' };

async function call(env, path, body) {
  const mode = env.PLAID_ENV || 'sandbox';
  if (!HOSTS[mode]) throw new Error('PLAID_ENV must be sandbox or production');
  const res = await fetch(HOSTS[mode] + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'PLAID-CLIENT-ID': env.PLAID_CLIENT_ID,
      'PLAID-SECRET': env.PLAID_SECRET,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error_message || `Plaid returned HTTP ${res.status}`);
    err.code = json.error_code;
    throw err;
  }
  return json;
}

export async function createLinkToken(env, userId) {
  const countries = (env.PLAID_COUNTRY_CODES || 'US').split(',').map((s) => s.trim());
  const body = {
    client_name: 'Moneyscape', language: 'en', country_codes: countries,
    user: { client_user_id: userId }, products: ['transactions'], optional_products: ['investments'], transactions: { days_requested: 365 },
  };
  if (env.PLAID_REDIRECT_URI) body.redirect_uri = env.PLAID_REDIRECT_URI;
  return (await call(env, '/link/token/create', body)).link_token;
}

export const exchange = async (env, publicToken) => (await call(env, '/item/public_token/exchange', { public_token: publicToken })).access_token;
const GONE = ['ITEM_NOT_FOUND', 'INVALID_ACCESS_TOKEN'];
export const removeItem = (env, accessToken) => call(env, '/item/remove', { access_token: accessToken }).catch((e) => { if (!GONE.includes(e.code)) throw e; });

async function syncAll(env, accessToken) {
  const byId = new Map();
  let cursor;
  let status;
  for (let page = 0; page < 40; page++) {
    const r = await call(env, '/transactions/sync', { access_token: accessToken, cursor, count: 500 });
    for (const t of [...r.added, ...r.modified]) byId.set(t.transaction_id, t);
    for (const t of r.removed) byId.delete(t.transaction_id);
    cursor = r.next_cursor;
    status = r.transactions_update_status;
    if (!r.has_more) break;
  }
  return { status, transactions: [...byId.values()] };
}

// Investments are read only where there is an investment account, and a problem there never hides the rest.
async function investmentsOf(env, { token, old }, accounts) {
  if (!accounts.some((a) => ['investment', 'brokerage'].includes(a.type))) return { state: old ? 'ask' : 'none' };
  const state = (e) => ({ ADDITIONAL_CONSENT_REQUIRED: 'ask', NO_INVESTMENT_ACCOUNTS: 'none', PRODUCTS_NOT_SUPPORTED: 'none', PRODUCT_NOT_READY: 'wait' }[e.code] || (console.error(JSON.stringify({ investments: e.code || e.message })), 'error'));
  let held; try { held = await call(env, '/investments/holdings/get', { access_token: token }); } catch (e) { return { state: state(e) }; }
  const out = { state: 'ok', holdings: held.holdings || [], securities: held.securities || [], activity: [] };
  try {
    const day = (ago) => new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);
    for (let page = 0; page < 20; page++) {
      const r = await call(env, '/investments/transactions/get', { access_token: token, start_date: day(365), end_date: day(0), options: { count: 500, offset: out.activity.length } });
      out.activity.push(...r.investment_transactions);
      if (!r.investment_transactions.length || out.activity.length >= r.total_investment_transactions) break;
    }
  } catch (e) { out.activity = []; if (state(e) === 'wait') out.state = 'wait'; }
  return out;
}

async function readBank(env, bank) {
  const [data, { accounts }] = await Promise.all([syncAll(env, bank.token), call(env, '/accounts/get', { access_token: bank.token })]);
  return { ...data, accounts, investments: await investmentsOf(env, bank, accounts) };
}

// Every connected bank, added together. `waiting` means Plaid is still collecting, so there is more to come.
export async function fetchBankData(env, banks) {
  const all = await Promise.all(banks.map((b) => readBank(env, b))); const own = all.map((b) => b.investments); const states = own.map((o) => o.state);
  return {
    waiting: all.some((b) => ['NOT_READY', 'INITIAL_UPDATE_COMPLETE'].includes(b.status) || b.investments.state === 'wait'),
    source: 'plaid', accounts: all.flatMap((b) => b.accounts), transactions: all.flatMap((b) => b.transactions),
    investments: { state: ['wait', 'error', 'ask', 'ok'].find((s) => states.includes(s)) || 'none', holdings: own.flatMap((o) => o.holdings || []), securities: own.flatMap((o) => o.securities || []), activity: own.flatMap((o) => o.activity || []) },
  };
}

// Which bank a connection is for, so connecting the same one again replaces it and nothing is counted twice.
export const bankOf = async (env, token) => (await call(env, '/item/get', { access_token: token })).item?.institution_id || null;
