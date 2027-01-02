import '@fontsource-variable/mulish';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { pickTypes, profitShare, TYPES } from '../shared/business.js';
import { shopFor, SHOPS } from '../shared/shop.js';
import { createRoot } from 'react-dom/client';
import { connectBank, deleteStatement, disconnect, getAnalysis, getStatus, keepRegion, openStatement, PREVIEW, previewAI, savedRegion, saveProgress, signOut } from './api.js';
import Account from './Account.jsx';
import { AgentPage, AgentPanel, Desk, useAgent } from './Agent.jsx';
import { Balloon, Head, Icon, Mark, Paper, Penny, Says, Skyline, Spot, Street } from './Friendly.jsx';
import { GOALS } from '../shared/goals.js';
import Technical, { Bars } from './Technical.jsx';
import GrowthChart from './GrowthChart.jsx';
import { Detective, ExchangeLab, PriceLab, Receipt, SliceLab, SpreadLab } from './Labs.jsx';
import { buildLessons, buildReview } from './lessons.js';
import { cast, kept as keeps, nick } from '../shared/personal.js';
import { local, money as usd, play, region, setRegion } from '../shared/region.js';
import './styles.css';

const pick = (n) => lazy(() => import('./Games.jsx').then((m) => ({ default: m[n] })));
const GAMES = { shop: pick('Business'), city: pick('City'), drive: pick('Drive') };
const EMPTY = { lessons: {}, shop: 0, city: 0, drive: 0 };
const load = () => { try { return JSON.parse(localStorage.getItem('moneyscape-2')) || {}; } catch { return {}; } };

