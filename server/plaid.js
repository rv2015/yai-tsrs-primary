const HOSTS = { sandbox: 'https://sandbox.plaid.com', production: 'https://production.plaid.com' };

export const plaidReady = () => Boolean(process.env.PLAID_CLIENT_ID && process.env.PLAID_SECRET);

async function call(path, body) {
  const env = process.env.PLAID_ENV || 'sandbox';
  if (!HOSTS[env]) throw new Error('PLAID_ENV must be sandbox or production');
  const res = await fetch(HOSTS[env] + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
      'PLAID-SECRET': process.env.PLAID_SECRET,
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

export async function createLinkToken(userId) {
  const countries = (process.env.PLAID_COUNTRY_CODES || 'US').split(',').map((s) => s.trim());
  const body = {
    client_name: 'Moneyscape', language: 'en', country_codes: countries,
    user: { client_user_id: userId }, products: ['transactions'], transactions: { days_requested: 90 },
  };
  if (process.env.PLAID_REDIRECT_URI) body.redirect_uri = process.env.PLAID_REDIRECT_URI;
  return (await call('/link/token/create', body)).link_token;
}

export const exchange = async (publicToken) => (await call('/item/public_token/exchange', { public_token: publicToken })).access_token;
export const removeItem = (accessToken) => call('/item/remove', { access_token: accessToken });

async function syncAll(accessToken) {
  const byId = new Map();
  let cursor;
  let status;
  for (let page = 0; page < 40; page++) {
    const r = await call('/transactions/sync', { access_token: accessToken, cursor, count: 500 });
    for (const t of [...r.added, ...r.modified]) byId.set(t.transaction_id, t);
    for (const t of r.removed) byId.delete(t.transaction_id);
    cursor = r.next_cursor;
    status = r.transactions_update_status;
    if (!r.has_more) break;
  }
  return { status, transactions: [...byId.values()] };
}

export async function fetchBankData(accessToken) {
  // A newly linked bank can take a few seconds to have transactions ready.
  let data;
  for (let i = 0; i < 6; i++) {
    data = await syncAll(accessToken);
    if (data.status !== 'NOT_READY' && data.transactions.length) break;
    await new Promise((r) => setTimeout(r, 2500));
  }
  const { accounts } = await call('/accounts/get', { access_token: accessToken });
  return { source: 'plaid', accounts, transactions: data.transactions };
}
