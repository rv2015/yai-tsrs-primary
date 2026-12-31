import { useMemo, useState } from 'react';
import { profitShare, TYPES } from '../shared/business.js';
import { matchOrder, spread } from '../shared/market.js';

const usd = (n, d = 0) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const Slide = ({ label, value, set, min, max, step = 1, show }) => <label className="range"><span>{label}<b>{show(value)}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(+e.target.value)} /></label>;

export function Receipt({ type, amount }) {
  const t = TYPES[type];
  return <div className="receipt"><h3>Where {usd(amount)} goes</h3><ul>{t.split.map(([n, p]) => <li key={n} className={n === 'Profit' ? 'sum' : ''}><span>{n}</span><b>{usd((amount * p) / 100, amount * p < 1000 ? 2 : 0)}</b><i><u style={{ width: `${p}%`, background: n === 'Profit' ? 'var(--c2)' : 'var(--c1)' }} /></i></li>)}</ul>
    <p className="fine">A typical split for {t.label.toLowerCase()}, rounded for learning. Every real company is different.</p></div>;
}

export function SliceLab({ company }) {
  const [n, setN] = useState(50); const [profit, setProfit] = useState(200000);
  const mine = (profit * n) / 1000;
  return <section className="lab"><h2>Own a slice</h2><p>This made-up {company ? TYPES[company.type].noun : 'coffee chain'} is cut into 1,000 shares.</p>
    <div className="slices" role="img" aria-label={`You own ${n / 10}% of the company`}>{Array.from({ length: 100 }, (_, i) => <i key={i} className={i < n / 10 ? 'on' : ''} />)}</div>
    <Slide label="Shares you own" value={n} set={setN} min={10} max={1000} step={10} show={(v) => `${v}, or ${v / 10}%`} /><Slide label="Company profit this year" value={profit} set={setProfit} min={-100000} max={500000} step={10000} show={(v) => (v < 0 ? `-${usd(-v)}` : usd(v))} />
    <p className="answer">{mine >= 0 ? <>Your slice of the profit is <b>{usd(mine)}</b>. The company may pay some out, called a dividend, or keep it to grow.</> : <>The company lost money. You owe nothing, but your shares will probably be worth less.</>}</p></section>;
}

export function PriceLab() {
  const [eps, setEps] = useState(4); const [mood, setMood] = useState(15); const price = eps * mood;
  const feel = mood < 10 ? 'Gloomy' : mood < 18 ? 'Normal' : mood < 28 ? 'Hopeful' : 'Wildly excited';
  return <section className="lab"><h2>Share price lab</h2><p>A share price is roughly two things multiplied: the profit behind each share, and how much buyers will pay for each $1 of that profit.</p>
    <p className="price"><b>{usd(price, 2)}</b> per share</p>
    <Slide label="Yearly profit per share" value={eps} set={setEps} min={1} max={10} step={0.5} show={(v) => usd(v, 2)} /><Slide label="Buyers pay, per $1 of profit" value={mood} set={setMood} min={5} max={40} show={(v) => `${usd(v)}. ${feel}`} />
    <div className="row">{[['Profit up, price down', 5, 10], ['Same profit, more hope', 4, 25], ['Hope and profit both fall', 3, 8], ['Reset', 4, 15]].map(([l, e, m]) => <button key={l} className="btn ghost small" onClick={() => { setEps(e); setMood(m); }}>{l}</button>)}</div>
    <p className="answer">{eps > 4 && price < 60 ? 'Profit grew, yet the price fell from $60. Buyers expect less from the future.' : eps <= 4 && price > 60 ? 'Profit did not grow, yet the price rose from $60. That extra is hope, and hope can vanish quickly.' : 'That second number is called the price to earnings ratio, or P/E. A high one means high hopes.'}</p></section>;
}

