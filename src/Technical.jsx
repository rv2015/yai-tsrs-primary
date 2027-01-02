import { Fragment, useState } from 'react';
import { TOPICS } from '../shared/analysis.js';
import { GAMES } from '../shared/agent-tools.js';
import { GOALS } from '../shared/goals.js';
import { figures, signals } from '../shared/figures.js';
import { KINDS } from '../shared/investments.js';
import { aimFor, DAYS, facts, nick } from '../shared/personal.js';
import { money, region, short } from '../shared/region.js';
import { Head } from './Friendly.jsx';

const when = (ago) => (ago ? `${ago * 30 + 1} to ${ago * 30 + 30} days ago` : 'Last 30 days');
const pc = (n, d = 0) => (n === null ? 'Not known' : n > 0 && n < 0.5 && !d ? '<1%' : `${n.toFixed(d)}%`);

export function Bars({ rows, label }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return <ul className="hbars" aria-label={label}>{rows.map((r) => <li key={r.name} tabIndex={0} data-tip={r.tip}><span>{r.name}{r.sub && <small>{r.sub}</small>}</span><b>{r.text}</b><i><u className={r.alt ? 'alt' : ''} style={{ width: `${Math.max(0.8, (r.value / max) * 100)}%` }} /></i></li>)}</ul>;
}

const SPANS = [['past', 'Past'], ['ahead', 'Next 6 months'], ['both', 'Both']];
const stamp = (at) => (at ? `${Math.abs(at)} ${Math.abs(at) === 1 ? 'month' : 'months'} ${at < 0 ? 'ago' : 'ahead'}` : 'Today');
// Net worth over time. What already happened is a solid line, a guess about the future is dashed.
function Worth({ p, $, hide, left }) {
  const [span, setSpan] = useState('past'); const [hover, setHover] = useState(null);
  const pts = span === 'past' ? p.past : span === 'ahead' ? p.ahead : [...p.past, ...p.ahead.slice(1)]; const W = 640; const H = 250; const [L, R, T, B] = [hide ? 14 : 62, 14, 12, 28];
  const vals = pts.map((x) => x.value); const lo0 = Math.min(...vals); const hi0 = Math.max(...vals); const raw = Math.max(hi0 - lo0, Math.abs(hi0) * 0.1, 4) / 3; const ten = 10 ** Math.floor(Math.log10(raw)); const step = [1, 2, 2.5, 5, 10].find((k) => k * ten >= raw) * ten;
  const lo = Math.floor(lo0 / step) * step; const hi = Math.max(lo + step, Math.ceil(hi0 / step) * step); const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const x = (i) => L + (i / (pts.length - 1)) * (W - L - R); const y = (v) => H - B - ((v - lo) / (hi - lo)) * (H - T - B); const line = (list) => list.map((q, i) => `${i ? 'L' : 'M'}${x(pts.indexOf(q))} ${y(q.value)}`).join('');
  const sel = hover === null || hover >= pts.length ? null : hover; const dot = sel ?? (span === 'both' ? p.past.length - 1 : pts.length - 1); const q = pts[dot];
  const move = (e) => { const b = e.currentTarget.getBoundingClientRect(); setHover(Math.max(0, Math.min(pts.length - 1, Math.round((((e.clientX - b.left) / b.width) * W - L) / ((W - L - R) / (pts.length - 1)))))); };
  const key = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setHover(Math.max(0, Math.min(pts.length - 1, dot + d))); } };
  return <section className="worth"><header><h2>{p.kind} over time</h2><div className="seg" role="group" aria-label="Period">{SPANS.map(([id, t]) => <button key={id} aria-pressed={span === id} onClick={() => { setSpan(id); setHover(null); }}>{id === 'past' ? `Past ${p.months} ${p.months === 1 ? 'month' : 'months'}` : t}</button>)}</div></header>
    <p className="read" aria-live="polite"><b>{$(q.value)}</b> {stamp(q.at)}{q.at > 0 && ', if months stay the same'}</p>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0} aria-label={`${p.kind}, ${stamp(pts[0].at)} to ${stamp(pts.at(-1).at)}. Use the arrow keys to read each month.`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)} onKeyDown={key}>
      {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" />{!hide && <text x={L - 8} y={y(v) + 4} textAnchor="end">{v < 0 ? '−' : ''}{short(Math.abs(v))}</text>}</g>)}
      {pts.map((s, i) => (i === 0 || i === pts.length - 1 || s.at === 0) && <text key={s.at} x={x(i)} y={H - 7} textAnchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}>{stamp(s.at)}</text>)}
      {pts.some((s) => s.at < 0) && <path d={line(pts.filter((s) => s.at <= 0))} />}{pts.some((s) => s.at > 0) && <path d={line(pts.filter((s) => s.at >= 0))} strokeDasharray="6 5" />}
      {sel !== null && <line x1={x(sel)} x2={x(sel)} y1={T} y2={H - B} className="cross" />}<circle cx={x(dot)} cy={y(q.value)} r="5" /></svg>
    <dl className="three"><div><dt>{stamp(-p.months)}</dt><dd>{$(p.first)}</dd></div><div><dt>Today</dt><dd>{$(p.now)}</dd></div><div><dt>In 6 months</dt><dd>{$(p.later)}</dd></div></dl>
    <details><summary>Show as a table</summary><table className="tech"><thead><tr><th>When</th><th className="n">{p.kind}</th></tr></thead><tbody>{[...p.past, ...p.ahead.slice(1)].map((s) => <tr key={s.at}><th scope="row">{stamp(s.at)}</th><td className="n">{$(s.value)}</td></tr>)}</tbody></table></details>
    <p className="fine">The past is worked out from money in and out, so it leaves out changes in share prices. The future adds {$(left)} a month, your usual amount left over, with no growth. It is not a prediction.</p></section>;
}

