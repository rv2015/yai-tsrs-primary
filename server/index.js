import { Accounts } from './accounts.js';
import { Person } from './person.js';
import { analyze } from '../shared/analysis.js';
import { demoData } from '../shared/demo.js';
import { regionFor, REGIONS } from '../shared/region.js';
import { accountsReady, coachReady, mailReady, plaidReady } from './config.js';

export { Accounts, Person };

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const MAX = 20000;

async function api(request, env) {
  const url = new URL(request.url);
  const write = request.method !== 'GET';
  if (write) {
    // JSON from our own pages only, so other sites cannot act as the signed-in person.
    if (request.method !== 'POST') return json({ error: 'Not allowed' }, 405);
    if (!/^application\/json\b/i.test(request.headers.get('content-type') || '')) return json({ error: 'Send JSON' }, 415);
    if (request.headers.get('origin') !== url.origin) return json({ error: 'Not allowed from another site' }, 403);
    if (!(Number(request.headers.get('content-length')) <= MAX)) return json({ error: 'That is too long.' }, 413);
  }
  const ready = accountsReady(env, url);
  const accounts = ready && env.ACCOUNTS.getByName('main');
  if (url.pathname.startsWith('/api/auth/')) return ready ? accounts.fetch(request) : json({ error: 'Accounts are not set up on this server yet.' }, 503);

  const user = ready && request.headers.has('cookie') ? await accounts.whoami(request.headers.get('cookie'), url.origin) : null;
  const person = user && env.PERSON.getByName(user.id);

  if (url.pathname === '/api/status' && !write) {
    const mine = person ? await person.summary() : { linked: false, statement: null, region: null, progress: null };
    // Cloudflare works out the visitor's country. It picks the first street shown and is not stored.
    const country = regionFor(request.cf?.country);
    return json({ country, accounts: ready, email: mailReady(env), plaid: plaidReady(env), ai: Boolean(user && coachReady(env)), aiAvailable: coachReady(env), user: user && { name: user.name, email: user.email }, ...mine });
  }
  const region = Object.hasOwn(REGIONS, url.searchParams.get('region')) ? url.searchParams.get('region') : undefined;
  if (url.pathname === '/api/analysis' && !write) return json(person ? await person.analysis(region) : analyze(demoData(Date.now(), region || 'us')));
  if (!write) return json({ error: 'Not found' }, 404);

  if (!user) return json({ error: 'Please sign in first.' }, 401);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: 'Send JSON' }, 400);
  if (url.pathname === '/api/plaid/link-token' && env.PLAID_ENV === 'production' && !user.emailVerified) return json({ error: 'Please confirm your email address before connecting a real bank.' }, 403);
  const [status, out] = await person.act(url.pathname, body);
  return json(out, status);
}

export default {
  async fetch(request, env) {
    try { return await api(request, env); } catch (e) {
      console.error(JSON.stringify({ path: new URL(request.url).pathname, error: e?.message }));
      return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  },
};