function App() {
  const [status, setStatus] = useState(null); const [a, setA] = useState(null); const [error, setError] = useState(''); const [busy, setBusy] = useState('');
  const [tab, setTab] = useState(/[?&](reset|error)=/.test(location.search) && !PREVIEW ? 'account' : 'overview'); const [game, setOpen] = useState(null); const [focus, setFocus] = useState(null); const setGame = (g, f = null) => { setFocus(f); setOpen(g); }; const [lesson, setLesson] = useState(null); const [side, setSide] = useState(false);
  const [progress, setProgress] = useState(() => ({ ...EMPTY, ...load() }));
  const save = (p) => setProgress((old) => ({ ...old, ...p(old) }));
  const me = progress.me || {}; const tune = (x) => save((p) => ({ me: { ...p.me, ...x } }));
  const who = status?.user?.email; const name = status?.user?.name?.trim().split(/\s+/)[0] || '';
  useEffect(() => {
    try { localStorage.setItem('moneyscape-2', JSON.stringify(progress)); } catch { /* private mode */ }
    if (!who) return undefined;
    let live = true; // signed in: keep the best of this device and the account
    saveProgress(progress).then((all) => live && setProgress((now) => (JSON.stringify(all) === JSON.stringify(now) ? now : all))).catch(() => {});
    return () => { live = false; };
  }, [progress, who]);
  const agent = useAgent({ a, status, progress, me, tune, at: tab === 'learn' ? lesson : null, who });
  const show = (d) => { setRegion(d.region); setA(d); }; // the page always shows one country's money
  const refresh = async () => { const s = await getStatus(); const d = await getAnalysis(savedRegion(s)); setStatus((old) => ({ ...s, ai: s.ai || Boolean(old?.ai) })); show(d); };
  const country = (id) => act('Moving your street', async () => { const d = await getAnalysis(id); await keepRegion(id, status.user); show(d); });
  const upload = (file) => act('Reading your statement', async () => { const d = await openStatement(file, region().id, Boolean(status.user)); await keepRegion(d.region, status.user); show(d); setStatus((s) => ({ ...s, statement: s.user ? d.region : null })); scrollTo(0, 0); });
  const forget = () => act('Deleting your statement results', async () => { if (status.statement) await deleteStatement(); const d = await getAnalysis(region().id); show(d); setStatus((s) => ({ ...s, statement: null })); });
  useEffect(() => { refresh().catch((e) => setError(e.message)); previewAI().then((ok) => ok && setStatus((s) => ({ ...s, ai: true }))); }, []);
  const act = async (label, fn) => { setBusy(label); setError(''); try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(''); } };
  const [why, setWhy] = useState('');
  const toAccount = (reason = '') => { setWhy(reason); go('account'); };
  const connect = () => (!status.user ? toAccount('Create a free account first, so your bank connection belongs only to you.') : act('Reading your bank data', async () => { if (await connectBank()) await refresh(); }));
  // Plaid can take a minute or two to collect a new bank's history. Keep looking until it is all there.
  const looks = useRef(0); const [tired, setTired] = useState(false); const away = Boolean(game || lesson);
  useEffect(() => {
    if (!a?.waiting) { looks.current = 0; setTired(false); return undefined; }
    if (away || tired) return undefined; // never change a lesson or game while someone is in it
    if (looks.current >= 24) { setTired(true); return undefined; }
    let live = true; const t = setTimeout(() => { looks.current += 1; getAnalysis(region().id).then((d) => live && show(d), () => live && setA((x) => ({ ...x }))); }, Math.min(10000, 2500 + looks.current * 500));
    return () => { live = false; clearTimeout(t); };
  }, [a, away, tired]);
  const leave = () => act('Disconnecting', async () => { await disconnect(); await refresh(); });
  const go = (t) => { setTab(t); setLesson(null); setGame(null); scrollTo(0, 0); };
  const entered = async (id) => { if (id) await keepRegion(id, true).catch(() => {}); await refresh(); setWhy(''); go('overview'); };
  const left = async () => { await refresh(); setProgress(EMPTY); go('overview'); };
  const toCoach = (q) => { setGame(null); setSide(true); agent.send(q); };
  const mark = (id, ok) => { const had = me.missed || []; if (ok ? had.includes(id) : !had.includes(id)) tune({ missed: ok ? had.filter((x) => x !== id) : [...had, id] }); };
  // Where Penny's buttons and plan steps lead.
  const run = (id) => { const [kind, x] = id.split(':'); setSide(false); if (kind === 'game') setGame(x); else if (kind === 'setup') { go('overview'); setTimeout(() => document.querySelector('.tune')?.scrollIntoView({ block: 'center' }), 60); } else { go('learn'); setLesson(kind === 'review' ? 'review' : x); } };
  const talk = { agent, a, status, progress, me, name, mark, run, signIn: status?.aiAvailable && !status.user ? () => { setSide(false); toAccount('Sign in to use Penny’s AI.'); } : null };

  if (!a) return <main className="wait" role="status">{error ? <><p>{error}</p><button className="btn" onClick={() => { setError(''); refresh().catch((e) => setError(e.message)); }}>Try again</button></> : <><Penny size={110} />Opening the shops on your street</>}</main>;
  if (game) { const G = GAMES[game]; return <Suspense fallback={<main className="wait"><Penny size={110} />Getting your game ready</main>}><G {...{ a, me, name }} best={progress[game]} focus={focus} onExit={() => setGame(null)} onAsk={toCoach} onDone={(v) => save((p) => ({ [game]: Math.max(p[game] || 0, Math.round(v)) }))} /></Suspense>; }

  const tabs = [['overview', 'Home'], ['learn', 'Lessons'], ['play', 'Games'], ['technical', 'Technical'], ['coach', 'Ask Penny']];
  return <>
    <header className="top"><button className="logo" onClick={() => go('overview')}><Mark />Moneyscape</button>
      <nav aria-label="Main">{tabs.map(([id, n]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Icon name={id} />{n}</button>)}</nav>{status.accounts && <button className="me" aria-current={tab === 'account' ? 'page' : undefined} onClick={() => toAccount()}>{status.user ? 'Account' : 'Sign in'}</button>}{PREVIEW && <claude-share className="share" />}</header>
    <main>
      {error && <p className="alert" role="alert">{error}</p>}
      {a.notice && <p className="notice" role="status">{a.notice} {status.linked && <button className="link" disabled={!!busy} onClick={connect}>Reconnect my bank</button>}</p>}
      {a.waiting && !busy && <p className="notice" role="status">{a.count ? `Your bank has sent ${a.count} transactions so far, and more are on the way. ` : 'Your bank is connected and is still sending your transactions. '}{tired ? <button className="link" onClick={() => { looks.current = 0; setTired(false); }}>Check again</button> : 'This page fills in by itself.'}</p>}
      {busy && <p className="notice" role="status">{busy}</p>}
      {tab === 'overview' && <Overview key={a.region + a.source} {...{ a, status, connect, leave, upload, forget, busy, go, setGame, toCoach, progress, me, tune, name, talk }} open={(id) => { go('learn'); setLesson(id); }} />}
      {tab === 'play' && <Play {...{ a, setGame, progress, me, name }} />}
      {tab === 'learn' && <Learn {...{ a, lesson, setLesson, progress, setGame, me, mark, name }} finish={(id) => save((p) => ({ lessons: { ...p.lessons, [id]: true } }))} />}
      {tab === 'technical' && <Technical {...{ a, progress, name, toCoach, busy, me, tune, run }} connect={region().provider === 'plaid' && status.plaid ? connect : null} goHome={() => go('overview')} />}
      {tab === 'coach' && <AgentPage {...talk} />}
      {tab === 'account' && <Account key={status.user?.email || 'guest'} {...{ status, why, entered, left, leave, forget, busy, country }} signOut={() => act('Signing out', async () => { await signOut(); await left(); })} />}
    </main>
    {tab !== 'coach' && <AgentPanel {...talk} open={side} setOpen={setSide} inLesson={tab === 'learn' && Boolean(lesson)} />}
    <footer><div><Mark /><p>Moneyscape teaches how businesses and markets work. It is not financial advice and does not recommend any company. Investments can lose value.</p></div></footer>
  </>;
}

