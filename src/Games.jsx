import { useEffect, useMemo, useRef, useState } from 'react';
import { applyOption, buildDecisions, startMoney } from '../shared/decisions.js';
import { profitShare, TYPES } from '../shared/business.js';
import { applyReturns, direction, makeSeason, SLOTS, trade, worth } from '../shared/exchange.js';
import { canList, explain, goPublic, newShop, runQuarter, sharePrice, SHARES, SHOPS, START } from '../shared/shop.js';
import { CityGame } from './games/city.js';
import { Penny } from './Friendly.jsx';
import { an, kept, nick } from '../shared/personal.js';
import { clue, districts, happenings, kept100, ownMix, shopChoices } from '../shared/play.js';
import { local, money as real, play as usd } from '../shared/region.js';
import { AHEAD, DriveGame } from './games/drive.js';
import { ShopGame } from './games/shop.js';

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
  <div className="cover" role="status">{state === 'loading' ? <><Penny size={100} />Building {name}</> : <p>This device could not start 3D graphics. Every idea here is also in Lessons.</p>}</div>
);

const NAMES = { index: 'Index fund' };
export function City({ a, me, best, focus, onExit, onDone, onAsk }) {
  const areas = useMemo(() => districts(a, me, focus), [a, focus]); const [chosen, setChosen] = useState(() => areas.slice(0, 3).map((d) => d.id)); // eslint-disable-line
  const types = useMemo(() => chosen.map((id) => areas.find((d) => d.id === id)), [chosen]); // eslint-disable-line
  const mix = useMemo(() => ownMix(a, types), [a, types]); const [log, setLog] = useState([]); const [top] = useState(best); const mine = a.source !== 'demo';
  const label = (s) => NAMES[s] || TYPES[types[SLOTS.indexOf(s)].id].label;
  const like = (s) => (s === 'index' ? 'hundreds of companies' : types[SLOTS.indexOf(s)].like ? `like ${nick({ name: types[SLOTS.indexOf(s)].like })}` : 'an everyday industry');
  const fresh = { cash: 10000, a: 0, b: 0, c: 0, index: 0 };
  const [run, setRun] = useState(0); const season = useMemo(() => makeSeason(types.map((t) => t.id), (Math.random() * 1e9) | 0), [run, types]);
  const [h, setH] = useState(fresh); const [q, setQ] = useState(0); const [phase, setPhase] = useState('intro'); const [guess, setGuess] = useState(null);
  const [right, setRight] = useState(0); const [lastRet, setLast] = useState(null); const [soldCrash, setSold] = useState(false); const [ix, setIx] = useState(10000);
  const labels = useRef({});
  const [ref, game, state] = use3D((c) => new CityGame(c, { calm: calm(), onLabels: (ls) => { for (const l of ls) { const e = labels.current[l.id]; if (e) { e.style.transform = `translate(${l.x}px,${l.y}px) translate(-50%,-100%)`; e.style.opacity = l.visible ? 1 : 0; } } } }), []);
  useEffect(() => { if (state === 'ready') game.current.setHoldings(h, 130); }, [h, state]); // eslint-disable-line
  const ev = season[Math.min(q, 7)]; const value = worth(h);
  const subject = ev.kind === 'company' ? label(ev.slot) : 'most shares';
  const touch = ev.kind === 'company' && a.companies.find((c) => c.name === types[SLOTS.indexOf(ev.slot)].like);
  const move = (s, n) => { const next = trade(h, s, n); if (n < 0 && season[q - 1]?.kind === 'crash') setSold(true); setH(next); };
  const answer = (g) => {
    const ok = g === direction(ev.returns[ev.slot]); if (ok) setRight(right + 1); setLog([...log, { slot: ev.slot, ok }]);
    setGuess({ g, ok }); setLast(ev.returns); setH(applyReturns(h, ev.returns)); setIx(ix * (1 + ev.returns.index)); setPhase('result'); game.current?.setMood(ev.kind === 'crash' ? 'crash' : ev.returns[ev.slot] < 0 ? 'bad' : 'good');
  };
  const next = () => { if (q >= 7) { setPhase('end'); onDone(right); } else { setQ(q + 1); setPhase('plan'); setGuess(null); } };
  const again = () => { setRun(run + 1); setH(fresh); setIx(10000); setQ(0); setRight(0); setLog([]); setLast(null); setSold(false); setPhase('plan'); game.current?.setMood('good'); };
  const inShares = value - h.cash;
  const fooled = SLOTS.map((s) => [s, log.filter((x) => x.slot === s && !x.ok).length]).filter(([, n]) => n).sort((x, y) => y[1] - x[1]);
  const hard = fooled.find(([s]) => s !== 'index')?.[0]; const hardType = hard && types[SLOTS.indexOf(hard)];
  return (
    <div className="game">
      <div className="view"><canvas ref={ref} aria-label="3D city. Each district is an industry. Towers show what your shares there are worth." /></div>
      {state === 'ready' && SLOTS.map((s) => <div key={s} className="tag" ref={(e) => { labels.current[s] = e; }}><b>{label(s)}</b>{usd(h[s])}{lastRet && phase === 'result' && <span className={lastRet[s] < 0 ? 'dn' : 'up'}> {lastRet[s] < 0 ? '▼' : '▲'} {pct(lastRet[s])}</span>}</div>)}
      <Cover state={state} name="Stock City" />
      <header className="hud"><button className="btn ghost" onClick={onExit}>Leave game</button>
        <dl><div><dt>Quarter</dt><dd>{q + 1} of 8</dd></div><div><dt>Cash</dt><dd>{usd(h.cash)}</dd></div><div><dt>Total</dt><dd>{usd(value)}</dd></div></dl></header>
      {state === 'ready' && phase === 'intro' && <div className="panel mid" role="dialog" aria-label="How to play"><div className="react"><Penny mood="hi" size={56} /><h2>Stock City</h2></div>
        <p>This city is built from {a.companies.length ? (a.source !== 'demo' ? 'your own spending' : 'the sample spending') : 'everyday spending'}. {areas.length > 3 ? 'Every district is an industry, next to an index fund that owns a little of everything.' : `Its districts are ${types.map((t) => TYPES[t.id].label.toLowerCase()).join(', ')}, plus an index fund that owns a little of everything.`}</p>
        {areas.length > 3 && <div><p><b>Pick your three districts.</b> A new pick replaces the oldest.</p><div className="row chips tight">{areas.map((d) => <button key={d.id} aria-pressed={chosen.includes(d.id)} className={`btn small ${chosen.includes(d.id) ? '' : 'ghost'}`} onClick={() => !chosen.includes(d.id) && setChosen([...chosen.slice(1), d.id])}>{d.like ? nick({ name: d.like }) : TYPES[d.id].label}</button>)}</div></div>}
        <p>Buy shares with {usd(10000)} of pretend money. Each quarter, news arrives. Predict what it does to share prices, then see why.</p>
        <p className="fine">All news and prices are invented and moves are exaggerated. They say nothing about any real company.{top > 0 && ` Your best so far is ${top} of 8 stories.`}</p><div className="row"><button className="btn" onClick={() => setPhase('plan')}>Enter the market</button>{mix && <button className="btn ghost" onClick={() => { setH(mix.mix); setPhase('plan'); }}>Start with {mine ? 'my' : 'the shopper’s'} real mix</button>}</div>
        {mix && <p className="fine">{mine ? 'Your' : 'The shopper’s'} real investments, scaled to {usd(10000)}: {[...SLOTS.filter((s) => mix.mix[s]).map((s) => `${Math.round(mix.mix[s] / 100)}% ${label(s).toLowerCase()}`), mix.mix.cash > 0 && `${Math.round(mix.mix.cash / 100)}% cash`].filter(Boolean).join(', ')}.{mix.out > 0 && ` ${mix.out} ${mix.out === 1 ? 'holding does' : 'holdings do'} not fit these districts and ${mix.out === 1 ? 'is' : 'are'} left out.`}</p>}</div>}
      {state === 'ready' && phase === 'plan' && <div className="panel side"><h2>{q ? 'Change anything?' : 'Choose what to own'}</h2>
        <ul className="trade">{SLOTS.map((s) => <li key={s}><span><b>{label(s)}</b><small>{like(s)}</small></span><button aria-label={`Sell ${usd(1000)} of ${label(s)}`} disabled={h[s] < 1} onClick={() => move(s, -1000)}>−</button><output>{usd(h[s])}</output><button aria-label={`Buy ${usd(1000)} of ${label(s)}`} disabled={h.cash < 1} onClick={() => move(s, 1000)}>+</button></li>)}</ul>
        <p className="fine">{usd(h.cash)} still in cash. Prices react to news within moments, so you choose before you know.</p>
        <button className="btn" onClick={() => setPhase('news')}>{inShares < 1 ? 'Watch from the side' : 'Open the market'}</button></div>}
      {phase === 'news' && <div className="panel side"><p className="when">Breaking news</p><h2>{local(ev.headline)}</h2><p><b>What happens to {subject.toLowerCase()} on the stock market?</b></p>{!me.level && <p className="you2"><b>Clue:</b> {clue(ev, types[SLOTS.indexOf(ev.slot)]?.id)}</p>}
        {[['up', 'Prices rise'], ['flat', 'Barely move'], ['down', 'Prices fall']].map(([g, t]) => <button key={g} className="btn ghost" onClick={() => answer(g)}>{t}</button>)}</div>}
      {phase === 'result' && <div className="panel side" role="status"><div className="react"><Penny mood={guess.ok ? 'happy' : 'think'} size={56} /><h2>{guess.ok ? 'You called it!' : 'Not this time'}</h2></div>
        <p className="big">{pct(lastRet[ev.slot])} <small>{ev.slot === 'index' ? 'index fund' : label(ev.slot).toLowerCase()}</small></p><p>{local(ev.why)}</p>{touch && <p className="you2">This one is close to home. You pay {nick(touch)} about {real(touch.monthly)} a month{h[ev.slot] > 1 ? `, and here you also own ${usd(h[ev.slot])} of this industry. One story, seen as a customer and as an owner.` : '. As a customer you might not notice. An owner would.'}</p>}
        <ul className="returns">{SLOTS.map((s) => <li key={s}>{label(s)}<b className={lastRet[s] < 0 ? 'dn' : 'up'}>{pct(lastRet[s])}</b></li>)}</ul>
        {ev.kind === 'crash' && inShares > 1 && <p><b>Next you can sell, hold or buy more.</b> Selling now turns a paper loss into a real one.</p>}
        <button className="btn" onClick={next}>{q >= 7 ? 'See my results' : 'Next quarter'}</button></div>}
      {phase === 'end' && <div className="panel mid" role="dialog" aria-label="Results"><Penny mood="happy" size={84} /><h2>You read {right} of 8 stories correctly</h2>
        <ul className="returns"><li>Your {usd(10000)} became<b>{usd(value)}</b></li><li>All of it in the index fund, untouched<b>{usd(ix)}</b></li></ul>
        <p>{value > ix ? 'You finished ahead of the index this time. Over many years, most professional pickers do not, so ask yourself how much was skill and how much was luck.' : 'The index fund finished ahead, without reading any news. Even most professionals struggle to beat it over many years.'}</p>
        {hardType && <p className="you2">{TYPES[hardType.id].label} fooled you most.{hardType.like && ` You know that business from ${nick({ name: hardType.like })}, so think about what it pays for and what makes people like you come back.`}</p>}{!fooled.length && <p className="you2">You read every story. {me.level === 2 ? 'Try districts you know less about next.' : 'Raise your level on Home to play without clues.'}</p>}
        {soldCrash && <p>You sold right after the crash, and the rebound came next. That is the most common expensive mistake in investing.</p>}
        <div className="row"><button className="btn" onClick={again}>Play new headlines</button><button className="btn ghost" onClick={() => onAsk(`In Stock City I read ${right} of 8 news stories correctly and turned ${usd(10000)} into ${usd(value)}. The index fund made ${usd(ix)}.${hardType ? ` News about ${TYPES[hardType.id].label.toLowerCase()} fooled me most.` : ''} What should I learn from that?`)}>Ask Penny</button></div></div>}
    </div>
  );
}

