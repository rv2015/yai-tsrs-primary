import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { aiSummary, analyze } from '../shared/analysis.js';
import { demoData } from '../shared/demo.js';
import { askCoach, coachReady } from './coach.js';
import { createLinkToken, exchange, fetchBankData, plaidReady, removeItem } from './plaid.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));

// Prototype storage: bank tokens live in memory only and vanish on restart.
// Before real users: add sign-in and an encrypted database.
const sessions = new Map();
const TTL = 2 * 3600 * 1000;
setInterval(() => {
  for (const [id, s] of sessions) if (Date.now() - s.seen > TTL) { sessions.delete(id); if (s.token) removeItem(s.token).catch(() => {}); }
}, 60000).unref();

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '20kb' }), (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    // JSON-only writes plus a SameSite cookie keep other sites from acting as the user.
    if (req.method === 'POST' && !req.is('application/json')) return res.status(415).json({ error: 'Send JSON' });
    const sid = /(?:^|;\s*)sid=([a-f0-9]{48})/.exec(req.headers.cookie || '')?.[1];
    let s = sid && sessions.get(sid);
    if (!s) {
      const id = randomBytes(24).toString('hex');
      s = { user: randomBytes(12).toString('hex'), hits: [] };
      sessions.set(id, s);
      res.cookie('sid', id, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: TTL });
    }
    s.seen = Date.now();
    req.s = s;
    next();
  });

  const wrap = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (e) {
      console.error(req.path, e.code || '', e.message);
      res.status(502).json({ error: 'That service did not respond properly. Please try again.', code: e.code });
    }
  };

  app.get('/api/status', (req, res) => res.json({ plaid: plaidReady(), ai: coachReady(), linked: Boolean(req.s.token) }));

  app.post('/api/plaid/link-token', wrap(async (req, res) => {
    if (!plaidReady()) return res.status(503).json({ error: 'Plaid keys are not set up on this server yet.' });
    res.json({ link_token: await createLinkToken(req.s.user) });
  }));
  app.post('/api/plaid/exchange', wrap(async (req, res) => {
    const token = req.body?.public_token;
    if (typeof token !== 'string' || token.length > 200) return res.status(400).json({ error: 'Missing public_token' });
    const old = req.s.token;
    req.s.token = await exchange(token);
    req.s.analysis = null;
    if (old) removeItem(old).catch(() => {});
    res.json({ ok: true });
  }));
  app.post('/api/disconnect', wrap(async (req, res) => {
    const token = req.s.token;
    if (token) await removeItem(token);
    req.s.token = req.s.analysis = null;
    res.json({ ok: true });
  }));

  // Raw transactions stay here. The browser only gets the analysis.
  const analysisFor = async (s) => {
    if (!s.token) return analyze(demoData());
    if (!s.analysis) s.analysis = analyze(await fetchBankData(s.token));
    return s.analysis;
  };
  app.get('/api/analysis', wrap(async (req, res) => res.json(await analysisFor(req.s))));

  app.post('/api/coach', wrap(async (req, res) => {
    if (!coachReady()) return res.status(503).json({ error: 'The AI coach is not set up on this server yet.' });
    if (req.body?.consent !== true) return res.status(403).json({ error: 'Please agree to share totals with the AI first.' });
    const msgs = req.body.messages;
    const ok = Array.isArray(msgs) && msgs.length && msgs.length <= 12 && msgs.at(-1).role === 'user' &&
      msgs.every((m) => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string' && m.content.length <= 1500);
    if (!ok) return res.status(400).json({ error: 'That message is too long or not valid.' });
    req.s.hits = req.s.hits.filter((t) => Date.now() - t < 60000);
    if (req.s.hits.length >= 10) return res.status(429).json({ error: 'Take a short break and ask again in a minute.' });
    req.s.hits.push(Date.now());
    const clean = msgs.map(({ role, content }) => ({ role, content }));
    res.json({ answer: await askCoach(aiSummary(await analysisFor(req.s)), clean) });
  }));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = createApp();
  if (process.argv.includes('--dev')) {
    const { createServer } = await import('vite');
    const vite = await createServer({ root, server: { middlewareMode: true } });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(root, 'dist')));
    app.use((req, res) => res.sendFile(path.join(root, 'dist/index.html')));
  }
  const port = Number(process.env.PORT) || 5180;
  app.listen(port, '127.0.0.1', () => console.log(`Moneyscape: http://127.0.0.1:${port}  (Plaid ${plaidReady() ? 'on' : 'off, sample data'}, AI ${coachReady() ? 'on' : 'off'})`));
}