function Overview({ a, status, connect, leave, upload, forget, busy, go, open, setGame, toCoach, progress, me, tune, name, talk }) {
  const [pick, setPick] = useState(a.companies[0]?.name); const c = a.companies.find((x) => x.name === pick) || a.companies[0]; const t = c && TYPES[c.type];
  const kept = c ? (c.monthly * profitShare(c.type)) / 100 : 0; const inside = useRef(null); const mine = a.source !== 'demo'; const place = region(); const unknown = a.unknown || [];
  const choose = (n) => { setPick(n); const box = inside.current?.getBoundingClientRect(); if (box && box.top > innerHeight * 0.6) inside.current.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  const all = useMemo(() => buildLessons(a, me), [a, me.level, me.star]); const n = all.filter((l) => progress.lessons[l.id]).length; const next = all.find((l) => !progress.lessons[l.id]); // eslint-disable-line
  return <>
    <section className="hero"><div className="hero-top"><div><h1>{name ? `Hi ${name}! ` : ''}{c ? 'Peek inside the shops you use' : 'See how businesses really work'}</h1>
      <p>{c ? <>Tap one to see how it makes money and why its shares go up or down.{!mine && ` These come from a sample shopper in ${place.id === 'us' ? 'the United States' : place.name}.`}</> : a.waiting ? 'Your transactions are on their way. This usually takes a minute or two, and the page fills in by itself.' : a.count ? `We went through all ${a.count} of your transactions. None were with the big public companies we know, so your lessons use the kinds of business you do pay.` : 'We found no transactions yet. The lessons and games still work with everyday examples.'}</p>
      <button className="btn" onClick={() => (next ? open(next.id) : go('play'))}>{next ? (n ? 'Continue learning' : 'Start my first lesson') : 'Play a game'}</button></div><Balloon /></div><Skyline />
      {c && <Street shops={a.companies} pick={c.name} onPick={choose} money={usd} />}</section>
    <Desk {...talk} send={toCoach} />
    {c && <section className="inside" ref={inside}><div><header><div><h2>{c.name}</h2><p className="fine">{t.label}. Stock symbol {c.ticker} when last checked.</p></div></header>
      <p>{local(t.how)} {c.note}</p>
      <p className="you"><b>{usd(kept, kept < 10 ? 2 : 0)}</b><span>is roughly the profit a business like this keeps from {usd(c.monthly)} a month. Customers pay for things. Owners share the profit, and the risk.</span></p>
      <div className="row"><button className="btn" onClick={() => setGame('city', c.type)}>Trade this industry in a game</button><button className="btn ghost" onClick={() => toCoach(`I spend about ${usd(c.monthly)} a month at ${c.name}. How does a business like that make money, and what should someone understand about it before owning shares?`)}>Ask Penny about it</button></div>
      <details><summary>What news would move its shares?</summary><ul className="moves">{t.events.map(([h, m]) => <li key={h}><b className={m < 0 ? 'dn' : 'up'}>{m < 0 ? '▼ Down' : '▲ Up'}</b>{local(h)}</li>)}</ul><p className="fine">Example headlines about the industry, not real news.</p></details></div>
      <Receipt key={c.name} type={c.type} amount={Math.max(1, c.monthly)} /></section>}
    {a.companies.length > 1 && <Keepers a={a} />}
    {(a.own?.holdings.length > 0 || a.own?.state === 'ask') && <Owned {...{ a, mine, toCoach, connect, busy }} more={() => go('technical')} />}
    <Tune {...{ a, me, tune }} />
    <section className="trail"><header><h2>{next ? (name ? `${name}, this path is yours` : 'Your path to the stock market') : 'You finished the whole path!'}</h2><p>{n ? `${n} of ${all.length} lessons done` : 'Seven short lessons'}{a.companies.length ? `, written around the companies ${mine ? 'you pay' : 'this sample shopper pays'}` : ', each with something to try'}</p></header>
      <ol>{all.map((l, i) => { const d = progress.lessons[l.id]; return <li key={l.id}><button className={d ? 'done' : l === next ? 'now' : ''} onClick={() => open(l.id)}><i><Spot id={l.id} /><em>{d ? <Icon name="check" size={18} /> : i + 1}</em></i><b>{l.title}</b><small>{d ? 'Done' : l === next ? `${n ? 'Next' : 'Start here'}, ${l.time}` : l.time}</small></button></li>; })}</ol></section>
    <section className="arcade"><h2>Learn it by playing</h2><div className="games mini">{blurbs(a, me, name).map(([id, n, d]) => <button key={id} className={`poster ${id}`} onClick={() => setGame(id)}><span><b>{n}</b>{d}</span></button>)}</div></section>
    {place.provider === 'upload' ? <Statement {...{ a, mine, place, status, upload, forget, busy }} /> : <section className="bank"><Paper /><div>{status.linked ? <><h2>{status.banks > 1 ? `${status.banks} banks are connected` : 'Your bank is connected'}</h2><p>{mine && `We read ${a.count} transactions from the last ${a.months} months${a.own?.holdings.length ? ` and ${a.own.holdings.length} investments` : ''}. `}Is your money in more than one place? Add another bank or investment account. This app can only look. It cannot move money.</p></> : <><h2>Want to see your own street?</h2><p>Connect a bank through Plaid and the shops become yours. We never see your bank password, and we cannot move money.</p></>}</div>
      <div className="row">{status.linked ? <>{status.plaid && <button className="btn" disabled={!!busy} onClick={connect}>Add another account</button>}<button className="btn ghost" disabled={!!busy} onClick={leave}>{status.banks > 1 ? 'Disconnect all' : 'Disconnect and delete'}</button></> : status.plaid && status.accounts ? <button className="btn" disabled={!!busy} onClick={connect}>{status.user ? 'Connect my bank' : 'Create an account to connect'}</button> : <p><b>{PREVIEW ? 'Not available in this preview' : 'Coming soon'}</b></p>}</div></section>}
    <section className="basics"><p><b>Before investing real money:</b> {!unknown.includes('debt') && `${usd(a.cardDebt)} of card debt, `}{!unknown.includes('cash') && `cash for ${a.runway} months of needs, `}{a.left >= 0 ? `${usd(a.left)} left over each month` : `${usd(-a.left)} overspent each month`}.</p><button className="link" onClick={() => open('basics')}>What this means</button></section>
  </>;
}

// What someone already owns, next to what they pay.
function Owned({ a, mine, toCoach, connect, busy, more }) {
  const list = a.own.holdings; const all = list.reduce((n, h) => n + h.value, 0); const both = list.filter((h) => h.company && a.companies.some((c) => c.name === h.company)); const top = list[0];
  if (!list.length) return <section className="owned"><h2>See what you own too</h2><p>Your bank needs your OK before we can read investments. Connect it again and tick your investment accounts.</p><button className="btn" disabled={!!busy} onClick={connect}>Connect again</button></section>;
  return <section className="owned"><h2>{mine ? 'You already own a bit of the market' : 'Our sample shopper already owns a bit of the market'}</h2><p>{usd(all)} in all. {both.length ? `${mine ? 'You are' : 'They are'} a customer of ${both.map((h) => h.name).slice(0, 2).join(' and ')}, and a part owner too.` : `The biggest part, ${Math.round((top.value / all) * 100)}%, is in ${top.name}.`}</p>
    <Bars label="What is owned, by value" rows={list.slice(0, 5).map((h) => ({ name: h.name, value: h.value, text: usd(h.value), tip: `${Math.round((h.value / all) * 100)}% of the total` }))} />
    <div className="row"><button className="btn" onClick={() => toCoach('What do I already own?')}>Ask Penny what this means</button><button className="link" onClick={more}>See every number</button></div></section>;
}

// For countries where a new app cannot connect to banks directly.
function Statement({ a, mine, place, status, upload, forget, busy }) {
  const file = <label className={`btn ${mine ? 'ghost' : ''}`} aria-disabled={!!busy}><input type="file" className="hide" accept=".csv,.txt,.tsv,text/csv,text/plain" disabled={!!busy} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) upload(f); }} />{mine ? 'Use a newer statement' : 'Open my statement'}</label>;
  return <section className="bank"><Paper /><div>{mine ? <><h2>This street is yours</h2><p>It comes from {a.count} transactions in your statement. {status.user ? 'Only the totals and company names are saved in your account, encrypted.' : 'Nothing was saved, so it goes away when you close or reload this page.'}</p></>
    : <><h2>Want to see your own street?</h2><p>On your bank’s website in {place.name}, download up to a year of transactions as a CSV file, then open it here. The file is read on this device and never uploaded. {status.accounts && (status.user ? 'We save only totals and the names of well-known companies.' : 'Sign in first if you want to keep the result.')}</p></>}</div>
    <div className="row">{file}{mine && <button className="btn ghost" disabled={!!busy} onClick={forget}>Delete my results</button>}</div></section>;
}

