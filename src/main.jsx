import '@fontsource-variable/mulish';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { profitShare, TYPES } from '../shared/business.js';
import { createRoot } from 'react-dom/client';
import { askCoach, builtInTip, connectBank, deleteStatement, disconnect, getAnalysis, getStatus, keepRegion, openStatement, PREVIEW, previewAI, savedRegion, saveProgress, signOut } from './api.js';
import Account from './Account.jsx';
import { Balloon, Head, Icon, Mark, Paper, Penny, Says, Skyline, Spot, Street } from './Friendly.jsx';
import GrowthChart from './GrowthChart.jsx';
import { Detective, ExchangeLab, PriceLab, Receipt, SliceLab, SpreadLab } from './Labs.jsx';
import { buildLessons } from './lessons.js';
import { local, money as usd, play, region, setRegion } from '../shared/region.js';
import './styles.css';

const pick = (n) => lazy(() => import('./Games.jsx').then((m) => ({ default: m[n] })));
const GAMES = { shop: pick('Business'), city: pick('City'), drive: pick('Drive') };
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
  const leave = () => act('Disconnecting', async () => { await disconnect(); await refresh(); });
  const go = (t) => { setTab(t); setLesson(null); setGame(null); scrollTo(0, 0); };
  const entered = async (id) => { if (id) await keepRegion(id, true).catch(() => {}); await refresh(); setWhy(''); go('overview'); };
  const left = async () => { await refresh(); setProgress(EMPTY); go('overview'); };
  const toCoach = (q) => { setAsk(q); go('coach'); };

  if (!a) return <main className="wait" role="status">{error ? <><p>{error}</p><button className="btn" onClick={() => { setError(''); refresh().catch((e) => setError(e.message)); }}>Try again</button></> : <><Penny size={110} />Opening the shops on your street</>}</main>;
  if (game) { const G = GAMES[game]; return <Suspense fallback={<main className="wait"><Penny size={110} />Getting your game ready</main>}><G a={a} focus={focus} onExit={() => setGame(null)} onAsk={toCoach} onDone={(v) => save((p) => ({ [game]: Math.max(p[game] || 0, Math.round(v)) }))} /></Suspense>; }

  const tabs = [['overview', 'Home'], ['learn', 'Lessons'], ['play', 'Games'], ['coach', 'Ask Penny']];
  return <>
    <header className="top"><button className="logo" onClick={() => go('overview')}><Mark />Moneyscape</button>
      <nav aria-label="Main">{tabs.map(([id, n]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Icon name={id} />{n}</button>)}</nav>{status.accounts && <button className="me" aria-current={tab === 'account' ? 'page' : undefined} onClick={() => toAccount()}>{status.user ? 'Account' : 'Sign in'}</button>}{PREVIEW && <claude-share className="share" />}</header>
    <main>
      {error && <p className="alert" role="alert">{error}</p>}
      {a.notice && <p className="notice" role="status">{a.notice} {status.linked && <button className="link" disabled={!!busy} onClick={connect}>Reconnect my bank</button>}</p>}
      {busy && <p className="notice" role="status">{busy}</p>}
      {tab === 'overview' && <Overview key={a.region + a.source} {...{ a, status, connect, leave, upload, forget, busy, go, setGame, toCoach, progress }} open={(id) => { go('learn'); setLesson(id); }} />}
      {tab === 'play' && <Play {...{ a, setGame, progress }} />}
      {tab === 'learn' && <Learn {...{ a, lesson, setLesson, progress, setGame }} finish={(id) => save((p) => ({ lessons: { ...p.lessons, [id]: true } }))} />}
      {tab === 'coach' && <Coach {...{ a, status, ask }} clear={() => setAsk('')} signIn={status.aiAvailable && !status.user ? () => toAccount('Sign in to use the AI coach.') : null} />}
      {tab === 'account' && <Account key={status.user?.email || 'guest'} {...{ status, why, entered, left, leave, forget, busy, country }} signOut={() => act('Signing out', async () => { await signOut(); await left(); })} />}
    </main>
    <footer><div><Mark /><p>Moneyscape teaches how businesses and markets work. It is not financial advice and does not recommend any company. Investments can lose value.</p></div></footer>
  </>;
}

