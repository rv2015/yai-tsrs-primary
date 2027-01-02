import { DurableObject } from 'cloudflare:workers';
import { analyze } from '../shared/analysis.js';
import { demoData } from '../shared/demo.js';
import { mergeProgress } from '../shared/progress.js';
import { regionOf } from '../shared/region.js';
import { pack, unpack } from '../shared/statement.js';
import { askCoach } from './coach.js';
import { coachReady, plaidReady } from './config.js';
import { bankOf, createLinkToken, exchange, fetchBankData, removeItem } from './plaid.js';
import { open, seal } from './vault.js';

const HOUR = 3600e3;
const FRESH = 12 * HOUR;
const MAX_BANKS = 8;
const SHAPE = 3; // raise this when saved results gain new parts
const UNUSED = 90 * 24 * HOUR;

// One object per person: their bank connection, results and game progress. Nobody else's data is in here.
export class Person extends DurableObject {
  get kv() { return this.ctx.storage.kv; }
  get me() { return this.ctx.id.toString(); }
  async read(key) { const box = this.kv.get(key); return box ? open(this.env.AUTH_SECRET, this.me, box) : null; }
  async write(key, value) { this.kv.put(key, await seal(this.env.AUTH_SECRET, this.me, value)); }

  get linked() { return Boolean(this.kv.get('banks') || this.kv.get('token')); }
  // Connections made before several banks were possible are kept under `token`.
  async banks() { return this.kv.get('banks') ? this.read('banks') : this.kv.get('token') ? [{ token: await this.read('token'), old: true, at: 0 }] : []; }
  async keepBanks(list) {
    if (list.length) { await this.write('banks', list); this.kv.put('bankCount', list.length); } else { this.kv.delete('banks'); this.kv.delete('bankCount'); }
    this.kv.delete('token'); this.kv.delete('analysis'); this.kv.put('bankChange', crypto.randomUUID());
  }

  summary() { return { linked: this.linked, banks: this.kv.get('bankCount') || (this.linked ? 1 : 0), statement: this.kv.get('statementRegion') || null, region: this.kv.get('region') || null, progress: mergeProgress(this.kv.get('progress')) }; }

  // Each country has its own source: a connected bank, a saved statement, or the sample shopper.
  async analysis(region, quick = false) {
    const saved = this.kv.get('statementRegion'); const place = regionOf(region || this.kv.get('region') || (!this.linked && saved) || 'us');
    if (place.provider === 'upload') {
      const mine = saved === place.id && unpack(await this.read('statement').catch(() => null));
      if (!mine) return analyze(demoData(Date.now(), place.id));
      await this.ctx.storage.setAlarm(Date.now() + UNUSED);
      return mine;
    }
    return this.bankAnalysis(quick);
  }

  // `quick` takes any saved result, so a chat never waits for the bank.
  async bankAnalysis(quick) {
    if (!this.linked) return analyze(demoData());
    await this.ctx.storage.setAlarm(Date.now() + UNUSED);
    const saved = await this.read('analysis').catch(() => null);
    // Unfinished results are only kept for a moment, so the rest shows up as soon as Plaid has it.
    if (saved?.shape === SHAPE && (quick || Date.now() - saved.at < (saved.a.waiting ? 2000 : FRESH))) return saved.a;
    try {
      const change = this.kv.get('bankChange'); const banks = await this.banks(); const { waiting, ...data } = await fetchBankData(this.env, banks);
      const a = { ...analyze(data), ...(waiting && banks.some((b) => Date.now() - b.at < HOUR) && { waiting: true }) };
      // A bank may have been added or disconnected while Plaid was answering.
      if ((a.count || a.own.holdings.length || a.waiting) && this.linked && this.kv.get('bankChange') === change) await this.write('analysis', { shape: SHAPE, at: Date.now(), a });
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
          if (this.kv.get('bankCount') >= MAX_BANKS) return [400, { error: 'That is the most banks one account can have. Disconnect them and start again.' }];
          if (typeof body.public_token !== 'string' || body.public_token.length > 200) return [400, { error: 'Missing public_token' }];
          const token = await exchange(this.env, body.public_token); const id = (t) => bankOf(this.env, t).catch(() => null);
          const bank = await id(token); const had = await Promise.all((await this.banks().catch(() => [])).map(async (b) => ({ ...b, bank: b.bank || await id(b.token) })));
          // The same bank again, or one we can no longer identify, is replaced. A different one is added.
          const keep = had.filter((b) => bank && b.bank && b.bank !== bank); const gone = had.filter((b) => !keep.includes(b));
          await this.keepBanks([...keep, { token, bank, at: Date.now() }]);
          await this.ctx.storage.setAlarm(Date.now() + UNUSED);
          for (const b of gone) await removeItem(this.env, b.token).catch((e) => console.error(JSON.stringify({ removeOldBank: e.code || e.message })));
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

  async coach({ consent, messages, region, at }) {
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
    return [200, await askCoach(this.env, await this.analysis(region, true), mergeProgress(this.kv.get('progress')), messages.map(({ role, content }) => ({ role, content })), at)];
  }

  async forgetBank() {
    // One at a time, so a failure half way leaves only the banks that are still connected.
    for (let list = await this.banks(); list.length;) { await removeItem(this.env, list[0].token); list = list.slice(1); await this.keepBanks(list); }
    this.kv.delete('analysis');
    if (!this.kv.get('statement')) await this.ctx.storage.deleteAlarm();
  }

  async forgetStatement() {
    this.kv.delete('statement'); this.kv.delete('statementRegion');
    if (!this.linked) await this.ctx.storage.deleteAlarm();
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
      await this.keepBanks([]);
    }
  }
}