// One line for each game, from the person's own spending.
function blurbs(a, me, name) {
  const t = pickTypes(a.companies, null, me.star); const shop = shopFor(a, me); const on = t.filter((x) => x.like).map((x) => nick({ name: x.like }));
  return [['shop', 'Run the Business', shop ? `You know ${nick(shop)} as a customer. Open ${name ? 'your own' : 'a'} ${SHOPS[shop.type].name.toLowerCase()} and be the owner` : 'Open a shop, make a profit, sell shares'],
    ['city', 'Stock City', on.length > 1 ? `A 3D skyline of industries like ${on.slice(0, -1).join(', ')} and ${on.at(-1)}` : 'Read the news and trade a 3D skyline'], ['drive', 'Money Drive', a.source === 'demo' ? 'Steer past debt and scams with a sample shopper’s money' : 'Steer past debt and scams, starting from your own cash and debt']];
}

// Ranks the same companies two ways. What someone pays and what a business keeps are rarely in the same order.
function Keepers({ a }) {
  const [by, setBy] = useState('pay'); const f = by === 'pay' ? (c) => c.monthly : keeps;
  const list = [...a.companies].sort((x, y) => f(y) - f(x)).slice(0, 7); const max = Math.max(...list.map(f), 1);
  const first = (g) => [...a.companies].sort((x, y) => g(y) - g(x)).map(nick); const thin = [...a.companies].sort((x, y) => profitShare(x.type) - profitShare(y.type)); const [lo, hi] = [thin[0], thin.at(-1)];
  const pay = first((c) => c.monthly); const keep = first(keeps); const jump = keep.map((x, i) => [x, pay.indexOf(x) - i]).sort((x, y) => y[1] - x[1])[0];
  return <section className="keepers"><div><h2>Who earns the most from you?</h2><p>{jump[1] > 0 ? <>Look at <b>{jump[0]}</b>. It is number {pay.indexOf(jump[0]) + 1} for what you pay, but number {keep.indexOf(jump[0]) + 1} for the profit a business like it keeps.</> : 'The order stays the same here, but look how much the bars shrink.'}</p>
    {profitShare(hi.type) > profitShare(lo.type) && <p>Of every {usd(100)} you spend, a business like {nick(hi)} keeps about {usd(profitShare(hi.type))}. One like {nick(lo)} keeps about {usd(profitShare(lo.type))}.</p>}
    <div className="row" role="group" aria-label="Rank companies by">{[['pay', 'What you pay'], ['keep', 'What they keep']].map(([id, t]) => <button key={id} aria-pressed={by === id} className={`btn small ${by === id ? '' : 'ghost'}`} onClick={() => setBy(id)}>{t}</button>)}</div></div>
    <ol>{list.map((c) => <li key={c.name}><span>{nick(c)}</span><b>{usd(f(c), by === 'keep' && f(c) < 100 ? 2 : 0)}</b><i><u style={{ width: `${Math.max(1.5, (f(c) / max) * 100)}%` }} className={by} /></i></li>)}<li className="fine">A month. Profit is typical for each kind of business, rounded, not any company’s real accounts.</li></ol></section>;
}

