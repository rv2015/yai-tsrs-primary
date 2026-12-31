import '@fontsource-variable/mulish';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { askCoach, builtInTip, connectBank, disconnect, getAnalysis, getStatus, PREVIEW } from './api.js';
import GrowthChart from './GrowthChart.jsx';
import { buildLessons } from './lessons.js';
import './styles.css';

const City = lazy(() => import('./Games.jsx').then((m) => ({ default: m.City })));
const Drive = lazy(() => import('./Games.jsx').then((m) => ({ default: m.Drive })));
const usd = (n) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const load = () => { try { return JSON.parse(localStorage.getItem('moneyscape')) || {}; } catch { return {}; } };

function App() {
  const [status, setStatus] = useState(null); const [a, setA] = useState(null); const [error, setError] = useState(''); const [busy, setBusy] = useState('');
  const [tab, setTab] = useState('overview'); const [game, setGame] = useState(null); const [lesson, setLesson] = useState(null); const [ask, setAsk] = useState('');
  const [progress, setProgress] = useState(() => ({ lessons: {}, city: 0, drive: 0, ...load() }));
  const save = (p) => setProgress((old) => { const n = { ...old, ...p(old) }; try { localStorage.setItem('moneyscape', JSON.stringify(n)); } catch { /* private mode */ } return n; });
  const refresh = async () => { const [s, d] = await Promise.all([getStatus(), getAnalysis()]); setStatus(s); setA(d); };
  useEffect(() => { refresh().catch((e) => setError(e.message)); }, []);
  const act = async (label, fn) => { setBusy(label); setError(''); try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(''); } };
  const connect = () => act('Reading your bank data', async () => { if (await connectBank()) await refresh(); });
  const leave = () => act('Disconnecting', async () => { await disconnect(); await refresh(); });
  const go = (t) => { setTab(t); setLesson(null); setGame(null); scrollTo(0, 0); };
  const toCoach = (q) => { setAsk(q); go('coach'); };

  if (!a) return <main className="wait" role="status">{error ? <><p>{error}</p><button className="btn" onClick={() => { setError(''); refresh().catch((e) => setError(e.message)); }}>Try again</button></> : 'Loading your money picture'}</main>;
  if (game) { const G = game === 'city' ? City : Drive; return <Suspense fallback={<main className="wait">Loading game</main>}><G a={a} onExit={() => setGame(null)} onAsk={toCoach} onDone={(v) => save((p) => ({ [game]: Math.max(p[game] || 0, Math.round(v)) }))} /></Suspense>; }

  const tabs = [['overview', 'Overview'], ['play', '3D games'], ['learn', 'Normal mode'], ['coach', 'Coach']];
  return <>
    <header className="top"><button className="logo" onClick={() => go('overview')}><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#207796" /><path d="M7 25V17h5v8zM14 25V11h5v14zM21 25V6h5v19z" fill="#f3af00" /></svg>Moneyscape</button>
      <nav aria-label="Main">{tabs.map(([id, n]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>{n}</button>)}</nav></header>
    <main>
      {error && <p className="alert" role="alert">{error}</p>}
      {busy && <p className="notice" role="status">{busy}</p>}
      {tab === 'overview' && <Overview {...{ a, status, connect, leave, busy, go, setGame }} open={(id) => { go('learn'); setLesson(id); }} />}
      {tab === 'play' && <Play {...{ setGame, progress }} />}
      {tab === 'learn' && <Learn {...{ a, lesson, setLesson, progress }} finish={(id) => save((p) => ({ lessons: { ...p.lessons, [id]: true } }))} />}
      {tab === 'coach' && <Coach {...{ a, status, ask }} clear={() => setAsk('')} />}
    </main>
    <footer>Moneyscape teaches general ideas. It is not financial advice, and investments can lose value.</footer>
  </>;
}

