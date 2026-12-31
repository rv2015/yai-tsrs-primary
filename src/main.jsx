import '@fontsource-variable/mulish';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { profitShare, TYPES } from '../shared/business.js';
import { createRoot } from 'react-dom/client';
import { askCoach, builtInTip, connectBank, disconnect, getAnalysis, getStatus, PREVIEW, previewAI, saveProgress, signOut } from './api.js';
import Account from './Account.jsx';
import GrowthChart from './GrowthChart.jsx';
import { Detective, ExchangeLab, PriceLab, Receipt, SliceLab, SpreadLab } from './Labs.jsx';
import { buildLessons } from './lessons.js';
import './styles.css';

const pick = (n) => lazy(() => import('./Games.jsx').then((m) => ({ default: m[n] })));
const GAMES = { shop: pick('Business'), city: pick('City'), drive: pick('Drive') };
const usd = (n) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const EMPTY = { lessons: {}, shop: 0, city: 0, drive: 0 };
const load = () => { try { return JSON.parse(localStorage.getItem('moneyscape-2')) || {}; } catch { return {}; } };

function App() {
  const [status, setStatus] = useState(null); const [a, setA] = useState(null); const [error, setError] = useState(''); const [busy, setBusy] = useState('');
  const [tab, setTab] = useState(/[?&](reset|error)=/.test(location.search) && !PREVIEW ? 'account' : 'overview'); const [game, setOpen] = useState(null); const [focus, setFocus] = useState(null); const setGame = (g, f = null) => { setFocus(f); setOpen(g); }; const [lesson, setLesson] = useState(null); const [ask, setAsk] = useState('');
  const [progress, setProgress] = useState(() => ({ ...EMPTY, ...load() }));
  const save = (p) => setProgress((old) => ({ ...old, ...p(old) }));
  const who = status?.user?.email;
  useEffect(() => {
    try { localStorage.setItem('moneyscape-2', JSON.stringify(progress)); } catch { /* private mode */ }
    if (!who) return undefined;
    let live = true; // signed in: keep the best of this device and the account
    saveProgress(progress).then((all) => live && setProgress((now) => (JSON.stringify(all) === JSON.stringify(now) ? now : all))).catch(() => {});
    return () => { live = false; };
  }, [progress, who]);
  const refresh = async () => { const [s, d] = await Promise.all([getStatus(), getAnalysis()]); setStatus((old) => ({ ...s, ai: s.ai || Boolean(old?.ai) })); setA(d); };
  useEffect(() => { refresh().catch((e) => setError(e.message)); previewAI().then((ok) => ok && setStatus((s) => ({ ...s, ai: true }))); }, []);
  const act = async (label, fn) => { setBusy(label); setError(''); try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(''); } };
  const [why, setWhy] = useState('');
  const toAccount = (reason = '') => { setWhy(reason); go('account'); };
  const connect = () => (!status.user ? toAccount('Create a free account first, so your bank connection belongs only to you.') : act('Reading your bank data', async () => { if (await connectBank()) await refresh(); }));
  const leave = () => act('Disconnecting', async () => { await disconnect(); await refresh(); });
  const go = (t) => { setTab(t); setLesson(null); setGame(null); scrollTo(0, 0); };
  const entered = async () => { await refresh(); setWhy(''); go('overview'); };
  const left = async () => { await refresh(); setProgress(EMPTY); go('overview'); };
  const toCoach = (q) => { setAsk(q); go('coach'); };

  if (!a) return <main className="wait" role="status">{error ? <><p>{error}</p><button className="btn" onClick={() => { setError(''); refresh().catch((e) => setError(e.message)); }}>Try again</button></> : 'Finding the companies behind your spending'}</main>;
  if (game) { const G = GAMES[game]; return <Suspense fallback={<main className="wait">Loading game</main>}><G a={a} focus={focus} onExit={() => setGame(null)} onAsk={toCoach} onDone={(v) => save((p) => ({ [game]: Math.max(p[game] || 0, Math.round(v)) }))} /></Suspense>; }

  const tabs = [['overview', 'Companies'], ['play', '3D games'], ['learn', 'Normal mode'], ['coach', 'Coach']];
  return <>
    <header className="top"><button className="logo" onClick={() => go('overview')}><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#207796" /><path d="M7 25V17h5v8zM14 25V11h5v14zM21 25V6h5v19z" fill="#f3af00" /></svg>Moneyscape</button>
      <nav aria-label="Main">{tabs.map(([id, n]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>{n}</button>)}</nav>{status.accounts && <button className="me" aria-current={tab === 'account' ? 'page' : undefined} onClick={() => toAccount()}>{status.user ? 'Account' : 'Sign in'}</button>}{PREVIEW && <claude-share className="share" />}</header>
    <main>
      {error && <p className="alert" role="alert">{error}</p>}
      {a.notice && <p className="notice" role="status">{a.notice} {status.linked && <button className="link" disabled={!!busy} onClick={connect}>Reconnect my bank</button>}</p>}
      {busy && <p className="notice" role="status">{busy}</p>}
      {tab === 'overview' && <Overview {...{ a, status, connect, leave, busy, go, setGame, toCoach }} open={(id) => { go('learn'); setLesson(id); }} />}
      {tab === 'play' && <Play {...{ a, setGame, progress }} />}
      {tab === 'learn' && <Learn {...{ a, lesson, setLesson, progress, setGame }} finish={(id) => save((p) => ({ lessons: { ...p.lessons, [id]: true } }))} />}
      {tab === 'coach' && <Coach {...{ a, status, ask }} clear={() => setAsk('')} signIn={status.aiAvailable && !status.user ? () => toAccount('Sign in to use the AI coach.') : null} />}
      {tab === 'account' && <Account key={status.user?.email || 'guest'} {...{ status, why, entered, left, leave, busy }} signOut={() => act('Signing out', async () => { await signOut(); await left(); })} />}
    </main>
    <footer>Moneyscape teaches how businesses and markets work. It is not financial advice and does not recommend any company. Investments can lose value.</footer>
  </>;
}