// Two taps that shape every lesson, game and answer.
const LEVELS = ['I’m new to this', 'I know a bit', 'I’m fairly confident'];
function Tune({ a, me, tune }) {
  const star = a.companies.find((c) => c.name === me.star); const ready = me.level != null && (star || !a.companies.length); const [open, setOpen] = useState(false);
  const set = (x) => { setOpen(true); tune(x); }; // stays open while choosing, closes by itself when saved answers arrive
  if (ready && !open) return <section className="tune done"><Penny mood="happy" size={64} /><p><b>{star ? `Everything here is built around ${nick(star)}` : 'Your lessons are set'}</b>, {['starting from the beginning', 'with a deeper page in each lesson', 'with deeper pages and harder questions'][me.level ?? 0]}.{me.goal && ` Your goal: ${GOALS[me.goal].toLowerCase().replace(/\bi\b/g, 'I')}.`}</p><button className="btn ghost small" onClick={() => setOpen(true)}>Change</button></section>;
  return <section className="tune"><Penny size={110} /><div><h2>Let me make this yours</h2>
    <h3>How much do you know about shares?</h3><div className="row">{LEVELS.map((t, i) => <button key={t} aria-pressed={me.level === i} className={`btn small ${me.level === i ? '' : 'ghost'}`} onClick={() => set({ level: i })}>{t}</button>)}</div>
    {a.companies.length > 0 && <><h3>Which company are you most curious about?</h3><div className="row">{a.companies.slice(0, 12).map((c) => <button key={c.name} aria-pressed={me.star === c.name} className={`btn small ${me.star === c.name ? '' : 'ghost'}`} onClick={() => set({ star: c.name })}>{nick(c)}</button>)}</div></>}
    <h3>What do you want from this?</h3><div className="row">{Object.entries(GOALS).map(([id, t]) => <button key={id} aria-pressed={me.goal === id} className={`btn small ${me.goal === id ? '' : 'ghost'}`} onClick={() => set({ goal: id })}>{t}</button>)}</div>
    {ready && <button className="btn" onClick={() => setOpen(false)}>Build my lessons</button>}</div></section>;
}