const Slide = ({ label, value, set, min, max, step = 1, show }) => <label className="range"><span>{label}<b>{show(value)}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(+e.target.value)} /></label>;
export function Business({ a, me, best, name: who, onExit, onDone, onAsk }) {
  const choices = useMemo(() => shopChoices(a, me), [a]); const [pick, setPick] = useState(0); const [record] = useState(best); const mine = choices[pick]; const type = mine?.type || 'cafe'; const t = SHOPS[type];
  const start = { ...START, price: t.price }; const [seed, setSeed] = useState(() => (Math.random() * 1e9) | 0);
  const [s, setS] = useState(() => newShop(type, seed, happenings(a, me, type, mine))); const [plan, setPlan] = useState(start); const [phase, setPhase] = useState('intro'); const [part, setPart] = useState(0.3);
  const own = who && who.length <= 12 && { cafe: 'Coffee', restaurant: 'Kitchen', clothing: 'Clothes', grocery: 'Market' }[type];
  const name = own ? `${who}’s ${own}` : { cafe: 'Corner & Co. Coffee', restaurant: 'The Daily Table', clothing: 'Thread & Co.', grocery: 'Fresh Corner Market' }[type];
  const [ref, game, state] = use3D((c) => new ShopGame(c, { type, name, calm: calm() }), [seed, type]);
  const set = (k) => (v) => setPlan({ ...plan, [k]: v });
  const money = (n) => usd(n, n % 1 ? 2 : 0);
  const go = () => { const n = runQuarter(s, plan); setS(n); setPhase('report'); game.current?.setBusy(n.last.demand / (t.base * n.stores ** 0.92 * 1.25)); };
  const next = () => {
    if (s.q >= 8) { setPhase('end'); onDone(s.listed ? s.price * SHARES * s.owned + s.cash * s.owned : s.cash); } else if (!s.listed && s.q >= 4 && canList(s)) setPhase('ipo'); else setPhase('plan');
  };
  const list = () => { setS(goPublic(s, part)); setPlan({ ...plan, staff: Math.min(8, plan.staff * 2) }); game.current?.openSecond(); setPhase('listed'); };
  const again = () => { const n = seed + 1; setSeed(n); setS(newShop(type, n, happenings(a, me, type, mine))); setPlan(start); setPhase('intro'); };
  const choose = (i) => { const c = choices[i]; setPick(i); setS(newShop(c.type, seed, happenings(a, me, c.type, c))); setPlan({ ...START, price: SHOPS[c.type].price }); };
  const now = phase === 'plan' && s.events[s.q]; const was = phase === 'report' && s.events[s.q - 1]; const k100 = kept100(s.history); const typical = profitShare(type);
  const r = s.last; const offer = r && sharePrice(r.profit, 15, r.sales); const top = r && Math.max(r.sales, 1);
  return (
    <div className="game">
      <div className="view"><canvas ref={ref} key={seed + type} aria-label="3D street with your shop. More customers walk in when the shop is popular." /></div>
      <Cover state={state} name="your street" />
      <header className="hud"><button className="btn ghost" onClick={onExit}>Leave game</button>
        <dl><div><dt>Quarter</dt><dd>{Math.min(8, s.q + (phase === 'plan' ? 1 : 0)) || 1} of 8</dd></div><div><dt>Cash</dt><dd>{usd(s.cash)}</dd></div>{s.listed && <div><dt>Share price</dt><dd>{usd(s.price, 2)}</dd></div>}</dl></header>
      {state === 'ready' && phase === 'intro' && <div className="panel mid" role="dialog" aria-label="How to play"><Penny mood="hi" size={84} /><h2>Run the Business</h2>
        <p>{mine ? `${a.source !== 'demo' ? 'You spend' : 'The sample account spends'} about ${real(mine.monthly)} a month at ${nick(mine)}. Now stand on the other side of the counter.` : 'You have been a customer. Now stand on the other side of the counter.'} This {t.name.toLowerCase()} is yours for eight quarters.</p>
        {choices.length > 1 && <div><p><b>Which one do you want to run?</b></p><div className="row chips">{choices.map((c, i) => <button key={c.type} aria-pressed={i === pick} className={`btn small ${i === pick ? '' : 'ghost'}`} onClick={() => i !== pick && choose(i)}>{SHOPS[c.type].name}, like {nick(c)}</button>)}</div></div>}
        <p>Set prices, quality, staff and advertising. Make a profit in your first year and you can sell shares on the stock market. {mine ? 'The customer in the yellow coat is you.' : ''}{record > 0 && ` Your best so far is ${usd(record)}.`}</p><button className="btn" onClick={() => setPhase('plan')}>Open the shop</button></div>}
      {state === 'ready' && phase === 'plan' && <div className="panel side"><h2>Plan quarter {s.q + 1}</h2>{now && <p className="you2"><b>{now.title}.</b> {now.text}</p>}
        <Slide label={`Price per ${t.unit}`} value={plan.price} set={set('price')} min={t.min} max={t.max} step={t.step} show={money} />
        <Slide label="Quality" value={plan.quality} set={set('quality')} min={1} max={5} show={(v) => ['Cheap', 'Basic', 'Good', 'Great', 'Finest'][v - 1]} />
        <Slide label="Staff" value={plan.staff} set={set('staff')} min={1} max={8} show={(v) => `${v}, up to ${(v * t.cap).toLocaleString('en-US')} ${t.unit}s`} />
        <Slide label="Advertising" value={plan.ads} set={set('ads')} min={0} max={10000} step={500} show={usd} />
        {s.listed && <p className="fine">Shareholders hope for about {usd(s.hoped)} profit.</p>}
        <button className="btn" onClick={go}>Run the quarter</button></div>}
      {phase === 'report' && <div className="panel side" role="status"><div className="react"><Penny mood={r.profit >= 0 ? 'happy' : 'think'} size={48} /><h2>{r.profit >= 0 ? `You made ${usd(r.profit)}!` : `You lost ${usd(-r.profit)}`}</h2></div>
        <ul className="pl">{[['Sales', r.sales, 1], [t.goods, -r.goods], ['Staff', -r.staff], ['Rent', -r.rent], ['Advertising', -r.ads], ['Profit', r.profit, 1]].map(([n, v, k]) => <li key={n} className={k ? 'sum' : ''}><span>{n}</span><b>{usd(v)}</b><i><u style={{ width: `${Math.min(100, (Math.abs(v) / top) * 100)}%`, background: k ? 'var(--c1)' : 'var(--c2)' }} /></i></li>)}</ul>
        <p className="fine">{r.sold.toLocaleString('en-US')} {t.unit}s sold{r.lost > 0 ? `, ${r.lost.toLocaleString('en-US')} customers turned away` : ''}.</p>{mine?.visits > 0 && <p className="fine">A regular who came as often as you go to {nick(mine)}, about {mine.visits} {mine.visits === 1 ? 'time' : 'times'} a month, would have paid you {usd(plan.price * mine.visits * 3)} this quarter.</p>}{was && <p className="fine">{was.title}: {[was.demand && `${Math.abs(Math.round((was.demand - 1) * 100))}% ${was.demand > 1 ? 'more' : 'fewer'} customers wanted to buy`, was.cost && `supplies cost ${Math.round((was.cost - 1) * 100)}% more`].filter(Boolean).join(', and ')}.</p>}<p>{explain(s)}</p>
        {s.listed && s.oldPrice && <p><b>Shares moved from {usd(s.oldPrice, 2)} to {usd(s.price, 2)}.</b> {s.surprise > 0.05 ? local('You beat what shareholders hoped for, so buyers now pay more for each dollar you earn.') : s.surprise < -0.05 ? `Shareholders hoped for more${r.profit > 0 ? ', so even a profit can lower the price' : ''}.` : 'You did about what shareholders expected, and expected news is already in the price.'}</p>}
        <button className="btn" onClick={next}>{s.q >= 8 ? 'See my results' : 'Continue'}</button></div>}
      {phase === 'ipo' && <div className="panel side" role="dialog" aria-label="Go public"><h2>Sell shares to the public?</h2><p>Your company is split into 100,000 shares. Based on last quarter’s profit, buyers would pay about <b>{usd(offer, 2)}</b> each. This first sale is called an IPO.</p>
        <Slide label="Sell" value={part * 100} set={(v) => setPart(v / 100)} min={10} max={60} step={5} show={(v) => `${v}% of the company`} />
        <p>You get {usd(offer * SHARES * part)} to open a second shop. You keep {Math.round((1 - part) * 100)}%, and new owners will expect profit to grow.</p>
        <button className="btn" onClick={list}>Go public</button><button className="btn ghost" onClick={() => setPhase('plan')}>Stay private for now</button></div>}
      {phase === 'listed' && <div className="panel side"><h2>You are on the stock market</h2><p>You raised {usd(s.raised)} and the shop next door is yours. Your {Math.round(s.owned * 100)}% is worth {usd(s.price * SHARES * s.owned)}.</p><p>From now on the price follows your profit and, just as much, what people hoped for. You will need more staff for two shops.</p><button className="btn" onClick={() => setPhase('plan')}>Run both shops</button></div>}
      {phase === 'end' && <div className="panel mid" role="dialog" aria-label="Results"><Penny mood="happy" size={84} /><h2>{s.listed ? `Your shares went from ${usd(s.first, 2)} to ${usd(s.price, 2)}` : `You finished with ${usd(s.cash)} in cash`}</h2>
        <ul className="quarters">{s.history.map((x, i) => <li key={i} title={`Quarter ${i + 1}: ${usd(x.profit)}`}><b>{usd(x.profit)}</b><i style={{ height: `${Math.max(3, (Math.abs(x.profit) / Math.max(...s.history.map((y) => Math.abs(y.profit)), 1)) * 70)}px`, background: x.profit < 0 ? '#b03a2e' : 'var(--c1)' }} />Q{i + 1}</li>)}</ul>
        <p>{s.listed ? `A share is a slice of a business like this one. You own ${Math.round(s.owned * 100)}% and strangers own the rest, and all of you depend on the next quarter’s profit.` : 'You never listed. Many good businesses stay private. Selling shares brings in money to grow, but also new owners to answer to.'}</p>
        {k100 !== null && <p className="you2">{k100 >= 0 ? `You kept about ${real(k100)} of every ${real(100)} in sales, before tax.` : `You lost about ${real(-k100)} on every ${real(100)} in sales.`} {an(TYPES[type].noun).replace(/^a/, 'A')} typically keeps about {real(typical)} after tax.{mine && ` That is about ${real(kept(mine), kept(mine) < 10 ? 2 : 0)} of the ${real(mine.monthly)} a month you pay ${nick(mine)}.`}</p>}
        <div className="row"><button className="btn" onClick={again}>Start again</button><button className="btn ghost" onClick={() => onAsk(`I ran a ${t.name.toLowerCase()} in Run the Business. ${s.listed ? `My share price went from ${usd(s.first, 2)} to ${usd(s.price, 2)}.` : `I stayed private and ended with ${usd(s.cash)}.`} How is this similar to ${mine ? nick(mine) : 'a real company'}?`)}>Ask Penny</button></div></div>}
    </div>
  );
}

