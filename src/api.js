import { runAgent } from '../shared/agent.js';
import { aiSummary, analyze } from '../shared/analysis.js';
import { brief } from '../shared/coach-prompt.js';
import { demoData } from '../shared/demo.js';
import { REGIONS } from '../shared/region.js';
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
export async function askCoach(a, messages, progress, at) {
  if (!PREVIEW) return call('/api/coach', { consent: true, messages, region: a.region, at });
  const ask = async (talk) => (await sample(`${brief(aiSummary(a, progress), at)}\n\nConversation so far:\n${talk.map((m) => `${m.role === 'user' ? 'Learner or app' : 'You'}: ${m.content}`).join('\n\n')}\n\nWrite only your next JSON object.`, { cache: false })).text;
  try { return await runAgent(ask, a, progress, messages); } catch (e) { throw new Error(e?.code === 'rate_limited' ? 'Penny needs a short break. Try again in a minute.' : 'Penny could not answer. Please try again.'); }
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
