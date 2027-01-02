import { useEffect, useMemo, useRef, useState } from 'react';
import { guide, notices } from '../shared/agent.js';
import { GAMES, makePlan, planDone } from '../shared/agent-tools.js';
import { profitShare } from '../shared/business.js';
import { nick } from '../shared/personal.js';
import { money, region } from '../shared/region.js';
import { askCoach } from './api.js';
import { Head, Icon, Penny } from './Friendly.jsx';
import { buildLessons } from './lessons.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// One conversation for the whole app, so it carries on from page to page.
export function useAgent({ a, status, progress, me, tune, at, who }) {
  const [log, setLog] = useState([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [consent, setConsent] = useState(false); const [waiting, setWaiting] = useState(''); const turn = useRef(0);
  const reset = () => { turn.current++; setLog([]); setBusy(false); setErr(''); setWaiting(''); };
  // Someone else's chat never stays on screen after signing in or out.
  useEffect(() => { reset(); setConsent(false); }, [who]);
  useEffect(reset, [a?.region, a?.source]);
  const ai = Boolean(status?.ai);
  const send = async (text, agreed = consent) => {
    const q = text.trim().slice(0, 1000); if (!q || busy) return;
    if (ai && !agreed) { setWaiting(q); return; }
    const mine = ++turn.current; const talk = [...log, { role: 'user', content: q }]; setLog(talk); setErr(''); setWaiting(''); setBusy(true);
    try {
      const r = ai ? await askCoach(a, talk.slice(-9).map(({ role, content }) => ({ role, content: content.slice(0, 1500) })), progress, at || undefined)
        : await new Promise((ok) => setTimeout(() => ok(guide(a, progress, q, at)), calm() ? 0 : 450));
      if (mine !== turn.current) return;
      const set = Object.fromEntries(Object.entries(r.set || {}).filter(([k, v]) => me[k] !== v));
      const undo = Object.keys(set).length ? { level: me.level ?? 0, star: me.star || a.companies[0]?.name } : null;
      if (undo) tune(set);
      setLog([...talk, { role: 'assistant', content: r.answer, steps: r.steps || [], cards: r.cards || [], next: r.next || [], undo: undo && Object.fromEntries(Object.keys(set).map((k) => [k, undo[k]])) }]);
    } catch (e) { if (mine === turn.current) { setErr(e.message); setLog(log); setWaiting(q); } } finally { if (mine === turn.current) setBusy(false); }
  };
  const undo = (i) => { tune(log[i].undo); setLog(log.map((m, k) => (k === i ? { ...m, undo: null, undone: true } : m))); };
  return { log, busy, err, ai, consent, waiting, send, undo, reset, agree: () => { setConsent(true); if (waiting) send(waiting, true); } };
}

function Bars({ card }) {
  const max = Math.max(...card.rows.map((r) => r[1]), 1);
  return <figure className="card bars"><figcaption>{card.title}</figcaption><ul>{card.rows.map(([n, v, t, hot]) => <li key={n}><span>{n}</span><b>{t}</b><i><u className={hot ? 'hot' : ''} style={{ width: `${Math.max(1.5, (v / max) * 100)}%` }} /></i></li>)}</ul>{card.note && <small>{card.note}</small>}</figure>;
}
const Checks = ({ card }) => <div className="card checks"><b>{card.title}</b><ul>{card.rows.map(([n, ok, t]) => <li key={n}><i className={ok ? 'ok' : ok === false ? 'no' : ''}>{ok ? <Icon name="check" size={18} /> : ok === false ? '!' : '?'}</i><span><b>{n}</b>{t}</span></li>)}</ul></div>;

function Quiz({ topic, a, me, mark }) {
  const [q] = useState(() => { const all = buildLessons(a, me).find((l) => l.id === topic).quiz; return all.find((x) => me.missed?.includes(x[4])) || all[Math.floor(Math.random() * all.length)]; });
  const [pick, setPick] = useState(null); const tried = useRef(false); const right = pick === q[2];
  const choose = (k) => { if (right) return; if (!tried.current) { tried.current = true; mark(q[4], k === q[2]); } setPick(k); };
  return <fieldset className="card quiz"><legend>{q[0]}</legend>{q[1].map((o, k) => <button key={o} aria-pressed={pick === k} className={pick === k ? (right ? 'yes' : 'no') : ''} onClick={() => choose(k)}>{o}</button>)}<p role="status">{pick !== null && (right ? <><b>That’s right!</b> {q[3]}</> : <><b>Not quite.</b> Have another go.</>)}</p></fieldset>;
}

const Plan = ({ rows, a, progress, run }) => <ol className="plan">{rows.map((s, i) => { const ok = planDone(s.id, progress, a); return <li key={s.id} className={ok ? 'ok' : ''}><button onClick={() => run(s.id)}><i>{ok ? <Icon name="check" size={20} /> : i + 1}</i><span><b>{s.text}</b><small>{ok ? 'Done' : s.why}</small></span></button></li>; })}</ol>;

function Card({ card, a, me, mark, run, progress }) {
  if (card.kind === 'bars') return <Bars card={card} />;
  if (card.kind === 'checks') return <Checks card={card} />;
  if (card.kind === 'quiz') return <Quiz topic={card.topic} {...{ a, me, mark }} />;
  if (card.kind === 'plan') return card.rows.length ? <div className="card"><Plan rows={card.rows} {...{ a, progress, run }} /></div> : null;
  const [kind, x] = card.go.split(':'); const l = kind === 'lesson' && buildLessons(a, me).find((y) => y.id === x);
  return <button className="btn small go" onClick={() => run(card.go)}>{l ? `Open “${l.title}”` : `Play ${GAMES[x]}`}</button>;
}

function Chat({ agent, a, me, mark, run, progress, signIn, children }) {
  const [text, setText] = useState(''); const end = useRef(null); const { log, busy, err, ai } = agent; const last = log.length - 1;
  // A new answer is shown from its first line, however long it is.
  useEffect(() => { const turns = end.current?.parentElement.querySelectorAll('.turn'); const at = busy ? end.current : log.length ? turns?.[turns.length - 1] : null; at?.scrollIntoView({ block: busy ? 'nearest' : 'start', behavior: calm() ? 'auto' : 'smooth' }); }, [log.length, busy]);
  const go = (q) => { setText(''); agent.send(q); };
  if (ai && !agent.consent) return <section className="consent">{agent.waiting && <p className="asked">You asked: <b>{agent.waiting}</b></p>}<h2>Before we start: what I get to see</h2><p>To answer with your numbers in mind, the app sends an AI service:</p>
    <ul><li>Your messages, and which lesson you are on</li><li>The well-known companies you buy from, with a monthly total for each</li><li>Rounded monthly totals, such as income, cash and card debt</li><li>What you own in investment accounts, with rounded values, if you connected one</li><li>Your level, goal, favourite company, lessons, the topics you found hard and which games you played</li></ul><p>It never sends your name, bank, account numbers, other shops or single transactions. Please leave those out of your messages too.</p><p>I can open things here and change your lesson settings. I can’t move money or trade.</p><button className="btn" onClick={agent.agree}>I agree, let’s go</button></section>;
  return <div className="chat">{!log.length && !busy && children}
    <div className="log" aria-live="polite">{log.map((m, i) => (m.role === 'user' ? <p key={i} className="user">{m.content}</p> : <div key={i} className="turn">
      {m.steps.length > 0 && <ul className="did" aria-label="What Penny did">{m.steps.map((s) => <li key={s}><Icon name="check" size={16} />{s}</li>)}{m.undo && <li><button className="link" onClick={() => agent.undo(i)}>Undo</button></li>}{m.undone && <li>Changed back</li>}</ul>}
      <div className="says"><Penny size={46} /><p className="bubble assistant">{m.content}</p></div>
      {m.cards.map((c, k) => <Card key={k} card={c} {...{ a, me, mark, run, progress }} />)}
      {i === last && !busy && m.next.length > 0 && <div className="next" aria-label="You could ask next">{m.next.map((q) => <button key={q} onClick={() => go(q)}>{q}</button>)}</div>}</div>))}
      {busy && <div className="says"><Penny mood="think" size={46} /><p className="bubble work">{ai ? 'Looking into it' : 'Checking your companies'}<i /><i /><i /></p></div>}<span ref={end} /></div>
    {err && <p className="alert" role="alert">{err} <button className="link" onClick={() => agent.send(agent.waiting)}>Try again</button></p>}
    <form onSubmit={(e) => { e.preventDefault(); go(text); }}><input aria-label="Ask Penny or give Penny a job" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask me, or give me a job" /><button className="btn" disabled={busy || !text.trim()}>Send</button></form>
    <p className="fine tail">{ai ? 'Penny is an AI and can be wrong. This is not financial advice.' : <>Penny is using built-in answers, not AI. {signIn && <button className="link" onClick={signIn}>Sign in to use the AI</button>}</>}{log.length > 0 && <button className="link" onClick={agent.reset}>Start a new chat</button>}</p></div>;
}

function jobs(a, me) {
  const by = [...a.companies].sort((x, y) => profitShare(y.type) - profitShare(x.type)); const star = a.companies.find((c) => c.name === me.star) || a.companies[0]; const amount = money(Math.max(10 * region().scale, Math.round((a.left > 0 ? a.left / 4 : 100 * region().scale) / region().scale / 10) * 10 * region().scale));
  return [star && ['Open up a company', `How does ${nick(star)} make money?`], by.length > 1 && by[0].type !== by.at(-1).type && ['Compare two', `Compare ${nick(by[0])} and ${nick(by.at(-1))}`], ['See what time can do', `What if I invest ${amount} a month for 20 years?`], ['Test me', 'Quiz me'], a.own?.holdings.length > 0 && ['See what you own', 'What do I already own?'], ['Check my basics', 'Am I ready to invest?'], ['Plan my learning', 'What should I do next?']].filter(Boolean);
}

export function AgentPage(p) {
  const { a, me, name, agent, progress } = p; const mine = a.source !== 'demo'; const n = a.companies.length;
  return <section className="coach"><Head><h1>{name ? `Hi ${name}, what shall we do?` : 'Hi, I’m Penny. What shall we do?'}</h1><p>{n ? `I’ve looked through the ${n} ${n === 1 ? 'company' : 'companies'} ${mine ? 'you pay' : 'our sample shopper pays'}. Ask me anything, or give me a job.` : 'Ask me about businesses, shares and markets, or give me a job.'}</p></Head>
    <Chat {...p}><div className="jobs">{jobs(a, me).map(([t, q]) => <button key={t} onClick={() => agent.send(q)}><b>{t}</b><small>{q}</small></button>)}</div><Noticed {...{ a, progress }} send={agent.send} /></Chat></section>;
}

const Noticed = ({ a, progress, send }) => { const list = notices(a, progress); return list.length > 0 && <div className="noticed"><h2>I noticed</h2><ul>{list.map((x) => <li key={x.text}><p>{x.text}</p><button className="link" onClick={() => send(x.ask)}>{x.ask}</button></li>)}</ul></div>; };

// Today's plan stays the same all day, so finished steps can be ticked off.
function useToday(a, progress) {
  const day = new Date().toDateString(); const key = 'moneyscape-plan';
  const make = () => makePlan(a, progress);
  const [rows, setRows] = useState(() => { try { const s = JSON.parse(localStorage.getItem(key)); if (s?.day === day && Array.isArray(s.rows) && s.rows.length && s.rows.every((r) => typeof r?.id === 'string' && typeof r.text === 'string' && typeof r.why === 'string')) return s.rows; } catch { /* private mode or nothing saved */ } return make(); });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify({ day, rows })); } catch { /* private mode */ } }, [rows, day]);
  return [rows, () => setRows(make())];
}

