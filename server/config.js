const local = (url) => ['localhost', '127.0.0.1'].includes(url.hostname);
// The example secret from .env.example only works on a developer's own computer.
export const accountsReady = (env, url) => (env.AUTH_SECRET || '').length >= 32 && (local(url) || !env.AUTH_SECRET.startsWith('local-only'));
export const mailReady = (env) => Boolean(env.EMAIL && env.EMAIL_FROM);
export const plaidReady = (env) => Boolean(env.PLAID_CLIENT_ID && env.PLAID_SECRET);
export const coachReady = (env) => Boolean(env.AI_API_KEY);