const COLS = [['name', 'Company'], ['kind', 'Industry'], ['monthly', 'You pay a month'], ['share', 'Share of total'], ['margin', 'Typical margin'], ['kept', 'Profit from you'], ['cost', 'Biggest cost']];
function Companies({ f, $, ask, star }) {
  const [by, setBy] = useState('monthly'); const [up, setUp] = useState(false);
  const value = (c) => (by === 'cost' ? c.cost[1] : by === 'name' ? nick(c) : c[by]);
  const list = [...f.companies].sort((x, y) => { const [p, q] = [value(x), value(y)]; return (typeof p === 'string' ? p.localeCompare(q) : p - q) * (up ? 1 : -1); });
  const sort = (id) => { if (id === by) setUp(!up); else { setBy(id); setUp(id === 'name' || id === 'kind'); } };
  return <div className="wide-table" tabIndex={0} role="region" aria-label="Companies you pay, in figures"><table className="tech"><thead><tr>{COLS.map(([id, t]) => <th key={id} aria-sort={by === id ? (up ? 'ascending' : 'descending') : 'none'} className={id === 'name' || id === 'kind' || id === 'cost' ? '' : 'n'}><button onClick={() => sort(id)}>{t}<span aria-hidden="true">{by === id ? (up ? '▲' : '▼') : ''}</span></button></th>)}</tr></thead>
    <tbody>{list.map((c) => <tr key={c.name}><th scope="row"><button className="link" onClick={() => ask(`How does ${nick(c)} make money?`)}>{nick(c)}</button><small>{c.ticker}{star === c.name && ', your favourite'}</small></th><td>{c.kind}</td><td className="n">{$(c.monthly)}{c.visits > 1 && <small>{c.visits} visits{Number.isInteger(c.day) && `, mostly ${DAYS[c.day]}`}</small>}</td><td className="n">{pc(c.share)}</td><td className="n">{pc(c.margin)}</td><td className="n">{$(c.kept, 2)}</td><td>{c.cost[0]}, {c.cost[1]}%</td></tr>)}</tbody>
    <tfoot><tr><th scope="row">All {list.length}</th><td /><td className="n">{$(f.total)}</td><td className="n">100%</td><td className="n">{pc(f.margin, 1)}</td><td className="n">{$(f.profit, 2)}</td><td /></tr></tfoot></table></div>;
}