function Overview({ a, status, connect, leave, busy, go, open, setGame, toCoach }) {
  const [pick, setPick] = useState(a.companies[0]?.name); const c = a.companies.find((x) => x.name === pick) || a.companies[0]; const t = c && TYPES[c.type];
  const total = a.companies.reduce((n, x) => n + x.monthly, 0); const profit = a.companies.reduce((n, x) => n + (x.monthly * profitShare(x.type)) / 100, 0);
  return <>
    <section className="hero"><div><h1>{a.companies.length ? <>{a.source === 'plaid' ? 'You are' : 'This shopper is'} a customer of <em>{a.companies.length} public {a.companies.length === 1 ? 'company' : 'companies'}</em></> : 'See the companies behind your spending'}</h1>
      <p>{a.companies.length ? <>About {usd(total)} a month goes to businesses that anyone can own a share of. Learn how they earn it, and what moves their price.</> : 'We found no large public companies in this data yet. The games and lessons still work with everyday examples.'}</p>
      <div className="row"><button className="btn" onClick={() => setGame('shop')}>Run the Business in 3D</button><button className="btn ghost" onClick={() => go('learn')}>Start normal mode</button></div></div>
      <aside className="bank">{status.linked ? <><h2>Your bank is connected</h2><p>{a.source === 'plaid' && `We read ${a.count} transactions from the last ${a.months} months. `}This app cannot move money.</p><button className="btn ghost" disabled={!!busy} onClick={leave}>Disconnect and delete</button></>
        : <><h2>This is a sample shopper</h2><p>Connect a bank through Plaid to build everything from your own spending. We never see your password and cannot move money.</p>
          <button className="btn" disabled={!status.plaid || !status.accounts || !!busy} onClick={connect}>{status.accounts && !status.user ? 'Create an account to connect' : 'Connect my bank'}</button>{!status.plaid && <small>{PREVIEW ? 'Not available in this preview.' : 'Bank connections are not switched on yet.'}</small>}</>}</aside></section>
    {c && <section className="explore"><h2>Pick a company to look inside</h2>
      <div className="co-list" role="group" aria-label="Companies">{a.companies.map((x) => <button key={x.name} aria-pressed={x.name === c.name} onClick={() => setPick(x.name)}><b>{x.name}</b><span>{usd(x.monthly)} a month</span></button>)}</div>
      <div className="co"><div><h2>{c.name}</h2><p className="fine">{t.label}. Traded as {c.ticker} when last checked. Listings can change.</p><p>{t.how}</p><p>{c.note}</p>
        <h3>News that would move this kind of share</h3><ul className="moves">{t.events.map(([h, m]) => <li key={h}><b className={m < 0 ? 'dn' : 'up'}>{m < 0 ? '▼' : '▲'}</b>{h}</li>)}</ul><p className="fine">Example headlines about the industry, not real news.</p>
        <div className="row"><button className="btn" onClick={() => setGame('city', c.type)}>Trade this industry in Stock City</button><button className="btn ghost" onClick={() => toCoach(`I spend about ${usd(c.monthly)} a month at ${c.name}. How does a business like that make money, and what should someone understand about it before owning shares?`)}>Ask the coach about it</button></div></div>
        <Receipt type={c.type} amount={Math.max(1, c.monthly)} /></div>
      <p className="you">Added up, roughly {usd(profit)} of that {usd(total)} could end up as profit for shareholders. That is the difference between being a customer and being an owner.</p></section>}
    <section className="basics"><p><b>Before you invest real money:</b> {usd(a.cardDebt)} of card debt, cash for {a.runway} months of needs, {a.left >= 0 ? `${usd(a.left)} left over each month` : `${usd(-a.left)} overspent each month`}.</p><button className="link" onClick={() => open('basics')}>What this means</button></section>
  </>;
}