function Overview({ a, status, connect, leave, upload, forget, busy, go, open, setGame, toCoach, progress }) {
  const [pick, setPick] = useState(a.companies[0]?.name); const c = a.companies.find((x) => x.name === pick) || a.companies[0]; const t = c && TYPES[c.type];
  const kept = c ? (c.monthly * profitShare(c.type)) / 100 : 0; const inside = useRef(null); const mine = a.source !== 'demo'; const place = region(); const unknown = a.unknown || [];
  const choose = (n) => { setPick(n); const box = inside.current?.getBoundingClientRect(); if (box && box.top > innerHeight * 0.6) inside.current.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  const all = useMemo(() => buildLessons(a), [a]); const n = all.filter((l) => progress.lessons[l.id]).length; const next = all.find((l) => !progress.lessons[l.id]);
  return <>
    <section className="hero"><div className="hero-top"><div><h1>{status.user ? `Hi ${status.user.name}! ` : ''}{c ? 'Peek inside the shops you use' : 'See how businesses really work'}</h1>
      <p>{c ? <>Tap one to see how it makes money and why its shares go up or down.{!mine && ` These come from a sample shopper in ${place.id === 'us' ? 'the United States' : place.name}.`}</> : 'We found no big public companies in this data yet. The lessons and games still work with everyday examples.'}</p>
      <button className="btn" onClick={() => (next ? open(next.id) : go('play'))}>{next ? (n ? 'Continue learning' : 'Start my first lesson') : 'Play a game'}</button></div><Balloon /></div><Skyline />
      {c && <Street shops={a.companies} pick={c.name} onPick={choose} money={usd} />}</section>
    {c && <section className="inside" ref={inside}><div><header><div><h2>{c.name}</h2><p className="fine">{t.label}. Stock symbol {c.ticker} when last checked.</p></div></header>
      <p>{local(t.how)} {c.note}</p>
      <p className="you"><b>{usd(kept, kept < 10 ? 2 : 0)}</b><span>is roughly the profit a business like this keeps from {usd(c.monthly)} a month. Customers pay for things. Owners share the profit, and the risk.</span></p>
      <div className="row"><button className="btn" onClick={() => setGame('city', c.type)}>Trade this industry in a game</button><button className="btn ghost" onClick={() => toCoach(`I spend about ${usd(c.monthly)} a month at ${c.name}. How does a business like that make money, and what should someone understand about it before owning shares?`)}>Ask Penny about it</button></div>
      <details><summary>What news would move its shares?</summary><ul className="moves">{t.events.map(([h, m]) => <li key={h}><b className={m < 0 ? 'dn' : 'up'}>{m < 0 ? '▼ Down' : '▲ Up'}</b>{local(h)}</li>)}</ul><p className="fine">Example headlines about the industry, not real news.</p></details></div>
      <Receipt key={c.name} type={c.type} amount={Math.max(1, c.monthly)} /></section>}
    <section className="trail"><header><h2>{next ? 'Your path to the stock market' : 'You finished the whole path!'}</h2><p>{n ? `${n} of ${all.length} lessons done` : 'Seven short lessons, each with something to try'}</p></header>
      <ol>{all.map((l, i) => { const d = progress.lessons[l.id]; return <li key={l.id}><button className={d ? 'done' : l === next ? 'now' : ''} onClick={() => open(l.id)}><i><Spot id={l.id} /><em>{d ? <Icon name="check" size={18} /> : i + 1}</em></i><b>{l.title}</b><small>{d ? 'Done' : l === next ? `${n ? 'Next' : 'Start here'}, ${l.time}` : l.time}</small></button></li>; })}</ol></section>
    <section className="arcade"><h2>Learn it by playing</h2><div className="games mini">{[['shop', 'Run the Business', 'Open a shop, make a profit, sell shares'], ['city', 'Stock City', 'Read the news and trade a 3D skyline'], ['drive', 'Money Drive', 'Steer past debt and scams']].map(([id, n, d]) => <button key={id} className={`poster ${id}`} onClick={() => setGame(id)}><span><b>{n}</b>{d}</span></button>)}</div></section>
    {place.provider === 'upload' ? <Statement {...{ a, mine, place, status, upload, forget, busy }} /> : <section className="bank"><Paper /><div>{status.linked ? <><h2>Your bank is connected</h2><p>{mine && `We read ${a.count} transactions from the last ${a.months} months. `}This app can only look. It cannot move money.</p></> : <><h2>Want to see your own street?</h2><p>Connect a bank through Plaid and the shops become yours. We never see your bank password, and we cannot move money.</p></>}</div>
      <div>{status.linked ? <button className="btn ghost" disabled={!!busy} onClick={leave}>Disconnect and delete</button> : status.plaid && status.accounts ? <button className="btn" disabled={!!busy} onClick={connect}>{status.user ? 'Connect my bank' : 'Create an account to connect'}</button> : <p><b>{PREVIEW ? 'Not available in this preview' : 'Coming soon'}</b></p>}</div></section>}
    <section className="basics"><p><b>Before investing real money:</b> {!unknown.includes('debt') && `${usd(a.cardDebt)} of card debt, `}{!unknown.includes('cash') && `cash for ${a.runway} months of needs, `}{a.left >= 0 ? `${usd(a.left)} left over each month` : `${usd(-a.left)} overspent each month`}.</p><button className="link" onClick={() => open('basics')}>What this means</button></section>
  </>;
}

// For countries where a new app cannot connect to banks directly.
function Statement({ a, mine, place, status, upload, forget, busy }) {
  const file = <label className={`btn ${mine ? 'ghost' : ''}`} aria-disabled={!!busy}><input type="file" className="hide" accept=".csv,.txt,.tsv,text/csv,text/plain" disabled={!!busy} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) upload(f); }} />{mine ? 'Use a newer statement' : 'Open my statement'}</label>;
  return <section className="bank"><Paper /><div>{mine ? <><h2>This street is yours</h2><p>It comes from {a.count} transactions in your statement. {status.user ? 'Only the totals and company names are saved in your account, encrypted.' : 'Nothing was saved, so it goes away when you close or reload this page.'}</p></>
    : <><h2>Want to see your own street?</h2><p>On your bank’s website in {place.name}, download about three months of transactions as a CSV file, then open it here. The file is read on this device and never uploaded. {status.accounts && (status.user ? 'We save only totals and the names of well-known companies.' : 'Sign in first if you want to keep the result.')}</p></>}</div>
    <div className="row">{file}{mine && <button className="btn ghost" disabled={!!busy} onClick={forget}>Delete my results</button>}</div></section>;
}

