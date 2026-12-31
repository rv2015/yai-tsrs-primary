import { useEffect, useMemo, useRef, useState } from 'react';
import { applyOption, buildDecisions } from '../shared/decisions.js';
import { ASSETS, INFLATION, makeScenario, normalizeMix, runFixed, stepYear, total } from '../shared/market.js';
import { CityGame } from './games/city.js';
import { DriveGame } from './games/drive.js';

const usd = (n) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const pct = (n) => `${n >= 0 ? '+' : ''}${Math.round(n * 100)}%`;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function use3D(make, deps) {
  const ref = useRef(null); const game = useRef(null); const [state, setState] = useState('loading');
  useEffect(() => {
    let dead = false;
    // Paint the loading screen first: building the scene takes a moment. Signs need the font.
    const id = setTimeout(async () => {
      try {
        await document.fonts?.load('800 60px "Mulish Variable"').catch(() => {});
        if (dead) return;
        game.current = make(ref.current);
        ref.current.__game = game.current;
        setState('ready');
      } catch (e) { console.error(e); setState('failed'); }
    }, 60);
    return () => { dead = true; clearTimeout(id); game.current?.dispose(); game.current = null; };
  }, deps); // eslint-disable-line
  return [ref, game, state];
}
const Cover = ({ state, name }) => state === 'ready' ? null : (
  <div className="cover" role="status">{state === 'loading' ? <><div className="spin" />Building {name}</> : <p>This device could not start 3D graphics. Every idea here is also in Learn.</p>}</div>
);

