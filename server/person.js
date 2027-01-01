import { DurableObject } from 'cloudflare:workers';
import { aiSummary, analyze } from '../shared/analysis.js';
import { demoData } from '../shared/demo.js';
import { mergeProgress } from '../shared/progress.js';
import { regionOf } from '../shared/region.js';
import { pack, unpack } from '../shared/statement.js';
import { askCoach } from './coach.js';
import { coachReady, plaidReady } from './config.js';
import { createLinkToken, exchange, fetchBankData, removeItem } from './plaid.js';
import { open, seal } from './vault.js';

const HOUR = 3600e3;
const FRESH = 12 * HOUR;
const UNUSED = 90 * 24 * HOUR;

// One object per person: their bank connection, results and game progress. Nobody else's data is in here.
export class Person extends DurableObject {
  get kv() { return this.ctx.storage.kv; }
  get me() { return this.ctx.id.toString(); }
  async read(key) { const box = this.kv.get(key); return box ? open(this.env.AUTH_SECRET, this.me, box) : null; }
  async write(key, value) { this.kv.put(key, await seal(this.env.AUTH_SECRET, this.me, value)); }

  summary() { return { linked: Boolean(this.kv.get('token')), statement: this.kv.get('statementRegion') || null, region: this.kv.get('region') || null, progress: mergeProgress(this.kv.get('progress')) }; }

  // Each country has its own source: a connected bank, a saved statement, or the sample shopper.
  async analysis(region) {
    const saved = this.kv.get('statementRegion'); const place = regionOf(region || this.kv.get('region') || (!this.kv.get('token') && saved) || 'us');
    if (place.provider === 'upload') {
      const mine = saved === place.id && unpack(await this.read('statement').catch(() => null));
      if (!mine) return analyze(demoData(Date.now(), place.id));
      await this.ctx.storage.setAlarm(Date.now() + UNUSED);
      return mine;
    }
    return this.bankAnalysis();
  }

  async bankAnalysis() {
    if (!this.kv.get('token')) return analyze(demoData());
    await this.ctx.storage.setAlarm(Date.now() + UNUSED);
    const saved = await this.read('analysis').catch(() => null);
    if (saved && Date.now() - saved.at < FRESH) return saved.a;
    try {
      const token = await this.read('token');
      const a = analyze(await fetchBankData(this.env, token));
      // The bank may have been disconnected while Plaid was answering.
      if (a.count && this.kv.get('token')) await this.write('analysis', { at: Date.now(), a });
      return a;
    } catch (e) {
      console.error(JSON.stringify({ plaid: e.code || e.message }));
      const notice = e.code === 'ITEM_LOGIN_REQUIRED' ? 'Your bank needs you to connect again.' : 'We could not reach your bank just now.';
      return saved ? { ...saved.a, notice: `${notice} These are your last saved results.` } : { ...analyze(demoData()), notice: `${notice} This is sample data for now.` };
    }
  }

  async act(path, body) {
    try {
      switch (path) {
        case '/api/progress': {
          const progress = mergeProgress(this.kv.get('progress'), body);
          this.kv.put('progress', progress);
          return [200, progress];
        }
        case '/api/plaid/link-token':
          if (!plaidReady(this.env)) return [503, { error: 'Plaid keys are not set up on this server yet.' }];
          return [200, { link_token: await createLinkToken(this.env, this.me) }];
        case '/api/plaid/exchange': {
          if (!plaidReady(this.env)) return [503, { error: 'Plaid keys are not set up on this server yet.' }];
          if (typeof body.public_token !== 'string' || body.public_token.length > 200) return [400, { error: 'Missing public_token' }];
          const token = await exchange(this.env, body.public_token);
          const old = await this.read('token').catch(() => null);
          await this.write('token', token);
          this.kv.delete('analysis');
          await this.ctx.storage.setAlarm(Date.now() + UNUSED);
          if (old) await removeItem(this.env, old).catch((e) => console.error(JSON.stringify({ removeOldBank: e.code || e.message })));
          return [200, { ok: true }];
        }
        case '/api/region':
          if (regionOf(body.region).id !== body.region) return [400, { error: 'Please choose a country from the list.' }];
          this.kv.put('region', body.region);
          return [200, { region: body.region }];
        case '/api/statement': {
          const a = unpack(body);
          if (!a) return [400, { error: 'We could not read those results. Please choose the file again.' }];
          await this.write('statement', pack(a));
          this.kv.put('statementRegion', a.region);
          await this.ctx.storage.setAlarm(Date.now() + UNUSED);
          return [200, a];
        }
        case '/api/statement/delete': await this.forgetStatement(); return [200, { ok: true }];
        case '/api/disconnect': await this.forgetBank(); return [200, { ok: true }];
        case '/api/coach': return await this.coach(body);
        default: return [404, { error: 'Not found' }];
      }
    } catch (e) {
      console.error(JSON.stringify({ path, error: e.code || e.message }));
      return [502, { error: 'That service did not respond properly. Please try again.' }];
    }
  }

  async coach({ consent, messages, region }) {
    if (!coachReady(this.env)) return [503, { error: 'The AI coach is not set up on this server yet.' }];
    if (consent !== true) return [403, { error: 'Please agree to share totals with the AI first.' }];
    const ok = Array.isArray(messages) && messages.length && messages.length <= 12 && messages.at(-1)?.role === 'user' &&
      messages.every((m) => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string' && m.content.length <= 1500);
    if (!ok) return [400, { error: 'That message is too long or not valid.' }];
    const now = Date.now();
    const asked = (this.kv.get('asked') || []).filter((t) => now - t < 24 * HOUR);
    if (asked.length >= 60) return [429, { error: 'That is all the coach can answer today. Come back tomorrow.' }];
    if (asked.filter((t) => now - t < 60000).length >= 10) return [429, { error: 'Take a short break and ask again in a minute.' }];
    this.kv.put('asked', [...asked, now]);
    return [200, { answer: await askCoach(this.env, aiSummary(await this.analysis(region), this.kv.get('progress')), messages.map(({ role, content }) => ({ role, content }))) }];
  }

  async forgetBank() {
    if (this.kv.get('token')) await removeItem(this.env, await this.read('token'));
    this.kv.delete('token'); this.kv.delete('analysis');
    if (!this.kv.get('statement')) await this.ctx.storage.deleteAlarm();
  }

  async forgetStatement() {
    this.kv.delete('statement'); this.kv.delete('statementRegion');
    if (!this.kv.get('token')) await this.ctx.storage.deleteAlarm();
  }

  // Runs before an account is deleted. False means Plaid could not end the bank link, so nothing was removed.
  async wipe() {
    try { await this.forgetBank(); } catch (e) { console.error(JSON.stringify({ wipe: e.code || e.message })); return false; }
    await this.ctx.storage.deleteAll();
    return true;
  }

  // A bank or statement nobody has looked at for 90 days is removed.
  async alarm(info) {
    await this.forgetStatement();
    try { await this.forgetBank(); } catch (e) {
      if ((info?.retryCount || 0) < 5) throw e;
      this.kv.delete('token'); this.kv.delete('analysis');
    }
  }
}