function Play({ a, setGame, progress, me, name }) {
  const say = Object.fromEntries(blurbs(a, me, name).map(([id, , d]) => [id, d]));
  return <><Head mood="happy"><h1>{name ? `Pick a game, ${name}` : 'Pick a game'}</h1><p>It is all pretend money, so go ahead and make mistakes. That is how you learn.</p></Head>
    <div className="games">
      <button className="poster shop" onClick={() => setGame('shop')}><span><b>Run the Business</b>{say.shop}.<small>{progress.shop ? `Your best: ${play(progress.shop)}` : 'Good first game. About 6 minutes'}</small></span></button>
      <button className="poster city" onClick={() => setGame('city')}><span><b>Stock City</b>{say.city}. News breaks, and you guess what prices do.<small>{progress.city ? `Your best: ${progress.city} of 8 stories` : 'About 6 minutes'}</small></span></button>
      <button className="poster drive" onClick={() => setGame('drive')}><span><b>Money Drive</b>{say.drive}.<small>{progress.drive ? `Your best: ${progress.drive} of 10` : 'About 4 minutes'}</small></span></button>
    </div></>;
}

// The same road as the street, winding past every stop.
const Road = ({ cls, xs }) => { const d = xs.map((x, i) => (i ? `C${xs[i - 1]} ${i * 10},${x} ${i * 10 - 5},${x} ${i * 10 + 5}` : `M${x} 5`)).join(''); return <svg className={`road ${cls}`} viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true"><path d={d} /><path d={d} /></svg>; };

function Learn({ a, lesson, setLesson, progress, finish, setGame, me, mark, name }) {
  const all = useMemo(() => buildLessons(a, me), [a, me.level, me.star]); const again = buildReview(a, me); const [review] = useState({}); // eslint-disable-line
  if (lesson === 'review' && !review.now) review.now = again; if (lesson !== 'review') review.now = null;
  const l = lesson === 'review' ? review.now : all.find((x) => x.id === lesson); const n = all.filter((x) => progress.lessons[x.id]).length; const now = all.find((x) => !progress.lessons[x.id]);
  if (l) return <Lesson key={l.id} {...{ l, a, me, name, setGame, mark }} back={() => setLesson(null)} done={() => l.id !== 'review' && finish(l.id)} next={l.id === 'review' ? now : all[all.indexOf(l) + 1]} open={(id) => { setLesson(id); scrollTo(0, 0); }} />;
  return <div className="learn"><Head mood={n === all.length ? 'happy' : 'hi'}><h1>{n === all.length ? `You did it${name && `, ${name}`}!` : n ? `Nice work${name && `, ${name}`}, keep going` : 'Your path to the stock market'}</h1><p>{n === all.length ? 'Every lesson is done. Replay any of them, or try a game.' : `Seven short lessons, ${a.companies.length ? `written around ${nick(cast(a, me).star)} and the other companies ${a.source === 'demo' ? 'our sample shopper pays' : 'you pay'}` : 'with something to try in each'}. ${n ? `${n} done, ${all.length - n} to go.` : 'Follow the path or jump to any stop.'}`}</p></Head>
    {again && <button className="again" onClick={() => { setLesson('review'); scrollTo(0, 0); }}><Penny mood="think" size={64} /><span><b>{again.quiz.length === 1 ? 'One question tripped you up' : `${again.quiz.length} questions tripped you up`}</b>Try {again.quiz.length === 1 ? 'it' : 'them'} again. I’ll keep asking until you get {again.quiz.length === 1 ? 'it' : 'them'} first time.</span></button>}
    <div className="route"><Road cls="wide" xs={[0, 13, 24, 30, 24, 13, 0]} /><Road cls="narrow" xs={[0, 9, 0, 9, 0, 9, 0]} /><ol className="path">{all.map((x, i) => { const d = progress.lessons[x.id]; return <li key={x.id}><button className={d ? 'done' : x === now ? 'now' : ''} onClick={() => { setLesson(x.id); scrollTo(0, 0); }}><i>{d ? <Icon name="check" size={36} /> : i + 1}</i><Spot id={x.id} /><span><b>{x.title}</b><small>{d ? 'Done' : `${x === now ? (n ? 'Next. ' : 'Start here. ') : ''}${x.hook}. ${x.time}`}</small></span></button></li>; })}</ol></div></div>;
}

function ReceiptLab({ a, me }) {
  const { all: list, low } = cast(a, me);
  const [n, setN] = useState((list.find((c) => c.name === low.name) || list[0]).name); const c = list.find((x) => x.name === n);
  return <section className="lab"><h2>Follow your money</h2><div className="row">{list.map((x) => <button key={x.name} aria-pressed={x.name === n} className={`btn small ${x.name === n ? '' : 'ghost'}`} onClick={() => setN(x.name)}>{nick(x)}</button>)}</div><Receipt type={c.type} amount={Math.max(1, c.monthly)} /></section>;
}

function Lesson({ l, a, me, name, mark, back, done, next, open, setGame }) {
  const [step, setStep] = useState(0); const [pick, setPick] = useState({}); const top = useRef(null); const moved = useRef(false);
  const who = useMemo(() => cast(a, me), []); // eslint-disable-line
  const rest = [l.star, ...who.kinds.filter((c) => c !== l.star)].slice(0, 3); const first = useRef({});
  const choose = (k) => { if (!(qi in first.current)) { first.current[qi] = k === data[2]; mark(data[4], k === data[2]); } setPick({ ...pick, [qi]: k }); };
  const lab = { slice: () => <SliceLab company={l.star} />, receipt: () => <ReceiptLab {...{ a, me }} />, price: () => <PriceLab list={rest} />, exchange: () => <ExchangeLab company={l.star} />, detective: () => <Detective host={l.star} low={who.low} high={who.high} />, spread: () => <SpreadLab mine={who.real ? who.all.length : 5} /> }[l.lab];
  // One idea per screen: read, try, grow, answer, celebrate.
  const steps = [...l.pages.map((p) => ['read', p]), ...(lab ? [['try']] : []), ...(l.calculator ? [['grow']] : []), ...l.quiz.map((q, i) => ['quiz', q, i]), ['end']];
  const [kind, data, qi] = steps[step]; const right = kind === 'quiz' && pick[qi] === data[2];
  useEffect(() => { if (kind === 'end') done(); if (moved.current) { scrollTo(0, 0); top.current?.focus({ preventScroll: true }); } moved.current = true; }, [step]); // eslint-disable-line
  return <article className="lesson"><header><button className="link" onClick={back}>Leave lesson</button><div className="meter" role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={steps.length - 1} aria-valuenow={step}><i style={{ width: `${Math.max(4, (step / (steps.length - 1)) * 100)}%` }} /></div></header>
    <div className="step" key={step} ref={top} tabIndex={-1}>
      {kind === 'read' && <>{step === 0 && <p className="fine">{who.real ? (a.source === 'demo' ? 'Built from our sample shopper’s spending' : 'Built from your own spending') : l.title}</p>}<h1>{data[0]}</h1><p className="read">{data[1]}</p>{data[2] && <Says>{data[2]}</Says>}</>}
      {kind === 'try' && <><h1>Your turn to try</h1>{lab()}</>}
      {kind === 'grow' && <><h1>What time can do</h1><GrowthChart suggested={a.left > 0 ? a.left / 2 : null} /></>}
      {kind === 'quiz' && <fieldset><legend><h1>{data[0]}</h1></legend>{data[1].map((o, k) => <button key={o} aria-pressed={pick[qi] === k} className={pick[qi] === k ? (k === data[2] ? 'yes' : 'no') : ''} onClick={() => choose(k)}>{o}</button>)}
        <div role="status">{pick[qi] != null && <Says mood={right ? 'happy' : 'think'}>{right ? <><b>That’s right!</b> {data[3]}</> : <><b>Not quite.</b> Have another go. I’ll ask you this one again another day.</>}</Says>}</div></fieldset>}
      {kind === 'end' && <div className="finish"><Penny mood="happy" size={180} /><h1>{l.id === 'review' ? 'All done' : 'Lesson complete'}{name && `, ${name}`}!</h1><p className="read">{Object.values(first.current).every(Boolean) ? 'You got every question right first time.' : `You got ${Object.values(first.current).filter(Boolean).length} of ${l.quiz.length} right first time. The ${l.quiz.length - Object.values(first.current).filter(Boolean).length === 1 ? 'other one is' : 'others are'} waiting on your path for another go.`}</p><div className="row">{next ? <button className="btn" onClick={() => open(next.id)}>Next: {next.title}</button> : <button className="btn" onClick={back}>Back to my path</button>}{l.game && <button className="btn ghost" onClick={() => setGame(l.game[0])}>Practise in {l.game[1]}</button>}</div></div>}
    </div>
    {kind !== 'end' && <div className="steps">{step > 0 ? <button className="btn ghost" onClick={() => setStep(step - 1)}>Back</button> : <span />}<button className="btn" disabled={kind === 'quiz' && !right} onClick={() => setStep(step + 1)}>{kind === 'quiz' && !right ? 'Pick the right answer' : 'Next'}</button></div>}
  </article>;
}

createRoot(document.getElementById('root')).render(<App />);