// What each goal wants to see first.
const ORDER = {
  none: ['mix', 'worth', 'flow', 'noticed', 'firms', 'ratios', 'others', 'invest'],
  start: ['noticed', 'worth', 'firms', 'ratios', 'mix', 'flow', 'invest', 'others'],
  business: ['firms', 'others', 'flow', 'noticed', 'worth', 'mix', 'ratios', 'invest'],
  own: ['invest', 'mix', 'worth', 'noticed', 'firms', 'ratios', 'flow', 'others'],
  safe: ['noticed', 'flow', 'worth', 'mix', 'ratios', 'firms', 'others', 'invest'],
};

export default function Technical({ a, progress, name, toCoach, connect, goHome, busy, me = {}, tune, run }) {
  const [hide, setHide] = useState(false); const f = figures(a); const mine = a.source !== 'demo'; const $ = (n, d) => (n === null ? 'Not known' : hide ? '•••' : money(n, d));
  const flow = f.flow.map((x, i) => ({ ...x, when: when(f.flow.length - 1 - i) })); const shown = flow.slice(-6); const few = shown.length < 4; const top = Math.max(...shown.map((x) => Math.max(x.in, x.out)), 1); const g = f.groups[0]; const months = Math.round(a.months);
  const tiles = [['Cash', $(f.cash), f.runway === null ? (f.cash === null ? 'Your statement does not show it' : 'In your accounts') : `Covers about ${f.runway} ${f.runway === 1 ? 'month' : 'months'} of needs`], ['Card debt', $(f.debt), f.debt === null ? 'Your statement does not show it' : f.debt > 0 ? `Cards often charge about ${region().card} a year` : 'None that we can see'],
    ['Invested', $(f.invested), f.invested === null ? 'Your statement does not show it' : f.invested > 0 ? (f.gainPct === null ? 'In investment accounts' : `${f.gainPct >= 0 ? 'Up' : 'Down'} ${Math.abs(f.gainPct).toFixed(1)}% on what was paid`) : 'None that we can see'], ['Left each month', $(a.left), f.saved === null ? 'No income found' : a.left >= 0 ? `${pc(f.saved)} of income` : 'More going out than coming in']];
  const of100 = (n) => (n === null ? null : money((Math.round(Math.abs(n)))));
  const plain = [f.saved === null ? null : f.saved < 0 ? `For every ${money(100)} you earn, you spend about ${money(100 + Math.round(-f.saved))}.` : `Of every ${money(100)} you earn, about ${of100(f.saved)} is left.`, f.needs === null ? null : `About ${of100(f.needs)} of every ${money(100)} you earn goes on things you must pay.`, f.wants === null ? null : `About ${of100(f.wants)} of every ${money(100)} you earn goes on things you choose.`,
    f.runway === null ? null : 'How long your cash would pay for your needs if your income stopped.', f.owed === null ? null : f.debt > 0 ? `You owe about ${of100(f.owed)} for every ${money(100)} you earn in a month.` : 'You owe nothing on cards that we can see.', f.repeating === null ? null : `About ${of100(f.repeating)} of every ${money(100)} you spend leaves by itself each month.`, f.ofSpending === null ? null : `About ${of100(f.ofSpending)} of every ${money(100)} you spend reaches a company anyone can own shares in.`];
  const formal = [['Savings rate', pc(f.saved), 'Left over ÷ income'], ['Needs', pc(f.needs), 'Rent, bills, groceries, transport, health, loans and fees ÷ income'], ['Wants', pc(f.wants), 'Everything else you spend ÷ income'], ['Months covered', f.runway === null ? 'Not known' : f.runway.toFixed(1), 'Cash ÷ needs in a month'], ['Card debt to income', pc(f.owed), 'Card debt ÷ income in a month'],
    ['Repeating payments', pc(f.repeating), 'Subscriptions ÷ spending'], ['Goes to big listed companies', pc(f.ofSpending), 'Companies we recognise ÷ spending']];
  // New to this: a sentence about them. Confident: the formula, and one figure professionals use.
  const ratios = me.level ? [...formal, ...(me.level === 2 && g ? [['Industry concentration (HHI)', Math.round(f.groups.reduce((n, x) => n + x.share ** 2, 0)).toLocaleString(), 'Each industry’s share of your company payments, squared and added up. 10,000 means all in one']] : [])] : formal.map(([t, v, how], i) => [t, v, (!hide && plain[i]) || how]);
  const only = facts(a, me); const aim3 = me.goal && aimFor(me.goal, a, me, progress); const [kind3, id3] = (aim3?.go || ':').split(':'); const nCo = f.companies.length;
  const notes = signals(a, f, money).slice(0, 5); const mask = (s) => (hide ? s.replace(/(S?\$|₹)[\d,.]*\d/g, '•••') : s); const learnt = Object.keys(progress?.lessons || {}).filter((id) => TOPICS[id]).length; const all = Object.keys(TOPICS).length; const aim = a.needs * 3;
  const day = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const goals = [f.cash !== null && aim > 0 && ['Three months of needs in cash', Math.min(100, (f.cash / aim) * 100), `${$(f.cash)} of ${$(aim)}, ${Math.min(100, Math.round((f.cash / aim) * 100))}%`], ['Finish the path to the stock market', (learnt / all) * 100, `${learnt} of ${all} lessons`]].filter(Boolean);
  const parts = {
    mix: <Fragment key="mix">
    {f.cashPart !== null && f.cash + f.invested > 0 && <section className="mix"><h2>What your assets are made of</h2><div className="split" role="img" aria-label={`Cash ${pc(f.cashPart)}, investments ${pc(f.investedPart)}`}>{f.cashPart > 0 && <i style={{ flexGrow: f.cashPart }} />}{f.investedPart > 0 && <i className="alt" style={{ flexGrow: f.investedPart }} />}</div>
      <div className="legend"><span><i style={{ background: 'var(--c1)' }} />Cash {pc(f.cashPart)}</span><span><i style={{ background: 'var(--c2)' }} />Investments {pc(f.investedPart)}</span><span>Card debt equals {pc(f.leverage)} of assets</span></div></section>}
    </Fragment>,
    worth: <Fragment key="worth">
    {(f.path || f.recent?.length > 0) && <div className="pair wide">{f.path && <Worth p={f.path} {...{ $, hide }} left={a.left} />}
      {f.recent?.length > 0 && <section><h2>The last 30 days</h2><p><b>{$(f.recentTotal)}</b> spent{a.spending > 0 && `, against ${$(a.spending)} in a usual month`}.</p><Bars label="Spending in the last 30 days" rows={f.recent.slice(0, 6).map((c) => ({ name: c.label, value: c.recent, text: $(c.recent), tip: `${pc((c.recent / f.recentTotal) * 100)} of the last 30 days`, sub: pc((c.recent / f.recentTotal) * 100) }))} /></section>}</div>}
    </Fragment>,
    flow: <Fragment key="flow">
    <div className="pair">{flow.length > 1 && <section><h2>Income against spending</h2><dl className="three"><div><dt>Income a month</dt><dd>{$(a.income)}</dd></div><div><dt>Spending a month</dt><dd>{$(a.spending)}</dd></div><div><dt>Savings rate</dt><dd>{pc(f.saved)}</dd></div></dl><div className="legend"><span><i style={{ background: 'var(--c1)' }} />In</span><span><i style={{ background: 'var(--c2)' }} />Out</span></div>
        <div className={`cols ${few ? '' : 'many'}`}>{shown.map((x) => <div key={x.when} tabIndex={0} data-tip={`${few ? '' : `In ${$(x.in)}, out ${$(x.out)}. `}${x.in >= x.out ? 'Left over' : 'Short by'} ${$(Math.abs(x.in - x.out))}`}><div>{[['in', x.in], ['out', x.out]].map(([k, v]) => <span key={k}>{few && <b>{$(v)}</b>}<u className={k === 'out' ? 'alt' : ''} style={{ height: `${Math.max(1, (v / top) * 100)}%` }} /></span>)}</div><small>{few ? x.when : x.when.replace(' days ago', '').replace(' to ', '–').replace('Last 30 days', '1–30')}</small></div>)}</div>{!few && <p className="fine">Days ago. Up to {shown.length} months are drawn. The table has them all.</p>}
        <details><summary>Show as a table</summary><table className="tech"><thead><tr><th>Period</th><th className="n">In</th><th className="n">Out</th><th className="n">Left</th></tr></thead><tbody>{flow.map((x) => <tr key={x.when}><th scope="row">{x.when}</th><td className="n">{$(x.in)}</td><td className="n">{$(x.out)}</td><td className="n">{$(x.in - x.out)}</td></tr>)}</tbody></table></details></section>}
      <section><h2>Where it goes each month</h2><div className="legend"><span><i style={{ background: 'var(--c1)' }} />Needs</span><span><i style={{ background: 'var(--c2)' }} />Wants</span></div>
        {a.categories.length ? <Bars label="Spending a month by kind" rows={a.categories.map((c) => ({ name: c.label, value: c.monthly, text: $(c.monthly), alt: c.group === 'wants', sub: c.count ? `${c.count} ${c.count === 1 ? 'payment' : 'payments'} in all` : null, tip: `${pc((c.monthly / Math.max(1, a.spending)) * 100)} of spending` }))} /> : <p>No spending found yet.</p>}</section></div>
    </Fragment>,
    noticed: <Fragment key="noticed">
    <div className="pair wide"><section className="signals"><h2>What Penny noticed</h2>{notes.length ? <ul>{notes.map((n) => <li key={n.title} className={n.kind}><i aria-hidden="true">{{ good: '✓', watch: '!', info: 'i' }[n.kind]}</i><div><b>{mask(n.title)}</b><p>{mask(n.text)}</p><button className="link" aria-label={`Explain: ${mask(n.title)}`} onClick={() => toCoach(n.ask)}>Explain</button></div></li>)}</ul> : <p>Nothing stands out yet.</p>}
        <h3>Ask about these numbers</h3><div className="row">{['Which companies get most of my money?', 'What should I do next?', 'What is an index fund?'].map((q) => <button key={q} className="btn small ghost" onClick={() => toCoach(q)}>{q}</button>)}</div></section>
      <div><section><h2>Goals</h2><ul className="goals">{goals.map(([t, done, text]) => <li key={t}><span><b>{t}</b><small>{text}</small></span><progress max="100" value={done} aria-label={t} /></li>)}</ul></section>
        <section><h2>Coming up</h2>{f.bills.length ? <><p>About {$(f.bills.reduce((n, b) => n + b.monthly, 0))} in regular payments each month. Dates are our best guess.</p><ul className="bills">{f.bills.slice(0, 8).map((b) => <li key={b.name}><span>{b.name}<small>around {day(b.due)}</small></span><b>{$(b.monthly)}</b></li>)}</ul></> : <p>We have not spotted any regular payments yet.</p>}</section></div></div>
    </Fragment>,
    firms: <Fragment key="firms">
    {f.companies.length > 0 && <><section><h2>The businesses you pay</h2><p>{$(f.total)} a month goes to {f.companies.length} {f.companies.length === 1 ? 'company' : 'companies'} people can own shares in. Typical businesses like these keep about {$(f.profit, 2)} of it as profit. Tap a heading to sort, or a company to ask Penny.</p><Companies {...{ f, $ }} star={me.star} ask={toCoach} />
        <p className="fine">Margins are rounded teaching figures for each industry, not any company’s real accounts. The total margin is weighted by what you pay.</p></section>
      <div className="pair"><section><h2>Your mix of industries</h2><p>{pc(g.share)} of it goes to {g.label.toLowerCase()}. {f.groups.length > 1 ? `You use ${f.groups.length} industries in all.` : 'That is the only industry here.'} <button className="link" onClick={() => toCoach('What is an index fund?')}>Why does a mix matter to owners?</button></p>
          <Bars label="Payments a month by industry" rows={f.groups.map((x) => ({ name: x.label, value: x.monthly, text: pc(x.share), tip: `${$(x.monthly)} a month, ${x.count} ${x.count === 1 ? 'company' : 'companies'}` }))} /></section>
        <Ratios {...{ ratios, toCoach }} /></div></>}
    </Fragment>,
    ratios: <Fragment key="ratios">
    {!f.companies.length && <Ratios {...{ ratios, toCoach }} />}
    </Fragment>,
    others: <Fragment key="others">
    {a.spending > 0 && <Everyone {...{ a, f, $ }} />}
    </Fragment>,
    invest: <Fragment key="invest">
    {(f.holdings.length > 0 || f.own.state === 'ask' || f.own.state === 'error') && <Investments {...{ f, $, toCoach, connect, busy }} />}
    </Fragment>,
  };
  return <section className="technical"><Head><h1>{mine && nCo ? `${name ? `${name}, your` : 'Your'} money reaches ${nCo} public ${nCo === 1 ? 'company' : 'companies'}` : name ? `${name}, here are ${mine ? 'your' : 'a sample shopper’s'} numbers in full` : 'Your numbers in full'}</h1><p>{mine ? `Worked out from ${a.count} transactions over about ${months} ${months === 1 ? 'month' : 'months'}.` : `These belong to our sample shopper in ${region().id === 'us' ? 'the United States' : region().name}. Add your own spending to see yours.`}</p></Head>
    <div className="bar"><button className="btn small ghost" aria-pressed={hide} onClick={() => setHide(!hide)}>{hide ? 'Show amounts' : 'Hide amounts'}</button>{!mine && <button className="btn small" disabled={!!busy} onClick={connect || goHome}>{connect ? 'Connect my bank' : 'Add my spending'}</button>}</div>
    <div className="totals"><div className="net"><h2>Net worth we can see</h2><strong>{$(f.net)}</strong>{f.net !== null && f.path && <p className="trend"><b>{f.path.change >= 0 ? '▲ Up about' : '▼ Down about'} {$(Math.abs(f.path.change))}{f.path.changePct !== null && ` (${Math.abs(f.path.changePct).toFixed(1)}%)`}</b> in {f.path.months} {f.path.months === 1 ? 'month' : 'months'}</p>}<p>{f.net === null ? 'We need your cash and card balances to work this out.' : 'Cash plus investments, minus card debt. Homes, cars and other loans are not included.'}{mine && a.accounts > 0 && ` From ${a.accounts} ${a.accounts === 1 ? 'account' : 'accounts'}${f.holdings.length ? ` and ${f.holdings.length} investments` : ''}.`}</p></div>
      <dl>{tiles.map(([t, v, s]) => <div key={t}><dt>{t}</dt><dd>{v}<small>{s}</small></dd></div>)}</dl></div>
    <section className="foryou"><div><h2>{aim3 ? mask(aim3.title) : 'What do you want from these numbers?'}</h2>{aim3 ? <><ul>{aim3.lines.map((l) => <li key={l}>{mask(l)}</li>)}</ul><button className="btn" onClick={() => run(aim3.go)}>{kind3 === 'game' ? `Play ${GAMES[id3]}` : `Open my lesson on ${TOPICS[id3]}`}</button></> : <p>Pick one, and this page leads with what matters for it.</p>}</div>
      <div className="pick" role="group" aria-label="Your goal">{Object.entries(GOALS).map(([id, t]) => <button key={id} aria-pressed={me.goal === id} className={`btn small ${me.goal === id ? '' : 'ghost'}`} onClick={() => tune({ goal: id })}>{t}</button>)}</div></section>
    {only.length > 0 && !hide && <section className="only"><h2>{mine ? 'Only true of you' : 'Only true of this shopper'}</h2><ul>{only.map((x) => <li key={x.id}><b>{x.title}</b><p>{x.text}</p><button className="link" onClick={() => toCoach(x.ask)}>{x.ask}</button></li>)}</ul></section>}
    {(ORDER[me.goal] || ORDER.none).map((id) => parts[id])}
    <details className="how"><summary>How these are worked out</summary><ul><li>We look at every transaction from the last 12 months, or as far back as your bank goes, and turn them into monthly averages. Pending ones are left out.</li><li>Moving money between your own accounts and paying off a card are not counted as spending, so nothing is counted twice.</li><li>A payment is repeating when it comes about once a month for a similar amount.</li><li>Profit from you is what you pay times the typical margin for that industry.</li><li>These figures describe the past. They are not advice and do not predict anything.</li></ul></details></section>;
}