const fresh = () => ({ last: 20, bids: [{ price: 19.9, size: 30 }, { price: 19.8, size: 40 }, { price: 19.7, size: 60 }, { price: 19.6, size: 80 }], asks: [{ price: 20.1, size: 30 }, { price: 20.2, size: 40 }, { price: 20.3, size: 60 }, { price: 20.4, size: 80 }] });
export function ExchangeLab() {
  const [book, setBook] = useState(fresh); const [log, setLog] = useState('The best buyer offers $19.90 and the best seller wants $20.10. Nobody agrees yet, so nothing trades.'); const [path, setPath] = useState([20]); const [n, setN] = useState(0);
  const px = (v) => usd(v, 2);
  const apply = (b, text) => { setBook(b); setLog(text); setPath((p) => [...p, b.last].slice(-24)); setN(n + 1); };
  const refill = (b) => { // other traders come back around the last price
    const key = (v) => Math.round(v * 10) / 10; const f = { ...b, bids: [...b.bids], asks: [...b.asks] };
    for (let i = 1; f.asks.length < 4; i++) { const p = key((f.asks.at(-1)?.price ?? Math.max(b.last, f.bids[0]?.price ?? 0)) + 0.1); f.asks.push({ price: p, size: 25 + ((i * 17 + n * 11) % 40) }); }
    for (let i = 1; f.bids.length < 4; i++) { const p = key((f.bids.at(-1)?.price ?? Math.min(b.last, f.asks[0].price)) - 0.1); f.bids.push({ price: p, size: 25 + ((i * 13 + n * 7) % 40) }); }
    return f;
  };
  const market = (side, size, who) => { const m = matchOrder(book, side, size); const avg = m.fills.reduce((x, f) => x + f.price * f.size, 0) / m.fills.reduce((x, f) => x + f.size, 0);
    apply(refill(m.book), who || `You ${side === 'buy' ? 'bought' : 'sold'} ${size} shares at an average of ${px(avg)}. ${m.fills.length > 1 ? 'Your order was bigger than the best offer, so it used up several prices and moved the market.' : 'The best offer was enough to fill you.'}`); };
  const limit = () => { const p = Math.round((book.asks[0].price - 0.1) * 10) / 10; const own = book.bids.find((b) => b.price === p)?.you; if (own) return setLog(`Your order at ${px(p)} is already waiting.`); const m = matchOrder(book, 'buy', 20, p); apply(m.book, `You said: 20 shares, but only at ${px(p)} or less. Your order waits in the queue until a seller agrees. It may never happen.`); };
  const lo = Math.min(...path) - 0.1; const hi = Math.max(...path) + 0.1;
  const big = Math.max(...book.bids.map((b) => b.size), ...book.asks.map((b) => b.size));
  const Row = (o, side) => <li key={`${side}${o.price}`} className={side}><b>{px(o.price)}</b><i><u style={{ width: `${(o.size / big) * 100}%` }} /></i><span>{o.size}{o.you ? ' (with yours)' : ''}</span></li>;
  return <section className="lab"><h2>Be the stock exchange</h2><p>Nobody sets a share price. It is simply the last price a buyer and a seller agreed on.</p>
    <div className="ex"><div><p className="price"><b>{px(book.last)}</b> last price</p><svg viewBox="0 0 300 90" role="img" aria-label={`Price moved from ${px(path[0])} to ${px(book.last)}`}><path d={path.map((v, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, path.length - 1)) * 290 + 5},${82 - ((v - lo) / (hi - lo)) * 74}`).join('')} /></svg>
      <div className="row"><button className="btn small" onClick={() => market('buy', 20)}>Buy 20 now</button><button className="btn small" onClick={() => market('sell', 20)}>Sell 20 now</button><button className="btn ghost small" onClick={limit}>Buy 20, name my price</button></div>
      <div className="row"><button className="btn ghost small" onClick={() => market('buy', 95, 'Good news! Buyers rushed in and took every cheap offer. Only higher prices were left, so the price climbed.')}>Good news arrives</button><button className="btn ghost small" onClick={() => market('sell', 95, 'Bad news. Sellers rushed for the exit and used up the best buyers. Only lower offers were left, so the price fell.')}>Bad news arrives</button></div></div>
      <div className="book"><h3>Sellers want</h3><ul>{[...book.asks].slice(0, 5).reverse().map((o) => Row(o, 'offer'))}</ul><h3>Buyers offer</h3><ul>{book.bids.slice(0, 5).map((o) => Row(o, 'bid'))}</ul></div></div>
    <p className="answer" role="status">{log}</p></section>;
}

const PAIRS = [
  { ask: 'Which business is in better shape?', a: ['Bean Street', { Sales: 900, Profit: 90, 'Sales growth': '4%', Debt: 100 }], b: ['Java Rocket', { Sales: 2000, Profit: -150, 'Sales growth': '30%', Debt: 1400 }], right: 0, why: 'Java Rocket is bigger and growing fast, but it loses money and owes a lot. It might work out one day. Today Bean Street stands on firmer ground.' },
  { ask: 'Which keeps more of every dollar it sells?', a: ['Huge Mart', { Sales: 5000, Profit: 100, 'Sales growth': '3%', Debt: 700 }], b: ['Studio Stream', { Sales: 800, Profit: 120, 'Sales growth': '9%', Debt: 200 }], right: 1, why: 'Studio Stream keeps 15 cents of each dollar. Huge Mart keeps 2. That share is called the profit margin.' },
  { ask: 'Which share is cheaper for what you get?', a: ['Thread & Co.', { 'Share price': '$20', 'Profit per share': '$1', 'Sales growth': '5%', Debt: 150 }], b: ['Runway', { 'Share price': '$90', 'Profit per share': '$9', 'Sales growth': '5%', Debt: 150 }], right: 1, why: 'At Runway you pay $10 for each $1 of yearly profit. At Thread & Co. you pay $20. A low share price alone tells you nothing.' },
];
export function Detective() {
  const [i, setI] = useState(0); const [pick, setPick] = useState(null); const p = PAIRS[i];
  const card = (side, k) => { const [n, d] = side; return <button key={n} className={pick === k ? (k === p.right ? 'yes' : 'no') : ''} onClick={() => setPick(k)}><b>{n}</b><dl>{Object.entries(d).map(([x, y]) => <div key={x}><dt>{x}</dt><dd>{typeof y === 'number' ? `${y < 0 ? '-' : ''}$${Math.abs(y).toLocaleString('en-US')}M` : y}</dd></div>)}</dl></button>; };
  return <section className="lab"><h2>Company detective, case {i + 1} of 3</h2><p>{p.ask} Both are invented. Tap one.</p><div className="cases">{card(p.a, 0)}{card(p.b, 1)}</div>
    <p className="answer" role="status">{pick == null ? 'Compare profit with sales, not just the biggest number.' : pick === p.right ? `Case solved. ${p.why}` : 'Look again. What is left after the bills are paid?'}</p>{pick === p.right && <button className="btn small" onClick={() => { setI((i + 1) % 3); setPick(null); }}>{i < 2 ? 'Next case' : 'Start over'}</button>}</section>;
}

export function SpreadLab() {
  const [n, setN] = useState(1); const [seed, setSeed] = useState(3);
  const all = useMemo(() => spread(n, seed), [n, seed]); const hi = 6000; const bins = 24; const count = Array(bins).fill(0); for (const v of all) count[Math.min(bins - 1, Math.floor((v / hi) * bins))]++;
  const top = Math.max(...count); const lost = Math.round((all.filter((v) => v < 1000).length / all.length) * 100); const awful = Math.round((all.filter((v) => v < 500).length / all.length) * 100);
  return <section className="lab"><h2>One company or many?</h2><p>Put $1,000 into similar companies for ten years. Here are 1,000 simulated futures.</p>
    <div className="row">{[1, 5, 20, 100].map((k) => <button key={k} aria-pressed={n === k} className={`btn small ${n === k ? '' : 'ghost'}`} onClick={() => setN(k)}>{k === 1 ? '1 company' : `${k} companies`}</button>)}<button className="link" onClick={() => setSeed(seed + 1)}>Try new futures</button></div>
    <div className="hist" role="img" aria-label={`${lost}% of futures ended below $1,000`}>{count.map((c, i) => <i key={i} title={`${usd((i * hi) / bins)}${i === bins - 1 ? ' or more' : ` to ${usd(((i + 1) * hi) / bins)}`}: ${c} of 1,000 futures`} style={{ height: `${(c / top) * 100}%`, background: ((i + 1) * hi) / bins <= 1000 ? 'var(--c2)' : 'var(--c1)' }} />)}</div>
    <div className="axis"><span>$0</span><span>$3,000</span><span>$6,000+</span></div><div className="legend"><span><i style={{ background: 'var(--c2)' }} />Ended with less than you put in</span><span><i style={{ background: 'var(--c1)' }} />Ended with more</span></div>
    <p className="answer"><b>{lost}%</b> of futures lost money and <b>{awful}%</b> lost more than half. {n === 1 ? 'One company can make you rich or nearly wipe you out.' : 'More companies means fewer disasters and fewer miracles. The risk of the whole market falling stays.'}</p><p className="fine">Simulated with made-up averages. Real results will differ.</p></section>;
}