function Play({ a, setGame, progress }) {
  return <><h1>Learn by playing</h1><p className="lead">Two sides of the same share: build a business, then invest in several. Both are shaped by {a.source === 'plaid' ? 'your' : 'the sample shopper’s'} spending, and use only pretend money.</p>
    <div className="games">
      <button className="poster shop" onClick={() => setGame('shop')}><span><b>Run the Business</b>Set prices, hire staff and make a profit. Then sell shares and find out what your new owners expect.<small>How companies work, profit and IPOs. About 6 minutes{progress.shop ? `. Best: ${usd(progress.shop)}` : ''}</small></span></button>
      <button className="poster city" onClick={() => setGame('city')}><span><b>Stock City</b>Buy into the industries behind your spending. News breaks, you call the move, and the skyline answers.<small>Share prices, news and risk. About 6 minutes{progress.city ? `. Best: ${progress.city} of 8 stories` : ''}</small></span></button>
    </div>
    <button className="mini" onClick={() => setGame('drive')}><b>Money Drive</b><span>A short extra on debt, saving and scams. 4 minutes{progress.drive ? `. Best: ${progress.drive} of 10` : ''}</span></button></>;
}

function Learn({ a, lesson, setLesson, progress, finish, setGame }) {
  const all = useMemo(() => buildLessons(a), [a]);
  const l = all.find((x) => x.id === lesson); const n = all.filter((x) => progress.lessons[x.id]).length;
  if (l) return <Lesson key={l.id} {...{ l, a, setGame }} back={() => setLesson(null)} done={() => finish(l.id)} next={all[all.indexOf(l) + 1]} open={(id) => { setLesson(id); scrollTo(0, 0); }} />;
  return <><h1>Normal mode</h1><p className="lead">From your shopping basket to the stock exchange, in seven short lessons. Each has something to try. {n ? `${n} of 7 done.` : ''}</p>
    <ol className="lessons">{all.map((x) => <li key={x.id}><button onClick={() => { setLesson(x.id); scrollTo(0, 0); }}><b>{x.title}</b><span>{progress.lessons[x.id] ? 'Done' : x.time}</span></button></li>)}</ol></>;
}

function ReceiptLab({ a }) {
  const list = a.companies.length ? a.companies : [{ name: 'Coffee chain', type: 'cafe', monthly: 40 }, { name: 'Grocery chain', type: 'grocery', monthly: 300 }, { name: 'Streaming service', type: 'streaming', monthly: 15 }];
  const [n, setN] = useState(list[0].name); const c = list.find((x) => x.name === n);
  return <section className="lab"><h2>Follow your money</h2><div className="row">{list.map((x) => <button key={x.name} aria-pressed={x.name === n} className={`btn small ${x.name === n ? '' : 'ghost'}`} onClick={() => setN(x.name)}>{x.name}</button>)}</div><Receipt type={c.type} amount={Math.max(1, c.monthly)} /></section>;
}