export function Drive({ a, me, best, onExit, onDone, onAsk }) {
  const begin = useMemo(() => startMoney(a), [a]);
  const [run, setRun] = useState(0); const [top] = useState(best); const [missed, setMissed] = useState([]);
  // Someone who has driven before starts on the other questions.
  const decisions = useMemo(() => buildDecisions(a, me, run + (top ? 1 : 0)), [a, run]); // eslint-disable-line
  const [s, setS] = useState(begin); const [i, setI] = useState(0);
  const [phase, setPhase] = useState('intro'); const [lane, setLane] = useState(1); const [last, setLast] = useState(null); const [paused, setPaused] = useState(false);
  const cb = useRef({});
  cb.current = {
    gate: (k, l) => { const o = decisions[k].options[l]; setS((v) => applyOption(v, o)); setLast({ o, d: decisions[k] }); if (!o.best) setMissed((m) => [...m, decisions[k]]); setPhase('explain'); },
    end: () => setPhase('end'),
  };
  const bar = useRef(null);
  const [ref, game, state] = use3D((c) => new DriveGame(c, decisions, { onGate: (...x) => cb.current.gate(...x), onEnd: () => cb.current.end(), onProgress: (m) => { if (bar.current) bar.current.style.transform = `scaleX(${Math.max(0, 1 - m / AHEAD)})`; } }), [run]);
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
      {state === 'ready' && phase === 'intro' && <div className="panel mid" role="dialog" aria-label="How to play"><Penny mood="hi" size={84} /><h2>Money Drive</h2><p>Ten money choices wait along this road. Steer into the lane of your answer before you reach the sign. {a.source !== 'demo' ? 'You start with your own cash and card debt as far as we know them, and the choices use your own spending.' : 'You start with the sample shopper’s cash and card debt.'}</p>
        <p>Use the arrow keys, press 1, 2 or 3, or tap an answer.{top > 0 && ` Your best so far is ${top} of 10.`}</p><button className="btn" onClick={drive}>Start driving</button></div>}
      {phase === 'drive' && d && <div className="ask"><div className="ask-top"><h2><small>{i + 1} of 10</small>{d.q}</h2><button className="btn ghost small" onClick={pause}>{paused ? 'Keep driving' : 'Pause to think'}</button></div>
        <div className="lanes">{d.options.map((o, k) => <button key={o.label} aria-pressed={lane === k} onClick={() => steer(k)}><i>{k + 1}</i>{o.label}</button>)}</div><div className="dist"><span ref={bar} /></div></div>}
      {phase === 'explain' && last && <div className="panel low" role="status"><div className="react"><Penny mood={last.o.best ? 'happy' : 'think'} size={56} /><h2>{last.o.best ? 'Smart move!' : 'There was a stronger choice'}</h2></div>
        <p><b>You chose:</b> {last.o.label}.{!last.o.best && <> <b>Stronger:</b> {last.d.options.find((o) => o.best).label}.</>}</p><p>{last.d.why}</p><button className="btn" autoFocus onClick={cont}>{i === 9 ? 'Finish the drive' : 'Keep driving'}</button></div>}
      {phase === 'end' && <div className="panel mid" role="dialog" aria-label="Results"><Penny mood="happy" size={84} /><h2>{s.good} of 10 strong choices</h2><p>You arrive with {usd(s.cash)} in cash, {usd(s.invested)} invested and {usd(s.debt)} of debt. That makes you worth {usd(net)}, starting from {usd(begin.cash - begin.debt)}.</p>
        <p>{s.debt > begin.debt + 200 ? 'Debt did most of the damage. Each small balance looked harmless on its own.' : 'You kept debt low, which leaves more of every payday for you.'}</p>
        {missed.length > 0 && <div className="you2"><b>Worth another look</b><ul>{missed.slice(0, 3).map((d) => <li key={d.q}>{d.q}<small>Stronger: {d.options.find((o) => o.best).label}</small></li>)}</ul></div>}
        <div className="row"><button className="btn" onClick={() => { setS(begin); setI(0); setLane(1); setLast(null); setMissed([]); setPhase('intro'); setRun(run + 1); }}>New questions</button><button className="btn ghost" onClick={() => onAsk(`In Money Drive I made ${s.good} of 10 strong choices and ended with ${usd(s.debt)} of debt. What should I practise?`)}>Ask Penny</button></div></div>}
    </div>
  );
}