export function City({ a, onExit, onDone, onAsk }) {
  const yearly = Math.max(1200, Math.round((Math.max(0, a.left) * 12) / 2 / 100) * 100);
  const [run, setRun] = useState(0);
  const scenario = useMemo(() => makeScenario((Math.random() * 1e9) | 0), [run]);
  const [mix, setMix] = useState({ cash: 40, bonds: 20, index: 30, stock: 10 });
  const [hold, setHold] = useState(() => ({ cash: 0, bonds: 0, index: 0, stock: 0 }));
  const [year, setYear] = useState(0); const [paid, setPaid] = useState(0); const [news, setNews] = useState(null);
  const [phase, setPhase] = useState('intro'); const [sold, setSold] = useState(false);
  const labels = useRef({});
  const scale = (yearly * 10 * 1.7) / 50;
  const [ref, game, state] = use3D((c) => new CityGame(c, { calm: calm(), onLabels: (ls) => { for (const l of ls) { const e = labels.current[l.id]; if (e) { e.style.transform = `translate(${l.x}px,${l.y}px) translate(-50%,-100%)`; e.style.opacity = l.visible ? 1 : 0; } } } }), []);
  const parts = normalizeMix(mix);
  useEffect(() => {
    if (state !== 'ready') return;
    const plan = year ? hold : Object.fromEntries(ASSETS.map((x) => [x.id, yearly * parts[x.id]]));
    game.current.setHoldings(plan, scale);
  }, [hold, mix, state, year]); // eslint-disable-line

  const next = () => {
    const s = scenario[year];
    const h = stepYear(hold, mix, yearly, s.returns);
    const before = total(hold) + yearly;
    setHold(h); setYear(year + 1); setPaid(paid + yearly);
    setNews({ ...s, change: total(h) / before - 1 }); setPhase('news');
    game.current?.setMood(s.kind);
  };
  const goOn = (panic) => {
    if (panic) { setMix({ cash: 100, bonds: 0, index: 0, stock: 0 }); setSold(true); }
    if (year >= 10) { setPhase('end'); onDone(total(hold)); } else setPhase('plan');
  };
  const again = () => { setRun(run + 1); setHold({ cash: 0, bonds: 0, index: 0, stock: 0 }); setYear(0); setPaid(0); setNews(null); setSold(false); setPhase('plan'); game.current?.setMood('good'); };
  const worth = total(hold);
  const risky = parts.index + parts.stock;
  const end = phase === 'end' && {
    cash: runFixed(0, { cash: 1 }, yearly, scenario), mixed: runFixed(0, { bonds: 30, index: 70 }, yearly, scenario),
    kept: Array.from({ length: 10 }, (_, i) => yearly * (1 + INFLATION) ** (10 - i)).reduce((x, y) => x + y, 0),
  };

  return (
    <div className="game">
      <div className="view"><canvas ref={ref} aria-label="3D city. Each group of towers shows the value of one investment." /></div>
      {state === 'ready' && ASSETS.map((x) => <div key={x.id} className="tag" ref={(e) => { labels.current[x.id] = e; }}><b>{x.name}</b>{year ? usd(hold[x.id]) : `${Math.round(parts[x.id] * 100)}%`}</div>)}
      <Cover state={state} name="Market City" />
      <header className="hud"><button className="btn ghost" onClick={onExit}>Leave game</button>
        <dl><div><dt>Year</dt><dd>{Math.min(year + (phase === 'plan' ? 1 : 0), 10) || 1} of 10</dd></div><div><dt>Paid in</dt><dd>{usd(paid)}</dd></div><div><dt>Worth</dt><dd>{usd(worth)}</dd></div></dl></header>
      {state === 'ready' && phase === 'intro' && <div className="panel mid" role="dialog" aria-label="How to play"><h2>Market City</h2>
        <p>You invest {usd(yearly)} a year for ten years. {a.left > 0 ? 'That is about half of what you have left over now.' : 'That is a practice amount.'} Each district is one kind of investment, and its towers grow or shrink with its value.</p>
        <p>Markets here are simulated. At least one crash will come. Drag to look around.</p><button className="btn" onClick={() => setPhase('plan')}>Start building</button></div>}
      {state === 'ready' && phase === 'plan' && <div className="panel side"><h2>Year {year + 1}: choose your mix</h2>
        {ASSETS.map((x) => <label key={x.id} className="range"><span>{x.name}<b>{Math.round(parts[x.id] * 100)}%</b></span><input type="range" min="0" max="100" step="5" value={mix[x.id]} onChange={(e) => setMix({ ...mix, [x.id]: +e.target.value })} /><small>{x.blurb}</small></label>)}
        <button className="btn" onClick={next}>Invest {usd(yearly)} and run year {year + 1}</button></div>}
      {phase === 'news' && <div className={`panel side news ${news.kind}`} role="status"><p className="when">Year {year}</p><h2>{news.title}</h2><p>{news.text}</p>
        <p className="big">{pct(news.change)} <small>on your whole portfolio</small></p>
        <ul className="returns">{ASSETS.map((x) => <li key={x.id}>{x.name}<b>{pct(news.returns[x.id])}</b></li>)}</ul>
        {news.kind === 'crash' && risky > 0.05 ? <><p><b>What do you do?</b></p><button className="btn" onClick={() => goOn(false)}>Keep my plan</button><button className="btn ghost" onClick={() => goOn(true)}>Sell it all, move to savings</button></>
          : <button className="btn" onClick={() => goOn(false)}>{year >= 10 ? 'See my results' : 'Next year'}</button>}</div>}
      {end && <div className="panel mid" role="dialog" aria-label="Results"><h2>You built {usd(worth)}</h2><p>You paid in {usd(paid)}. Same ten years, other plans:</p>
        <ul className="returns"><li>Only savings<b>{usd(end.cash)}</b></li><li>70% index fund, 30% bonds, never changed<b>{usd(end.mixed)}</b></li><li>Needed just to keep up with 3% price rises<b>{usd(end.kept)}</b></li></ul>
        <p>{sold ? 'You sold during the crash. Compare your result with the plan that never changed: the rebound came the very next year.' : 'You kept your plan through the crash. That is the hardest skill in investing, and it is easier when emergency cash is set aside.'}</p>
        <p className="fine">Recovery is not always this quick in real life. This is practice, not a forecast.</p>
        <div className="row"><button className="btn" onClick={again}>Play a new ten years</button><button className="btn ghost" onClick={() => onAsk(`In the Market City game I turned ${usd(paid)} into ${usd(worth)}${sold ? ' and I sold during the crash' : ' and held through the crash'}. What should I learn from that?`)}>Ask the coach</button></div></div>}
    </div>
  );
}