function Lesson({ l, a, back, done, next, open, setGame }) {
  const [pick, setPick] = useState({}); const ok = l.quiz.every((q, i) => pick[i] === q[2]);
  useEffect(() => { if (ok) done(); }, [ok]); // eslint-disable-line
  const lab = { slice: () => <SliceLab company={a.companies[0]} />, receipt: () => <ReceiptLab a={a} />, price: () => <PriceLab />, exchange: () => <ExchangeLab />, detective: () => <Detective />, spread: () => <SpreadLab /> }[l.lab];
  return <article className="lesson"><button className="link" onClick={back}>All lessons</button><h1>{l.title}</h1>
    {l.pages.map(([h, t, you]) => <section key={h}><h2>{h}</h2><p>{t}</p>{you && <p className="you">{you}</p>}</section>)}
    {lab?.()}
    {l.calculator && <><h2>What time can do</h2><GrowthChart suggested={a.left > 0 ? a.left / 2 : 100} /></>}
    <h2>Check yourself</h2>
    {l.quiz.map(([q, opts, right, why], i) => <fieldset key={q}><legend>{q}</legend>{opts.map((o, k) => <button key={o} aria-pressed={pick[i] === k} className={pick[i] === k ? (k === right ? 'yes' : 'no') : ''} onClick={() => setPick({ ...pick, [i]: k })}>{o}</button>)}
      <p role="status">{pick[i] != null && (pick[i] === right ? `Correct. ${why}` : 'Not quite. Try another answer.')}</p></fieldset>)}
    {ok && <div className="finish"><p><b>Lesson complete.</b></p><div className="row">{next ? <button className="btn" onClick={() => open(next.id)}>Next: {next.title}</button> : <button className="btn" onClick={back}>Back to lessons</button>}{l.game && <button className="btn ghost" onClick={() => setGame(l.game[0])}>Practise in {l.game[1]}</button>}</div></div>}
  </article>;
}

function Coach({ a, status, ask, clear, signIn }) {
  const [log, setLog] = useState([]); const [text, setText] = useState(ask); const [consent, setConsent] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const end = useRef(null);
  useEffect(() => { clear(); }, []); // eslint-disable-line
  useEffect(() => { if (log.length) end.current?.scrollIntoView({ block: 'nearest' }); }, [log, busy]);
  const send = async (q) => {
    q = q.trim(); if (!q || busy) return;
    const msgs = [...log, { role: 'user', content: q }]; setLog(msgs); setText(''); setErr(''); setBusy(true);
    try { const answer = status.ai ? await askCoach(a, msgs.slice(-9).map(({ role, content }) => ({ role, content }))) : builtInTip(q, a); setLog([...msgs, { role: 'assistant', content: answer }]); }
    catch (e) { setErr(e.message); setLog(log); setText(q); } finally { setBusy(false); }
  };
  if (status.ai && !consent) return <section className="consent"><h1>Your AI coach</h1><p className="lead">The coach answers with your numbers in mind. To do that, we send an AI service:</p>
    <ul><li>Your messages</li><li>The well-known companies you buy from, with a monthly total for each</li><li>Rounded monthly totals, such as income and card debt</li></ul><p>We never send your name, bank, account numbers, other shops or single transactions. Please leave those out of your messages too.</p><button className="btn" onClick={() => setConsent(true)}>I agree, start the coach</button></section>;
  return <section className="coach"><h1>{status.ai ? 'Your AI coach' : 'Your coach'}</h1>{!status.ai && <p className="notice">{signIn ? <>These are built-in tips. <button className="link" onClick={signIn}>Sign in to use the AI coach</button></> : 'The AI model is not connected here, so these are built-in tips based on your numbers.'}</p>}
    <div className="log" aria-live="polite">{!log.length && <p className="lead">Ask about any business, share or market. For example:</p>}{log.map((m, i) => <p key={i} className={m.role}>{m.content}</p>)}{busy && <p className="assistant">Thinking</p>}<span ref={end} /></div>
    {!log.length && <div className="row">{[a.companies[0] ? `How does ${a.companies[0].name} make money?` : 'How does a supermarket make money?', 'Why can a share fall after good news?', 'What is an index fund?'].map((q) => <button key={q} className="btn ghost small" onClick={() => send(q)}>{q}</button>)}</div>}
    {err && <p className="alert" role="alert">{err}</p>}
    <form onSubmit={(e) => { e.preventDefault(); send(text); }}><input aria-label="Your question" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question" /><button className="btn" disabled={busy || !text.trim()}>Ask</button></form></section>;
}

createRoot(document.getElementById('root')).render(<App />);
