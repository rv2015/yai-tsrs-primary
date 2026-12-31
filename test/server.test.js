import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';

let server; let base; let sent;
const realFetch = globalThis.fetch;
before(async () => {
  const { createApp } = await import('../server/index.js');
  Object.assign(process.env, { PLAID_CLIENT_ID: 'id', PLAID_SECRET: 'secret', PLAID_ENV: 'sandbox', AI_API_KEY: 'k' });
  // Fake Plaid and AI so tests never leave this machine.
  globalThis.fetch = async (url, opt) => {
    url = String(url);
    if (url.startsWith('http://127.0.0.1')) return realFetch(url, opt);
    const body = JSON.parse(opt.body);
    const ok = (j) => new Response(JSON.stringify(j));
    if (url.endsWith('/link/token/create')) return ok({ link_token: 'link-1' });
    if (url.endsWith('/public_token/exchange')) return ok({ access_token: 'access-SECRET' });
    if (url.endsWith('/transactions/sync')) {
      const t = (id, amount, primary) => ({ transaction_id: id, amount, date: new Date().toISOString().slice(0, 10), name: 'PrivateShop', personal_finance_category: { primary, detailed: primary } });
      return ok(body.cursor ? { added: [t('c', 70, 'TRAVEL')], modified: [t('b', 40, 'TRAVEL')], removed: [{ transaction_id: 'a' }], next_cursor: '2', has_more: false, transactions_update_status: 'HISTORICAL_UPDATE_COMPLETE' }
        : { added: [t('a', 999, 'TRAVEL'), t('b', 30, 'TRAVEL')], modified: [], removed: [], next_cursor: '1', has_more: true });
    }
    if (url.endsWith('/accounts/get')) return ok({ accounts: [{ type: 'depository', name: 'My Acct', balances: { current: 10 } }] });
    if (url.endsWith('/item/remove')) return ok({});
    if (url.endsWith('/chat/completions')) { sent = opt.body; return ok({ choices: [{ message: { content: 'Hello — there' } }] }); }
    throw new Error('unexpected ' + url);
  };
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); globalThis.fetch = realFetch; });

const post = (p, body, cookie) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }) }, body: JSON.stringify(body) });

test('link, sync, analyse, coach and disconnect without exposing secrets', async () => {
  const r = await post('/api/plaid/link-token', {});
  assert.equal((await r.json()).link_token, 'link-1');
  const cookie = r.headers.get('set-cookie').split(';')[0];
  assert.match(r.headers.get('set-cookie'), /HttpOnly.*SameSite=Strict/i);
  const ex = await post('/api/plaid/exchange', { public_token: 'public-1' }, cookie);
  assert.ok(!(await ex.text()).includes('SECRET'));
  const text = await (await fetch(base + '/api/analysis', { headers: { cookie } })).text();
  assert.equal(JSON.parse(text).spending, 110); // paging, edits and removals applied
  assert.equal(JSON.parse(text).source, 'plaid');
  assert.ok(!/SECRET|PrivateShop|My Acct/.test(text));
  const q = { messages: [{ role: 'user', content: 'Hi' }] };
  assert.equal((await post('/api/coach', q, cookie)).status, 403);
  const c = await post('/api/coach', { ...q, consent: true }, cookie);
  assert.equal((await c.json()).answer, 'Hello, there');
  assert.ok(!/SECRET|PrivateShop|My Acct/.test(sent));
  // Another visitor sees sample data, never this bank.
  assert.equal((await (await fetch(base + '/api/analysis')).json()).source, 'demo');
  await post('/api/disconnect', {}, cookie);
  assert.equal((await (await fetch(base + '/api/status', { headers: { cookie } })).json()).linked, false);
});
test('rejects bad coach input', async () => {
  for (const messages of [null, [], [{ role: 'system', content: 'x' }], [{ role: 'user', content: 'x'.repeat(1501) }]])
    assert.equal((await post('/api/coach', { consent: true, messages })).status, 400);
});