function Overview({ a, status, connect, leave, busy, go, open }) {
  const max = Math.max(1, ...a.categories.map((c) => c.monthly));
  return <>
    <section className="hero"><div><h1>{a.left > 0 ? <>You have about <em>{usd(a.left)}</em> a month to put to work</> : a.income ? <>You spend about <em>{usd(-a.left)}</em> a month more than you earn</> : 'Let’s look at your money'}</h1>
      <p>Learn what to do with it by playing in 3D, or step by step in normal mode.</p>
      <div className="row"><button className="btn" onClick={() => go('play')}>Play the 3D games</button><button className="btn ghost" onClick={() => go('learn')}>Start normal mode</button></div></div>
      <aside className="bank">{a.source === 'plaid' ? <><h2>Your bank is connected</h2><p>We read {a.count} transactions from the last {a.months} months. This app cannot move money.</p><button className="btn ghost" disabled={!!busy} onClick={leave}>Disconnect and delete</button></>
        : <><h2>These are sample numbers</h2><p>Connect a bank through Plaid to learn from your own. You sign in with Plaid, so we never see your password, and we can only read, not move money.</p>
          <button className="btn" disabled={!status.plaid || !!busy} onClick={connect}>Connect my bank</button>{!status.plaid && <small>{PREVIEW ? 'Not available in this preview file.' : 'Waiting for Plaid keys on the server.'}</small>}</>}</aside></section>
    <dl className="facts"><div><dt>Money in, monthly</dt><dd>{usd(a.income)}</dd></div><div><dt>Money out, monthly</dt><dd>{usd(a.spending)}</dd></div><div><dt>Cash</dt><dd>{usd(a.cash)}</dd></div><div><dt>Card debt</dt><dd>{usd(a.cardDebt)}</dd></div><div><dt>Safety net</dt><dd>{a.runway} months</dd></div></dl>
    <div className="two"><section><h2>What your data says</h2><ol className="insights">{a.insights.map((i) => <li key={i.id}><h3>{i.title}</h3><p>{i.text}</p><button className="link" onClick={() => open(i.lesson)}>Learn how to act on this</button></li>)}</ol></section>
      <section><h2>Where it goes each month</h2><div className="legend"><span><i style={{ background: 'var(--c1)' }} />Needs</span><span><i style={{ background: 'var(--c2)' }} />Wants</span></div>
        <ul className="bars">{a.categories.map((c) => <li key={c.id} title={`${c.label}: ${usd(c.monthly)} a month, ${Math.round((c.monthly / a.spending) * 100)}% of spending (${c.group})`}><span>{c.label}</span><b>{usd(c.monthly)}</b><i><u style={{ width: `${(c.monthly / max) * 100}%`, background: c.group === 'needs' ? 'var(--c1)' : 'var(--c2)' }} /></i></li>)}</ul></section></div>
  </>;
}

function Play({ setGame, progress }) {
  return <><h1>Learn by playing</h1><p className="lead">Both games use the numbers from your overview. Nothing you do here touches real money.</p>
    <div className="games">
      <button className="poster city" onClick={() => setGame('city')}><span><b>Market City</b>Invest for ten years and watch your choices become a skyline. Can you hold on through a crash?<small>Investing, risk and patience. About 5 minutes{progress.city ? `. Best: ${usd(progress.city)}` : ''}</small></span></button>
      <button className="poster drive" onClick={() => setGame('drive')}><span><b>Money Drive</b>Ten everyday money choices on a coast road. Pick a lane before you reach the sign.<small>Debt, saving, fees and scams. About 4 minutes{progress.drive ? `. Best: ${progress.drive} of 10` : ''}</small></span></button>
    </div></>;
}

function Learn({ a, lesson, setLesson, progress, finish }) {
  const all = useMemo(() => buildLessons(a), [a]);
  const l = all.find((x) => x.id === lesson); const n = all.filter((x) => progress.lessons[x.id]).length;
  if (l) return <Lesson key={l.id} l={l} a={a} back={() => setLesson(null)} done={() => finish(l.id)} next={all[all.indexOf(l) + 1]} open={(id) => { setLesson(id); scrollTo(0, 0); }} />;
  return <><h1>Normal mode</h1><p className="lead">Six short lessons, in the order that usually helps most. {n ? `${n} of 6 done.` : 'Each uses your own numbers.'}</p>
    <ol className="lessons">{all.map((x) => <li key={x.id}><button onClick={() => { setLesson(x.id); scrollTo(0, 0); }}><b>{x.title}</b><span>{progress.lessons[x.id] ? 'Done' : x.time}</span></button></li>)}</ol>
    <h2>Growth calculator</h2><GrowthChart suggested={a.left > 0 ? a.left / 2 : 100} /></>;
}