export function Drive({ a, onExit, onDone, onAsk }) {
  const decisions = useMemo(() => buildDecisions(a), [a]);
  const begin = { cash: 500, debt: 300, invested: 0, good: 0 };
  const [run, setRun] = useState(0); const [s, setS] = useState(begin); const [i, setI] = useState(0);
  const [phase, setPhase] = useState('intro'); const [lane, setLane] = useState(1); const [last, setLast] = useState(null); const [paused, setPaused] = useState(false);
  const cb = useRef({});
  cb.current = {
    gate: (k, l) => { const o = decisions[k].options[l]; setS((v) => applyOption(v, o)); setLast({ o, d: decisions[k] }); setPhase('explain'); },
    end: () => setPhase('end'),
  };
  const bar = useRef(null);
  const [ref, game, state] = use3D((c) => new DriveGame(c, decisions, { onGate: (...x) => cb.current.gate(...x), onEnd: () => cb.current.end(), onProgress: (m) => { if (bar.current) bar.current.style.transform = `scaleX(${Math.max(0, 1 - m / 175)})`; } }), [run]);
  const steer = (l) => { const v = Math.max(0, Math.min(2, l)); setLane(v); game.current?.steer(v); };
  const pause = () => { setPaused(!paused); if (game.current) game.current.paused = !paused; };
  useEffect(() => {
    const key = (e) => {
      if (phase !== 'drive') return;
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) steer(lane - 1); else if (['ArrowRight', 'd', 'D'].includes(e.key)) steer(lane + 1);
      else if (['1', '2', '3'].includes(e.key)) steer(+e.key - 1); else return;
      e.preventDefault();
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  });
  useEffect(() => { if (phase === 'end') onDone(s.good); }, [phase]); // eslint-disable-line
  const drive = () => { setPhase('drive'); game.current.go(); };
  const cont = () => { setI(i + 1); setLast(null); drive(); };
  const net = s.cash + s.invested - s.debt;
  const d = decisions[i];
  return (
    <div className="game">
      <div className="view"><canvas ref={ref} key={run} aria-label="3D coast road. Steer into a lane to choose." /></div>
      <Cover state={state} name="Money Drive" />
      <header className="hud"><button className="btn ghost" onClick={onExit}>Leave game</button>
        <dl><div><dt>Cash</dt><dd>{usd(s.cash)}</dd></div><div><dt>Debt</dt><dd>{usd(s.debt)}</dd></div><div><dt>Invested</dt><dd>{usd(s.invested)}</dd></div></dl></header>
      {state === 'ready' && phase === 'intro' && <div className="panel mid" role="dialog" aria-label="How to play"><h2>Money Drive</h2><p>Ten money choices wait along this road. Steer into the lane of your answer before you reach the sign. {a.source === 'plaid' ? 'Several come from your own spending.' : 'Several use the sample account’s spending.'}</p>
        <p>Use the arrow keys, press 1, 2 or 3, or tap an answer.</p><button className="btn" onClick={drive}>Start driving</button></div>}
      {phase === 'drive' && d && <div className="ask"><div className="ask-top"><h2><small>{i + 1} of 10</small>{d.q}</h2><button className="btn ghost small" onClick={pause}>{paused ? 'Keep driving' : 'Pause to think'}</button></div>
        <div className="lanes">{d.options.map((o, k) => <button key={o.label} aria-pressed={lane === k} onClick={() => steer(k)}><i>{k + 1}</i>{o.label}</button>)}</div><div className="dist"><span ref={bar} /></div></div>}
      {phase === 'explain' && last && <div className="panel low" role="status"><h2>{last.o.best ? 'Smart move' : 'There was a stronger choice'}</h2>
        <p><b>You chose:</b> {last.o.label}.{!last.o.best && <> <b>Stronger:</b> {last.d.options.find((o) => o.best).label}.</>}</p><p>{last.d.why}</p><button className="btn" autoFocus onClick={cont}>{i === 9 ? 'Finish the drive' : 'Keep driving'}</button></div>}
      {phase === 'end' && <div className="panel mid" role="dialog" aria-label="Results"><h2>{s.good} of 10 strong choices</h2><p>You arrive with {usd(s.cash)} in cash, {usd(s.invested)} invested and {usd(s.debt)} of debt. That makes you worth {usd(net)}, starting from $200.</p>
        <p>{s.debt > 500 ? 'Debt did most of the damage. Each small balance looked harmless on its own.' : 'You kept debt low, which leaves more of every payday for you.'}</p>
        <div className="row"><button className="btn" onClick={() => { setS(begin); setI(0); setLane(1); setLast(null); setPhase('intro'); setRun(run + 1); }}>Drive again</button><button className="btn ghost" onClick={() => onAsk(`In Money Drive I made ${s.good} of 10 strong choices and ended with ${usd(s.debt)} of debt. What should I practise?`)}>Ask the coach</button></div></div>}
    </div>
  );
}