function Play({ a, setGame, progress }) {
  return <><Head mood="happy"><h1>Pick a game</h1><p>It is all pretend money, so go ahead and make mistakes. That is how you learn.</p></Head>
    <div className="games">
      <button className="poster shop" onClick={() => setGame('shop')}><span><b>Run the Business</b>Set prices, hire staff and make a profit. Then sell shares in your shop.<small>{progress.shop ? `Your best: ${play(progress.shop)}` : 'Good first game. About 6 minutes'}</small></span></button>
      <button className="poster city" onClick={() => setGame('city')}><span><b>Stock City</b>News breaks. Guess what happens to share prices and watch the skyline change.<small>{progress.city ? `Your best: ${progress.city} of 8 stories` : 'About 6 minutes'}</small></span></button>
      <button className="poster drive" onClick={() => setGame('drive')}><span><b>Money Drive</b>A quick drive through debt, saving and scams.<small>{progress.drive ? `Your best: ${progress.drive} of 10` : 'About 4 minutes'}</small></span></button>
    </div></>;
}

// The same road as the street, winding past every stop.
const Road = ({ cls, xs }) => { const d = xs.map((x, i) => (i ? `C${xs[i - 1]} ${i * 10},${x} ${i * 10 - 5},${x} ${i * 10 + 5}` : `M${x} 5`)).join(''); return <svg className={`road ${cls}`} viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true"><path d={d} /><path d={d} /></svg>; };

function Learn({ a, lesson, setLesson, progress, finish, setGame }) {
  const all = useMemo(() => buildLessons(a), [a]);
  const l = all.find((x) => x.id === lesson); const n = all.filter((x) => progress.lessons[x.id]).length; const now = all.find((x) => !progress.lessons[x.id]);
  if (l) return <Lesson key={l.id} {...{ l, a, setGame }} back={() => setLesson(null)} done={() => finish(l.id)} next={all[all.indexOf(l) + 1]} open={(id) => { setLesson(id); scrollTo(0, 0); }} />;
  return <div className="learn"><Head mood={n === all.length ? 'happy' : 'hi'}><h1>{n === all.length ? 'You did it!' : n ? 'Nice work, keep going' : 'Your path to the stock market'}</h1><p>{n === all.length ? 'Every lesson is done. Replay any of them, or try a game.' : `Seven short lessons with something to try in each. ${n ? `${n} done, ${all.length - n} to go.` : 'Follow the path or jump to any stop.'}`}</p></Head>
    <div className="route"><Road cls="wide" xs={[0, 13, 24, 30, 24, 13, 0]} /><Road cls="narrow" xs={[0, 9, 0, 9, 0, 9, 0]} /><ol className="path">{all.map((x, i) => { const d = progress.lessons[x.id]; return <li key={x.id}><button className={d ? 'done' : x === now ? 'now' : ''} onClick={() => { setLesson(x.id); scrollTo(0, 0); }}><i>{d ? <Icon name="check" size={36} /> : i + 1}</i><Spot id={x.id} /><span><b>{x.title}</b><small>{d ? 'Done' : x === now ? `Start here. ${x.time}` : x.time}</small></span></button></li>; })}</ol></div></div>;
}

function ReceiptLab({ a }) {
  const list = a.companies.length ? a.companies : [{ name: 'Coffee chain', type: 'cafe', monthly: 40 * region().scale }, { name: 'Grocery chain', type: 'grocery', monthly: 300 * region().scale }, { name: 'Streaming service', type: 'streaming', monthly: 15 * region().scale }];
  const [n, setN] = useState(list[0].name); const c = list.find((x) => x.name === n);
  return <section className="lab"><h2>Follow your money</h2><div className="row">{list.map((x) => <button key={x.name} aria-pressed={x.name === n} className={`btn small ${x.name === n ? '' : 'ghost'}`} onClick={() => setN(x.name)}>{x.name}</button>)}</div><Receipt type={c.type} amount={Math.max(1, c.monthly)} /></section>;
}

function Lesson({ l, a, back, done, next, open, setGame }) {
  const [step, setStep] = useState(0); const [pick, setPick] = useState({}); const top = useRef(null); const moved = useRef(false);
  const lab = { slice: () => <SliceLab company={a.companies[0]} />, receipt: () => <ReceiptLab a={a} />, price: () => <PriceLab />, exchange: () => <ExchangeLab />, detective: () => <Detective />, spread: () => <SpreadLab /> }[l.lab];
  // One idea per screen: read, try, grow, answer, celebrate.
  const steps = [...l.pages.map((p) => ['read', p]), ...(lab ? [['try']] : []), ...(l.calculator ? [['grow']] : []), ...l.quiz.map((q, i) => ['quiz', q, i]), ['end']];
  const [kind, data, qi] = steps[step]; const right = kind === 'quiz' && pick[qi] === data[2];
  useEffect(() => { if (kind === 'end') done(); if (moved.current) { scrollTo(0, 0); top.current?.focus({ preventScroll: true }); } moved.current = true; }, [step]); // eslint-disable-line
  return <article className="lesson"><header><button className="link" onClick={back}>Leave lesson</button><div className="meter" role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={steps.length - 1} aria-valuenow={step}><i style={{ width: `${Math.max(4, (step / (steps.length - 1)) * 100)}%` }} /></div></header>
    <div className="step" key={step} ref={top} tabIndex={-1}>
      {kind === 'read' && <>{step === 0 && <p className="fine">{l.title}</p>}<h1>{data[0]}</h1><p className="read">{data[1]}</p>{data[2] && <Says>{data[2]}</Says>}</>}
      {kind === 'try' && <><h1>Your turn to try</h1>{lab()}</>}
      {kind === 'grow' && <><h1>What time can do</h1><GrowthChart suggested={a.left > 0 ? a.left / 2 : null} /></>}
      {kind === 'quiz' && <fieldset><legend><h1>{data[0]}</h1></legend>{data[1].map((o, k) => <button key={o} aria-pressed={pick[qi] === k} className={pick[qi] === k ? (k === data[2] ? 'yes' : 'no') : ''} onClick={() => setPick({ ...pick, [qi]: k })}>{o}</button>)}
        <div role="status">{pick[qi] != null && <Says mood={right ? 'happy' : 'think'}>{right ? <><b>That’s right!</b> {data[3]}</> : <><b>Not quite.</b> Have another go, there is no penalty.</>}</Says>}</div></fieldset>}
      {kind === 'end' && <div className="finish"><Penny mood="happy" size={180} /><h1>Lesson complete!</h1><p className="read">You finished “{l.title}”.</p><div className="row">{next ? <button className="btn" onClick={() => open(next.id)}>Next: {next.title}</button> : <button className="btn" onClick={back}>Back to my path</button>}{l.game && <button className="btn ghost" onClick={() => setGame(l.game[0])}>Practise in {l.game[1]}</button>}</div></div>}
    </div>
    {kind !== 'end' && <div className="steps">{step > 0 ? <button className="btn ghost" onClick={() => setStep(step - 1)}>Back</button> : <span />}<button className="btn" disabled={kind === 'quiz' && !right} onClick={() => setStep(step + 1)}>{kind === 'quiz' && !right ? 'Pick the right answer' : 'Next'}</button></div>}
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
  if (status.ai && !consent) return <section className="consent"><Head><h1>Hi, I’m Penny</h1><p>I’m an AI coach. Ask me anything about businesses, shares and markets.</p></Head><h2>What I get to see</h2><p>To answer with your numbers in mind, the app sends an AI service:</p>
    <ul><li>Your messages</li><li>The well-known companies you buy from, with a monthly total for each</li><li>Rounded monthly totals, such as income and card debt</li></ul><p>It never sends your name, bank, account numbers, other shops or single transactions. Please leave those out of your messages too.</p><button className="btn" onClick={() => setConsent(true)}>I agree, let’s chat</button></section>;
  return <section className="coach"><Head><h1>Ask Penny</h1><p>What would you like to know about businesses, shares and markets?</p></Head>{status.ai && <p className="fine">Penny is an AI and can be wrong. This is not financial advice.</p>}{!status.ai && <p className="notice">{signIn ? <>These are built-in tips. <button className="link" onClick={signIn}>Sign in to chat with the AI</button></> : 'The AI model is not connected here, so these are built-in tips based on your numbers.'}</p>}
    <div className="log" aria-live="polite">{!log.length && <p><b>You could start with one of these.</b></p>}{log.map((m, i) => (m.role === 'user' ? <p key={i} className="user">{m.content}</p> : <div key={i} className="says"><Penny size={52} /><p className="bubble assistant">{m.content}</p></div>))}{busy && <div className="says"><Penny mood="think" size={52} /><p className="bubble">Thinking</p></div>}<span ref={end} /></div>
    {!log.length && <div className="row">{[a.companies[0] ? `How does ${a.companies[0].name} make money?` : 'How does a supermarket make money?', 'Why can a share fall after good news?', 'What is an index fund?'].map((q) => <button key={q} className="btn ghost small" onClick={() => send(q)}>{q}</button>)}</div>}
    {err && <p className="alert" role="alert">{err}</p>}
    <form onSubmit={(e) => { e.preventDefault(); send(text); }}><input aria-label="Your question" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask Penny a question" /><button className="btn" disabled={busy || !text.trim()}>Ask</button></form></section>;
}

createRoot(document.getElementById('root')).render(<App />);