function Lesson({ l, a, back, done, next, open }) {
  const [pick, setPick] = useState({}); const ok = l.quiz.every((q, i) => pick[i] === q[2]);
  useEffect(() => { if (ok) done(); }, [ok]); // eslint-disable-line
  return <article className="lesson"><button className="link" onClick={back}>All lessons</button><h1>{l.title}</h1>
    {l.pages.map(([h, t, you]) => <section key={h}><h2>{h}</h2><p>{t}</p><p className="you">{you}</p></section>)}
    {l.calculator && <GrowthChart suggested={a.left > 0 ? a.left / 2 : 100} />}
    <h2>Check yourself</h2>
    {l.quiz.map(([q, opts, right, why], i) => <fieldset key={q}><legend>{q}</legend>{opts.map((o, k) => <button key={o} aria-pressed={pick[i] === k} className={pick[i] === k ? (k === right ? 'yes' : 'no') : ''} onClick={() => setPick({ ...pick, [i]: k })}>{o}</button>)}
      <p role="status">{pick[i] != null && (pick[i] === right ? `Correct. ${why}` : 'Not quite. Try another answer.')}</p></fieldset>)}
    {ok && <div className="finish"><p><b>Lesson complete.</b></p>{next ? <button className="btn" onClick={() => open(next.id)}>Next: {next.title}</button> : <button className="btn" onClick={back}>Back to lessons</button>}</div>}
  </article>;
}

function Coach({ a, status, ask, clear }) {
  const [log, setLog] = useState([]); const [text, setText] = useState(ask); const [consent, setConsent] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const end = useRef(null);
  useEffect(() => { clear(); }, []); // eslint-disable-line
  useEffect(() => { if (log.length) end.current?.scrollIntoView({ block: 'nearest' }); }, [log, busy]);
  const send = async (q) => {
    q = q.trim(); if (!q || busy) return;
    const msgs = [...log, { role: 'user', content: q }]; setLog(msgs); setText(''); setErr(''); setBusy(true);
    try { const answer = status.ai ? await askCoach(msgs.slice(-9).map(({ role, content }) => ({ role, content }))) : builtInTip(q, a); setLog([...msgs, { role: 'assistant', content: answer }]); }
    catch (e) { setErr(e.message); setLog(log); setText(q); } finally { setBusy(false); }
  };
  if (status.ai && !consent) return <section className="consent"><h1>Your AI coach</h1><p className="lead">The coach answers with your numbers in mind. To do that, we send an AI service:</p>
    <ul><li>Your messages</li><li>Rounded monthly totals, such as income, groceries and card debt</li></ul><p>We never send your name, bank, account numbers, shops or single transactions. Please leave those out of your messages too.</p><button className="btn" onClick={() => setConsent(true)}>I agree, start the coach</button></section>;
  return <section className="coach"><h1>{status.ai ? 'Your AI coach' : 'Your coach'}</h1>{!status.ai && <p className="notice">The AI model is not connected here, so these are built-in tips based on your numbers.</p>}
    <div className="log" aria-live="polite">{!log.length && <p className="lead">Ask anything about money. For example:</p>}{log.map((m, i) => <p key={i} className={m.role}>{m.content}</p>)}{busy && <p className="assistant">Thinking</p>}<span ref={end} /></div>
    {!log.length && <div className="row">{['Where should I start?', 'How do I pay off my card?', 'Where can I spend less?'].map((q) => <button key={q} className="btn ghost small" onClick={() => send(q)}>{q}</button>)}</div>}
    {err && <p className="alert" role="alert">{err}</p>}
    <form onSubmit={(e) => { e.preventDefault(); send(text); }}><input aria-label="Your question" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question" /><button className="btn" disabled={busy || !text.trim()}>Ask</button></form></section>;
}

createRoot(document.getElementById('root')).render(<App />);