// The rest of the spending, so that every payment is accounted for.
function Everyone({ a, f, $ }) {
  const [all, setAll] = useState(false); const list = all ? f.places : f.places.slice(0, 10); const named = f.places.reduce((n, p) => n + p.monthly, 0); const other = Math.max(0, f.rest - named);
  return <section><h2>Everyone else you pay</h2><p>{f.companies.length ? `${$(f.total)} of your ${$(a.spending)} a month goes to the companies above. ` : ''}{f.places.length ? `The other ${$(f.rest)} goes to shops, landlords and services we don’t know as public companies.` : `We don’t keep the names behind the other ${$(f.rest)}.`}</p>
    {f.places.length > 0 && <><table className="tech"><thead><tr><th>Who</th><th>Kind</th><th className="n">A month</th><th className="n">Share</th></tr></thead><tbody>{list.map((p) => <tr key={p.name}><th scope="row">{p.name}</th><td>{p.label}</td><td className="n">{$(p.monthly)}</td><td className="n">{pc((p.monthly / a.spending) * 100)}</td></tr>)}{all && other > f.places.length && <tr><th scope="row">Smaller payments</th><td /><td className="n">{$(other)}</td><td className="n">{pc((other / a.spending) * 100)}</td></tr>}</tbody></table>
      {f.places.length > 10 && <button className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${f.places.length}`}</button>}</>}</section>;
}

function Investments({ f, $, toCoach, connect, busy }) {
  const m = f.own.moves; const sign = (n) => (n === null ? 'Not known' : `${n < 0 ? '−' : '+'}${$(Math.abs(n))}`);
  if (!f.holdings.length) return <section><h2>Your investments</h2><p>{f.own.state === 'ask' ? 'Your bank needs your OK before we can read investments. Connect it again and tick your investment accounts.' : 'We could not read your investments just now. Everything else here is complete.'}</p>{f.own.state === 'ask' && connect && <button className="btn small" disabled={!!busy} onClick={connect}>Connect again</button>}</section>;
  return <section><h2>Your investments</h2><p>{$(f.held)} across {f.holdings.length} {f.holdings.length === 1 ? 'holding' : 'holdings'}. Gain or loss compares today’s value with what was paid. <button className="link" onClick={() => toCoach('What do I already own?')}>Ask Penny what this means</button></p>
    <div className="wide-table" tabIndex={0} role="region" aria-label="Your investments, in figures"><table className="tech slim"><thead><tr><th>Holding</th><th className="n">Value</th><th className="n">Share</th><th className="n">You paid</th><th className="n">Gain or loss</th></tr></thead><tbody>{f.holdings.map((h) => <tr key={h.name + h.ticker}><th scope="row">{h.name}<small>{[h.ticker, KINDS[h.kind]].filter(Boolean).join(', ')}</small></th><td className="n">{$(h.value)}</td><td className="n">{pc(h.share)}</td><td className="n">{h.kind === 'cash' ? '' : $(h.cost)}</td><td className="n">{h.kind === 'cash' ? '' : sign(h.change)}</td></tr>)}</tbody></table></div>
    {m && <><h3>In the last year</h3><dl className="moves-year">{[['Bought', m.bought], ['Sold', m.sold], ['Dividends and interest', m.earned], ['Fees', m.fees]].map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{$(v)}</dd></div>)}</dl></>}
    <p className="fine">Values come from your investment accounts and can be a day or more old.{f.own.foreign > 0 && ` ${f.own.foreign} in another currency ${f.own.foreign === 1 ? 'is' : 'are'} left out.`}</p></section>;
}

const Ratios = ({ ratios, toCoach }) => <section><h2>Key ratios</h2><table className="tech"><tbody>{ratios.map(([t, v, how]) => <tr key={t}><th scope="row">{t}<small>{how}</small></th><td className="n"><b>{v}</b></td></tr>)}</tbody></table><button className="link" onClick={() => toCoach('Am I ready to invest?')}>What do these mean for investing?</button></section>;
