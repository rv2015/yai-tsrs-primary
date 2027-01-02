import { env, exports } from 'cloudflare:workers';
import { evictAllDurableObjects, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';

const O = 'https://app.test'; const PW = 'correct horse battery';
const real = globalThis.fetch; let sent; let removed; let plaidFails; let bank; let ready; let owns; let links = 0; let asked; let aiSays = [];
beforeAll(() => {
  globalThis.fetch = async (url, opt) => { // fake Plaid and AI
    url = String(url); const body = JSON.parse(opt.body); const ok = (j, status = 200) => Response.json(j, { status });
    if (plaidFails && url.includes('plaid.com')) return ok({ error_code: plaidFails, error_message: 'x' }, 400);
    if (url.endsWith('/link/token/create')) { asked = body; return ok({ link_token: 'link-1' }); }
    if (url.endsWith('/public_token/exchange')) return ok({ access_token: `access-SECRET${body.public_token === 'p' ? '' : ++links}` });
    if (url.endsWith('/item/get')) return ok({ item: { institution_id: body.access_token === 'access-SECRET' ? 'ins_1' : bank } });
    if (url.endsWith('/investments/holdings/get')) return owns === 'consent' ? ok({ error_code: 'ADDITIONAL_CONSENT_REQUIRED' }, 400) : ok({ holdings: [{ security_id: 's', institution_value: 500, cost_basis: 400, iso_currency_code: 'USD' }], securities: [{ security_id: 's', name: 'Apple Inc.', ticker_symbol: 'AAPL', type: 'equity' }] });
    if (url.endsWith('/investments/transactions/get')) return ok({ total_investment_transactions: 2, investment_transactions: [body.options.offset ? { type: 'cash', subtype: 'dividend', amount: -5 } : { type: 'buy', subtype: 'buy', amount: 100 }] });
    if (url.endsWith('/transactions/sync')) {
      if (ready === 'no') return ok({ added: [], modified: [], removed: [], next_cursor: '', has_more: false, transactions_update_status: 'NOT_READY' });
      const t = (id, amount) => ({ transaction_id: id, amount, date: new Date().toISOString().slice(0, 10), name: 'PrivateShop', personal_finance_category: { primary: 'TRAVEL', detailed: 'TRAVEL' } });
      return ok(body.cursor ? { added: [t('c', 70)], modified: [t('b', 40)], removed: [{ transaction_id: 'a' }], next_cursor: '2', has_more: false, transactions_update_status: ready === 'part' ? 'INITIAL_UPDATE_COMPLETE' : 'HISTORICAL_UPDATE_COMPLETE' }
        : { added: [t('a', 999), t('b', 30)], modified: [], removed: [], next_cursor: '1', has_more: true });
    }
    if (url.endsWith('/accounts/get')) return ok({ accounts: [{ type: 'depository', name: 'My Acct', balances: { current: 10 } }, ...(owns ? [{ type: 'investment', name: 'My Acct 2', balances: { current: 500 } }] : [])] });
    if (url.endsWith('/item/remove')) { removed.push(body.access_token); return ok({}); }
    if (url === 'https://ai.test/v1/chat/completions') { sent = opt.body; return ok({ choices: [{ message: { content: aiSays.shift() ?? 'Hello — there' } }] }); }
    throw new Error('unexpected ' + url);
  };
});
afterAll(() => { globalThis.fetch = real; });
beforeEach(() => { removed = []; sent = ''; plaidFails = null; bank = 'ins_2'; ready = 'yes'; owns = null; });

let ip = 0;
const call = async (path, { body, cookie, origin = O, from = `10.0.0.${++ip}`, type = 'application/json' } = {}) => {
  const text = body === undefined ? undefined : JSON.stringify(body);
  const r = await exports.default.fetch(O + path, { method: text === undefined ? 'GET' : 'POST', body: text, headers: { 'cf-connecting-ip': from, ...(cookie && { cookie }), ...(text !== undefined && { 'content-type': type, 'content-length': String(text.length), ...(origin && { origin }) }) } });
  return new Response(await r.arrayBuffer(), r); // read it all, so nothing stays open
};
const cookieOf = (r) => r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const join = async (email) => { const r = await call('/api/auth/sign-up/email', { body: { name: 'Sam', email, password: PW } }); expect(r.status).toBe(200); return cookieOf(r); };
const status = async (cookie) => (await call('/api/status', { cookie })).json();

test('sign up, sign out, sign in, and wrong passwords', async () => {
  const r = await call('/api/auth/sign-up/email', { body: { name: 'Sam', email: 'Sam@Example.com', password: PW } });
  expect(r.headers.get('set-cookie')).toMatch(/__Secure-.*HttpOnly/i);
  expect(r.headers.get('set-cookie')).toMatch(/SameSite=Lax/i);
  const cookie = cookieOf(r);
  expect((await status(cookie)).user).toEqual({ name: 'Sam', email: 'sam@example.com' });
  expect((await call('/api/auth/sign-out', { body: {}, cookie })).status).toBe(200);
  expect((await status(cookie)).user).toBeNull();
  expect((await call('/api/auth/sign-in/email', { body: { email: 'sam@example.com', password: 'not the password' } })).status).toBe(401);
  const back = await call('/api/auth/sign-in/email', { body: { email: 'sam@example.com', password: PW } });
  await evictAllDurableObjects(); // survives a restart
  expect((await status(cookieOf(back))).user.email).toBe('sam@example.com');
  expect((await call('/api/auth/sign-up/email', { body: { name: 'Sam', email: 'short@example.com', password: 'short' } })).status).toBe(400);
  await runInDurableObject(env.ACCOUNTS.getByName('main'), (_, ctx) => {
    const [row] = ctx.storage.sql.exec('select password from account').toArray();
    expect(row.password).not.toContain(PW);
  });
});

test('slows down password guessing', async () => {
  await join('guess@example.com');
  const codes = [];
  for (let i = 0; i < 10; i++) codes.push((await call('/api/auth/sign-in/email', { from: '9.9.9.9', body: { email: 'guess@example.com', password: `wrong password ${i}` } })).status);
  expect(codes.at(-1)).toBe(429);
});

test('bank data belongs to one account, is encrypted, and is never exposed', async () => {
  const [a, b] = [await join('a@example.com'), await join('b@example.com')];
  expect((await (await call('/api/plaid/link-token', { body: {}, cookie: a })).json()).link_token).toBe('link-1');
  expect(await (await call('/api/plaid/exchange', { body: { public_token: 'p' }, cookie: a })).text()).not.toContain('SECRET');
  const text = await (await call('/api/analysis', { cookie: a })).text();
  expect(JSON.parse(text)).toMatchObject({ source: 'plaid', spending: 110 });
  expect(text).not.toMatch(/SECRET|My Acct/); expect(text).toContain('PrivateShop'); // their own page lists every shop, and the AI never sees it
  expect((await (await call('/api/analysis', { cookie: b })).json()).source).toBe('demo');
  expect((await (await call('/api/analysis')).json()).source).toBe('demo');
  expect((await status(b)).linked).toBe(false);
  const id = await runInDurableObject(env.ACCOUNTS.getByName('main'), (_, ctx) => ctx.storage.sql.exec("select id from user where email='a@example.com'").one().id);
  await runInDurableObject(env.PERSON.getByName(id), (_, ctx) => {
    for (const k of ['banks', 'analysis']) expect(new TextDecoder().decode(ctx.storage.kv.get(k).data)).not.toMatch(/SECRET|plaid|ins_/);
  });

  const q = { messages: [{ role: 'user', content: 'Hi' }] };
  expect((await call('/api/coach', { body: q, cookie: a })).status).toBe(403);
  expect((await (await call('/api/coach', { body: { ...q, consent: true }, cookie: a })).json()).answer).toBe('Hello, there');
  aiSays = ['{"use":[{"tool":"set_level","with":{"level":2}}]}', '{"say":"Done"}'];
  expect(await (await call('/api/coach', { body: { ...q, consent: true, at: 'price' }, cookie: a })).json()).toMatchObject({ answer: 'Done', set: { level: 2 }, steps: ["Set your lessons to “Fairly confident”"] });
  expect(sent).toContain('Tool results');
  expect(sent).toContain('lesson on what moves share prices');
  for (const secret of ['Sam', '@example.com', 'access-SECRET']) expect(sent).not.toContain(secret);
  expect(sent).not.toMatch(/SECRET|PrivateShop|My Acct|a@example|Sam/);

  // A bank outage shows the last results, and an unused bank is disconnected.
  plaidFails = 'ITEM_LOGIN_REQUIRED';
  await runInDurableObject(env.PERSON.getByName(id), async (p) => { const s = await p.read('analysis'); await p.write('analysis', { ...s, at: 0 }); });
  const old = await (await call('/api/analysis', { cookie: a })).json();
  expect(old.spending).toBe(110); expect(old.notice).toMatch(/connect again/);
  plaidFails = null;
  expect(await runDurableObjectAlarm(env.PERSON.getByName(id))).toBe(true);
  expect(removed).toEqual(['access-SECRET']);
  expect((await status(a)).linked).toBe(false);
});

test('waits for everything the bank will send, and never keeps a part of it as the final answer', async () => {
  const cookie = await join('slow@example.com'); const get = async () => (await call('/api/analysis', { cookie })).json(); ready = 'no';
  const id = await runInDurableObject(env.ACCOUNTS.getByName('main'), (_, ctx) => ctx.storage.sql.exec("select id from user where email='slow@example.com'").one().id);
  const later = (ms) => runInDurableObject(env.PERSON.getByName(id), async (p) => { const s = await p.read('analysis'); await p.write('analysis', { ...s, at: s.at - ms }); });
  await call('/api/plaid/link-token', { body: {}, cookie }); expect(asked).toMatchObject({ products: ['transactions'], optional_products: ['investments'], transactions: { days_requested: 365 } });
  await call('/api/plaid/exchange', { body: { public_token: 'p' }, cookie });
  expect(await get()).toMatchObject({ source: 'plaid', count: 0, waiting: true });
  ready = 'part'; await later(3000); expect(await get()).toMatchObject({ count: 2, waiting: true });
  ready = 'yes'; await later(3000); const full = await get(); expect(full.count).toBe(2); expect(full.waiting).toBeUndefined();
  // A bank that never finishes stops being "still coming" after an hour.
  ready = 'part'; await runInDurableObject(env.PERSON.getByName(id), async (p) => { await p.write('banks', (await p.banks()).map((b) => ({ ...b, at: 0 }))); p.kv.delete('analysis'); });
  expect((await get()).waiting).toBeUndefined();
  // Results saved before investments existed are read again.
  await runInDurableObject(env.PERSON.getByName(id), async (p) => p.write('analysis', { at: Date.now(), a: { old: true } })); expect((await get()).old).toBeUndefined();
});

test('reads investments and adds up several banks', async () => {
  const cookie = await join('owner@example.com'); const get = async () => (await call('/api/analysis', { cookie })).json(); const add = (t) => call('/api/plaid/exchange', { body: { public_token: t }, cookie }); owns = 'yes';
  await add('p'); const one = await get();
  expect(one).toMatchObject({ invested: 500, spending: 110, own: { state: 'ok', holdings: [{ name: 'Apple Inc.', ticker: 'AAPL', kind: 'share', company: 'Apple', value: 500, cost: 400 }], moves: { bought: 100, earned: 5, count: 2 } } });
  await call('/api/coach', { body: { consent: true, messages: [{ role: 'user', content: 'Hi' }] }, cookie }); expect(sent).toMatch(/AAPL/); expect(sent).not.toMatch(/PrivateShop|My Acct|ins_/);
  await add('q'); expect(await status(cookie)).toMatchObject({ linked: true, banks: 2 }); expect(await get()).toMatchObject({ cash: 20, invested: 1000, spending: 220, own: { holdings: [{ value: 1000 }] } }); expect(removed).toEqual([]);
  await add('p'); expect((await status(cookie)).banks).toBe(2); expect(removed).toEqual(['access-SECRET']); // the same bank is replaced, never doubled
  owns = 'consent'; await add('p'); expect(await get()).toMatchObject({ spending: 220, own: { state: 'ask', holdings: [] } });
  removed = []; expect((await call('/api/disconnect', { body: {}, cookie })).status).toBe(200); expect(removed.length).toBe(2); expect(await status(cookie)).toMatchObject({ linked: false, banks: 0 });
});

test('a bank connected before this version still works', async () => {
  const cookie = await join('early@example.com'); const id = await runInDurableObject(env.ACCOUNTS.getByName('main'), (_, ctx) => ctx.storage.sql.exec("select id from user where email='early@example.com'").one().id);
  await runInDurableObject(env.PERSON.getByName(id), (p) => p.write('token', 'access-SECRET'));
  expect(await status(cookie)).toMatchObject({ linked: true, banks: 1 }); expect(await (await call('/api/analysis', { cookie })).json()).toMatchObject({ spending: 110, own: { state: 'ask' } });
  await call('/api/plaid/exchange', { body: { public_token: 'p' }, cookie }); expect(removed).toEqual(['access-SECRET']); expect((await status(cookie)).banks).toBe(1);
  await call('/api/disconnect', { body: {}, cookie }); expect((await status(cookie)).linked).toBe(false);
});

test('deleting an account ends the bank link and removes everything', async () => {
  const cookie = await join('gone@example.com');
  await call('/api/plaid/exchange', { body: { public_token: 'p' }, cookie });
  expect((await call('/api/auth/delete-user', { body: { password: 'wrong wrong wrong' }, cookie })).status).toBe(400);
  plaidFails = 'INTERNAL_SERVER_ERROR';
  expect((await call('/api/auth/delete-user', { body: { password: PW }, cookie })).status).toBe(503);
  expect((await status(cookie)).linked).toBe(true); // nothing half deleted
  plaidFails = null;
  expect((await call('/api/auth/delete-user', { body: { password: PW }, cookie })).status).toBe(200);
  expect(removed).toEqual(['access-SECRET']);
  expect((await status(cookie)).user).toBeNull();
  expect((await call('/api/auth/sign-in/email', { body: { email: 'gone@example.com', password: PW } })).status).toBe(401);
});

test('progress keeps the best of both and ignores nonsense', async () => {
  const cookie = await join('play@example.com');
  await call('/api/progress', { cookie, body: { lessons: { share: true }, city: 6, shop: 100 } });
  const p = await (await call('/api/progress', { cookie, body: { lessons: { price: true, evil: true }, city: 3, shop: 900, drive: 'x', extra: 1 } })).json();
  expect(p).toEqual({ lessons: { share: true, price: true }, shop: 900, city: 6, drive: 0 });
  expect((await status(cookie)).progress).toEqual(p);
});

test('a saved statement belongs to one account and one country', async () => {
  const [a, b] = [await join('st1@example.com'), await join('st2@example.com')]; const get = async (c, r) => (await call(`/api/analysis${r ? `?region=${r}` : ''}`, { cookie: c })).json();
  const body = { region: 'in', count: 40, months: 3, income: 50000, cash: null, categories: { dining: 4000 }, companies: [{ name: 'Swiggy', monthly: 4000, visits: 6 }, { name: 'EvilCo', monthly: 1 }], subscriptions: [] };
  expect((await call('/api/statement', { body: { region: 'us', count: 3 }, cookie: a })).status).toBe(400);
  expect((await call('/api/statement', { body, cookie: a })).status).toBe(200);
  expect(await get(a, 'in')).toMatchObject({ source: 'statement', region: 'in', income: 50000, companies: [{ name: 'Swiggy' }] });
  expect(await get(a)).toMatchObject({ region: 'in' });
  expect(await get(a, 'sg')).toMatchObject({ source: 'demo', region: 'sg' });
  expect(await get(b, 'in')).toMatchObject({ source: 'demo', region: 'in' });
  expect(await get(undefined, 'nowhere')).toMatchObject({ source: 'demo', region: 'us' });
  await call('/api/coach', { body: { consent: true, region: 'in', messages: [{ role: 'user', content: 'Hi' }] }, cookie: a });
  expect(sent).toMatch(/Indian rupees/); expect(sent).toMatch(/Swiggy/); expect(sent).not.toMatch(/EvilCo/);
  const id = await runInDurableObject(env.ACCOUNTS.getByName('main'), (_, ctx) => ctx.storage.sql.exec("select id from user where email='st1@example.com'").one().id);
  await runInDurableObject(env.PERSON.getByName(id), (_, ctx) => expect(new TextDecoder().decode(ctx.storage.kv.get('statement').data)).not.toMatch(/Swiggy/));
  await call('/api/plaid/exchange', { body: { public_token: 'p' }, cookie: a });
  expect(await get(a, 'us')).toMatchObject({ source: 'plaid', region: 'us' });
  await call('/api/disconnect', { body: {}, cookie: a }); // the statement stays until asked
  expect(await status(a)).toMatchObject({ linked: false, statement: 'in' });
  expect(await runDurableObjectAlarm(env.PERSON.getByName(id))).toBe(true);
  expect(await status(a)).toMatchObject({ statement: null });
  await call('/api/statement', { body, cookie: a });
  expect((await call('/api/statement/delete', { body: {}, cookie: a })).status).toBe(200);
  expect(await get(a, 'in')).toMatchObject({ source: 'demo' });
});

test('finds the country a visitor is in', async () => {
  const at = async (country) => (await (await exports.default.fetch(new Request(`${O}/api/status`, { cf: { country } }))).json()).country;
  expect([await at('IN'), await at('SG'), await at('US'), await at('GB'), await at('T1'), await at(undefined)]).toEqual(['in', 'sg', 'us', null, null, null]);
});

test('remembers the chosen country on every device', async () => {
  const cookie = await join('place@example.com');
  expect((await status(cookie)).region).toBeNull();
  for (const region of ['mars', '__proto__', null]) expect((await call('/api/region', { body: { region }, cookie })).status).toBe(400);
  expect((await call('/api/region', { body: { region: 'sg' }, cookie })).status).toBe(200);
  expect((await status(cookie)).region).toBe('sg');
  expect(await (await call('/api/analysis', { cookie })).json()).toMatchObject({ region: 'sg' });
});

test('refuses strangers, other sites and bad input', async () => {
  for (const p of ['/api/coach', '/api/plaid/link-token', '/api/plaid/exchange', '/api/disconnect', '/api/progress', '/api/region', '/api/statement', '/api/statement/delete']) expect((await call(p, { body: {} })).status).toBe(401);
  const cookie = await join('safe@example.com');
  expect((await call('/api/disconnect', { body: {}, cookie, origin: 'https://evil.test' })).status).toBe(403);
  expect((await call('/api/disconnect', { body: {}, cookie, origin: null })).status).toBe(403);
  expect((await call('/api/disconnect', { body: {}, cookie, type: 'text/plain' })).status).toBe(415);
  expect((await call('/api/progress', { body: { x: 'x'.repeat(21000) }, cookie })).status).toBe(413);
  for (const messages of [null, [], [null], [{ role: 'system', content: 'x' }], [{ role: 'user', content: 'x'.repeat(1501) }]]) expect((await call('/api/coach', { body: { consent: true, messages }, cookie })).status).toBe(400);
});

test('with email set up: confirm first, then reset a password', async () => {
  const box = []; const main = env.ACCOUNTS.getByName('main');
  await runInDurableObject(main, (o) => { o.env = { ...o.env, EMAIL: { send: async (m) => { box.push(m); } }, EMAIL_FROM: 'hi@app.test' }; o.byOrigin.clear(); });
  const link = () => box.at(-1).text.match(/https:\S+/)[0].replace(O, '');
  try {
    const r = await call('/api/auth/sign-up/email', { body: { name: 'Mo', email: 'mo@example.com', password: PW } });
    expect((await status(cookieOf(r))).user).toBeNull();
    expect((await call('/api/auth/sign-in/email', { body: { email: 'mo@example.com', password: PW } })).status).toBe(403);
    const ok = await exports.default.fetch(O + link(), { redirect: 'manual' });
    expect((await status(cookieOf(ok))).user.email).toBe('mo@example.com');
    await call('/api/auth/request-password-reset', { body: { email: 'mo@example.com', redirectTo: '/?reset=1' } });
    const go = await exports.default.fetch(O + link(), { redirect: 'manual' });
    const to = new URL(go.headers.get('location'), O);
    expect(to.origin).toBe(O);
    expect((await call('/api/auth/reset-password', { body: { token: to.searchParams.get('token'), newPassword: 'a brand new password' } })).status).toBe(200);
    expect((await status(cookieOf(ok))).user).toBeNull(); // old sessions end
    expect((await call('/api/auth/sign-in/email', { body: { email: 'mo@example.com', password: 'a brand new password' } })).status).toBe(200);
  } finally { await runInDurableObject(main, (o) => { o.env = env; o.byOrigin.clear(); }); }
});
