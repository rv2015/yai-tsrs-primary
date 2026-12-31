import { analyze } from '../shared/analysis.js';
import { demoData } from '../shared/demo.js';

export const PREVIEW = import.meta.env.MODE === 'preview';

async function call(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Something went wrong. Please try again.');
  return json;
}
export const getStatus = () => (PREVIEW ? Promise.resolve({ plaid: false, ai: false, linked: false }) : call('/api/status'));
export const getAnalysis = () => (PREVIEW ? Promise.resolve(analyze(demoData())) : call('/api/analysis'));
export const disconnect = () => call('/api/disconnect', {});
export const askCoach = (messages) => call('/api/coach', { consent: true, messages }).then((r) => r.answer);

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
  const debt = a.cardDebt > 0;
  if (/debt|card|interest|loan/.test(t)) return debt ? `You owe about $${a.cardDebt} on cards. Paying it down gives you a certain saving equal to the interest rate, so it usually comes before investing. Try adding a fixed extra amount on payday.` : 'You have no card debt in this data. Paying cards in full each month keeps it that way.';
  if (/emergency|safety|fund\b(?!s)/.test(t) && !/index/.test(t)) return `Your cash covers about ${a.runway} months of needs. A common target is three to six months, which would be $${a.needs * 3} to $${a.needs * 6} for you. Start with one month.`;
  if (/start|invest|index|stock|share/.test(t)) return `First steps in order: ${debt ? 'clear expensive card debt, ' : ''}build an emergency fund, then invest money you will not need for at least five years. A broad, low-cost index fund spreads risk over many companies. Any investment can lose value.`;
  if (/spend|save|cut|budget|less/.test(t)) { const c = a.categories.filter((x) => x.group === 'wants').sort((x, y) => y.monthly - x.monthly)[0]; return c ? `Your largest flexible category is ${c.label.toLowerCase()}, about $${c.monthly} a month. Trimming a quarter would free up roughly $${Math.round(c.monthly / 4)}. Pick the part you would miss least.` : 'I do not see much flexible spending in this data.'; }
  return `Each month about $${a.income} comes in and $${a.spending} goes out. Ask me about debt, emergency funds, cutting spending or how to start investing.`;
}