// Penny's corner of the home page: a plan for today, what Penny noticed, and a box to ask for anything.
export function Desk({ a, progress, run, send, name }) {
  const [rows, again] = useToday(a, progress); const [text, setText] = useState(''); const left = rows.filter((r) => !planDone(r.id, progress, a)).length; const more = useMemo(() => makePlan(a, progress).length > 0, [a, progress]);
  return <section className="desk"><div><header><Penny mood={left ? 'hi' : 'happy'} size={92} /><div><h2>{left ? `${name ? `${name}, here’s` : 'Here’s'} my plan for today` : 'That’s today’s plan done!'}</h2><p>{left ? 'I picked these from what you pay and what you’ve learned.' : more ? 'Come back tomorrow, or keep going.' : 'You’ve finished everything I have for you.'}</p></div></header>
    <Plan {...{ rows, a, progress, run }} />{!left && more && <button className="btn small" onClick={again}>Give me more</button>}</div>
    <div><Noticed {...{ a, progress, send }} /><form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { send(text); setText(''); } }}><label htmlFor="desk-ask">Ask me, or give me a job</label><div><input id="desk-ask" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder={a.companies[0] ? `Make ${nick(a.companies[0])} my favourite` : 'What is an index fund?'} /><button className="btn" disabled={!text.trim()}>Send</button></div></form></div></section>;
}

// The same chat in a side panel, from any page.
export function AgentPanel({ open, setOpen, inLesson, ...p }) {
  const box = useRef(null);
  useEffect(() => { const d = box.current; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <><button className={`ask-float ${inLesson ? 'always' : ''}`} onClick={() => setOpen(true)}><Penny size={40} />{inLesson ? 'Stuck? Ask Penny' : 'Ask Penny'}</button>
    <dialog ref={box} className="side-chat" aria-label="Penny" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === box.current) setOpen(false); }}>{open && <div><header><Penny size={48} /><h2>Penny</h2><button className="btn ghost small" onClick={() => setOpen(false)}>Close</button></header>
      <Chat {...p}><div className="jobs">{[...(inLesson ? [['Explain it', 'Can you explain this again?']] : []), ...jobs(p.a, p.me)].slice(0, 4).map(([t, q]) => <button key={t} onClick={() => p.agent.send(q)}><b>{t}</b><small>{q}</small></button>)}</div></Chat></div>}</dialog></>;
}
