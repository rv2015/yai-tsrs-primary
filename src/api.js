import { aiSummary, analyze } from '../shared/analysis.js';
import { profitShare, TYPES } from '../shared/business.js';
import { SYSTEM } from '../shared/coach-prompt.js';
import { demoData } from '../shared/demo.js';
import { local, regionOf, REGIONS } from '../shared/region.js';
import { pack, readStatement } from '../shared/statement.js';

export const PREVIEW = import.meta.env.MODE === 'preview';

async function call(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error || (res.status === 429 && 'Too many tries. Please wait a few minutes.') || json.message || 'Something went wrong. Please try again.'), { code: json.code });
  return json;
}
// In the claude.ai preview there is no server, so the coach asks Claude through the page itself.
const getSample = () => Promise.race([Promise.resolve(window.claude?.use?.('sample')).catch(() => null), new Promise((r) => setTimeout(r, 65000, null))]);
let sample = null;
export const getStatus = async () => {
  if (!PREVIEW) return call('/api/status');
  return { accounts: false, plaid: false, ai: false, linked: false, statement: null, region: null, user: null, progress: null };
};
export const previewAI = async () => Boolean(PREVIEW && (sample = sample || await getSample()));
export const getAnalysis = (region) => (PREVIEW ? Promise.resolve(analyze(demoData(Date.now(), region))) : call(`/api/analysis?region=${region}`));

// The country saved in the account, then the one chosen on this device, then where their saved data is from, then where they are, then the device's time zone.
const GUESS = { 'Asia/Kolkata': 'in', 'Asia/Calcutta': 'in', 'Asia/Singapore': 'sg' };
export function savedRegion(status) {
  if (status.region) return status.region;
  let id = null; try { id = localStorage.getItem('moneyscape-region'); } catch { /* private mode */ }
  if (Object.hasOwn(REGIONS, id)) return id;
  return status.linked ? 'us' : status.statement || status.country || GUESS[Intl.DateTimeFormat().resolvedOptions().timeZone] || 'us';
}
export async function keepRegion(id, signedIn) {
  try { localStorage.setItem('moneyscape-region', id); } catch { /* private mode */ }
  if (signedIn) await call('/api/region', { region: id });
}

// Reads the file here in the browser. Only when signed in, the totals and known company names are saved to the account.
export async function openStatement(file, region, signedIn) {
  if (file.size > 5e6) throw new Error('That file is too big. Please choose a CSV file with about three months of transactions.');
  const a = readStatement(await file.text(), region);
  return signedIn ? call('/api/statement', pack(a)) : a;
}
export const deleteStatement = () => call('/api/statement/delete', {});
const auth = (path, body = {}) => call(`/api/auth/${path}`, body);
export const signUp = (name, email, password) => auth('sign-up/email', { name, email, password, callbackURL: '/' });
export const signIn = (email, password) => auth('sign-in/email', { email, password, callbackURL: '/' });
export const signOut = () => auth('sign-out');
export const forgotPassword = (email) => auth('request-password-reset', { email, redirectTo: '/?reset=1' });
export const resetPassword = (token, newPassword) => auth('reset-password', { token, newPassword });
export const changePassword = (currentPassword, newPassword) => auth('change-password', { currentPassword, newPassword, revokeOtherSessions: true });
export const deleteAccount = (password) => auth('delete-user', { password });
export const saveProgress = (p) => call('/api/progress', p);
export const disconnect = () => call('/api/disconnect', {});
export async function askCoach(a, messages, progress) {
  if (!PREVIEW) return (await call('/api/coach', { consent: true, messages, region: a.region })).answer;
  const talk = messages.map((m) => `${m.role === 'user' ? 'Learner' : 'Coach'}: ${m.content}`).join('\n\n');
  try {
    const { text } = await sample(`${SYSTEM}\n\nLearner's rounded monthly data (${regionOf(a.region).money}): ${JSON.stringify(aiSummary(a, progress))}\n\nConversation so far:\n${talk}\n\nWrite only the coach's next reply.`, { cache: false });
    return text.replace(/\s*—\s*/g, ', ');
  } catch (e) { throw new Error(e?.code === 'rate_limited' ? 'The coach needs a short break. Try again in a minute.' : 'The coach could not answer. Please try again.'); }
}

const LINK = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js';
const loadLink = () => new Promise((ok, no) => {
  if (window.Plaid) return ok();
  const s = document.createElement('script');
  s.src = LINK; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('Plaid could not load. Check your connection and any ad blocker.')); };
  document.head.append(s);
});

// Resolves true when a bank was linked, false when the person closed Plaid.
export async function connectBank() {
  const [{ link_token: token }] = await Promise.all([call('/api/plaid/link-token', {}), loadLink()]);
  return new Promise((ok, no) => {
    const h = window.Plaid.create({
      token,
      onSuccess: (publicToken) => call('/api/plaid/exchange', { public_token: publicToken }).then(() => ok(true), no).finally(() => h.destroy()),
      onExit: (err) => { h.destroy(); err ? no(new Error(err.display_message || 'Plaid could not finish connecting.')) : ok(false); },
    });
    h.open();
  });
}

// Used when no AI model is configured. Shown to the learner as built-in tips, not as AI.
export function builtInTip(q, a) {
  const t = q.toLowerCase();
  const c = a.companies.find((x) => t.includes(x.name.toLowerCase())) || (/make money|business|profit/.test(t) && a.companies[0]);
  if (c) { const b = TYPES[c.type]; return local(`${c.name}: ${b.how} ${c.note} In a typical ${b.noun}, the biggest cost is ${b.split[0][0].toLowerCase()}, around $${b.split[0][1]} of every $100, and about $${profitShare(c.type)} is left as profit. What do you think would happen to that profit if its biggest cost went up?`); }
  if (/good news|fall|drop|price|move/.test(t)) return 'A share price already includes what buyers expect. If they hoped for great results and get only good ones, the price can fall. Try the share price lab in Lessons to see it happen.';
  if (/index|fund|start|invest/.test(t)) return `An index fund owns a little of hundreds of companies, so one failure hurts less. It can still lose value. ${a.cardDebt ? 'Expensive card debt and an emergency fund usually come first.' : 'Keep an emergency fund first.'}`;
  return 'Ask how a company you buy from makes money, why share prices move, or what an index fund is.';
}
