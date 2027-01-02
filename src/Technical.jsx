import { useState } from 'react';
import { notices } from '../shared/agent.js';
import { figures } from '../shared/figures.js';
import { KINDS } from '../shared/investments.js';
import { nick } from '../shared/personal.js';
import { money, region } from '../shared/region.js';
import { Head } from './Friendly.jsx';

const when = (ago) => (ago ? `${ago * 30 + 1} to ${ago * 30 + 30} days ago` : 'Last 30 days');
const pc = (n, d = 0) => (n === null ? 'Not known' : n > 0 && n < 0.5 && !d ? 'Under 1%' : `${n.toFixed(d)}%`);

export function Bars({ rows, label }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return <ul className="hbars" aria-label={label}>{rows.map((r) => <li key={r.name} tabIndex={0} data-tip={r.tip}><span>{r.name}</span><b>{r.text}</b><i><u className={r.alt ? 'alt' : ''} style={{ width: `${Math.max(0.8, (r.value / max) * 100)}%` }} /></i></li>)}</ul>;
}

const COLS = [['name', 'Company'], ['kind', 'Industry'], ['monthly', 'You pay a month'], ['share', 'Share of total'], ['margin', 'Typical margin'], ['kept', 'Profit from you'], ['cost', 'Biggest cost']];
function Companies({ f, $, ask }) {
  const [by, setBy] = useState('monthly'); const [up, setUp] = useState(false);
  const value = (c) => (by === 'cost' ? c.cost[1] : by === 'name' ? nick(c) : c[by]);
  const list = [...f.companies].sort((x, y) => { const [p, q] = [value(x), value(y)]; return (typeof p === 'string' ? p.localeCompare(q) : p - q) * (up ? 1 : -1); });
  const sort = (id) => { if (id === by) setUp(!up); else { setBy(id); setUp(id === 'name' || id === 'kind'); } };
  return <div className="wide-table" tabIndex={0} role="region" aria-label="Companies you pay, in figures"><table className="tech"><thead><tr>{COLS.map(([id, t]) => <th key={id} aria-sort={by === id ? (up ? 'ascending' : 'descending') : 'none'} className={id === 'name' || id === 'kind' || id === 'cost' ? '' : 'n'}><button onClick={() => sort(id)}>{t}<span aria-hidden="true">{by === id ? (up ? '▲' : '▼') : ''}</span></button></th>)}</tr></thead>
    <tbody>{list.map((c) => <tr key={c.name}><th scope="row"><button className="link" onClick={() => ask(`How does ${nick(c)} make money?`)}>{nick(c)}</button><small>{c.ticker}</small></th><td>{c.kind}</td><td className="n">{$(c.monthly)}</td><td className="n">{pc(c.share)}</td><td className="n">{pc(c.margin)}</td><td className="n">{$(c.kept, 2)}</td><td>{c.cost[0]}, {c.cost[1]}%</td></tr>)}</tbody>
    <tfoot><tr><th scope="row">All {list.length}</th><td /><td className="n">{$(f.total)}</td><td className="n">100%</td><td className="n">{pc(f.margin, 1)}</td><td className="n">{$(f.profit, 2)}</td><td /></tr></tfoot></table></div>;
}

export default function Technical({ a, progress, name, toCoach, connect, goHome, busy }) {
  const [hide, setHide] = useState(false); const f = figures(a); const mine = a.source !== 'demo'; const $ = (n, d) => (n === null ? 'Not known' : hide ? '•••' : money(n, d));
  const flow = f.flow.map((x, i) => ({ ...x, when: when(f.flow.length - 1 - i) })); const shown = flow.slice(-6); const few = shown.length < 4; const top = Math.max(...shown.map((x) => Math.max(x.in, x.out)), 1); const g = f.groups[0]; const months = Math.round(a.months);
  const tiles = [['Cash', $(f.cash), f.runway === null ? (f.cash === null ? 'Your statement does not show it' : 'In your accounts') : `Covers about ${f.runway} ${f.runway === 1 ? 'month' : 'months'} of needs`], ['Card debt', $(f.debt), f.debt === null ? 'Your statement does not show it' : f.debt > 0 ? `Cards often charge about ${region().card} a year` : 'None that we can see'],
    ['Invested', $(f.invested), f.invested === null ? 'Your statement does not show it' : f.invested > 0 ? 'In investment accounts' : 'None that we can see'], ['Left each month', $(a.left), f.saved === null ? 'No income found' : a.left >= 0 ? `${pc(f.saved)} of income` : 'More going out than coming in']];
  const ratios = [['Savings rate', pc(f.saved), 'Left over ÷ income'], ['Needs', pc(f.needs), 'Rent, bills, groceries, transport, health, loans and fees ÷ income'], ['Wants', pc(f.wants), 'Everything else you spend ÷ income'], ['Months covered', f.runway === null ? 'Not known' : f.runway.toFixed(1), 'Cash ÷ needs in a month'], ['Card debt to income', pc(f.owed), 'Card debt ÷ income in a month'],
    ['Repeating payments', pc(f.repeating), 'Subscriptions ÷ spending'], ['Goes to big listed companies', pc(f.ofSpending), 'Companies we recognise ÷ spending']];
  return <section className="technical"><Head><h1>{name ? `${name}, here are your numbers in full` : 'Your numbers in full'}</h1><p>{mine ? `Worked out from ${a.count} transactions over about ${months} ${months === 1 ? 'month' : 'months'}.` : `These belong to our sample shopper in ${region().id === 'us' ? 'the United States' : region().name}. Add your own spending to see yours.`}</p></Head>
    <div className="bar"><button className="btn small ghost" aria-pressed={hide} onClick={() => setHide(!hide)}>{hide ? 'Show amounts' : 'Hide amounts'}</button>{!mine && <button className="btn small" disabled={!!busy} onClick={connect || goHome}>{connect ? 'Connect my bank' : 'Add my spending'}</button>}</div>
    <div className="totals"><div className="net"><h2>Net worth we can see</h2><strong>{$(f.net)}</strong><p>{f.net === null ? 'We need your cash and card balances to work this out.' : 'Cash plus investments, minus card debt. Homes, cars and other loans are not included.'}</p></div>
      <dl>{tiles.map(([t, v, s]) => <div key={t}><dt>{t}</dt><dd>{v}<small>{s}</small></dd></div>)}</dl></div>
    <div className="pair">{flow.length > 1 && <section><h2>Money in and out</h2><div className="legend"><span><i style={{ background: 'var(--c1)' }} />In</span><span><i style={{ background: 'var(--c2)' }} />Out</span></div>
        <div className={`cols ${few ? '' : 'many'}`}>{shown.map((x) => <div key={x.when} tabIndex={0} data-tip={`${few ? '' : `In ${$(x.in)}, out ${$(x.out)}. `}${x.in >= x.out ? 'Left over' : 'Short by'} ${$(Math.abs(x.in - x.out))}`}><div>{[['in', x.in], ['out', x.out]].map(([k, v]) => <span key={k}>{few && <b>{$(v)}</b>}<u className={k === 'out' ? 'alt' : ''} style={{ height: `${Math.max(1, (v / top) * 100)}%` }} /></span>)}</div><small>{few ? x.when : x.when.replace(' days ago', '').replace(' to ', '–').replace('Last 30 days', '1–30')}</small></div>)}</div>{!few && <p className="fine">Days ago. Up to {shown.length} months are drawn. The table has them all.</p>}
        <details><summary>Show as a table</summary><table className="tech"><thead><tr><th>Period</th><th className="n">In</th><th className="n">Out</th><th className="n">Left</th></tr></thead><tbody>{flow.map((x) => <tr key={x.when}><th scope="row">{x.when}</th><td className="n">{$(x.in)}</td><td className="n">{$(x.out)}</td><td className="n">{$(x.in - x.out)}</td></tr>)}</tbody></table></details></section>}
      <section><h2>Where it goes each month</h2><div className="legend"><span><i style={{ background: 'var(--c1)' }} />Needs</span><span><i style={{ background: 'var(--c2)' }} />Wants</span></div>
        {a.categories.length ? <Bars label="Spending a month by kind" rows={a.categories.map((c) => ({ name: c.label, value: c.monthly, text: $(c.monthly), alt: c.group === 'wants', tip: `${pc((c.monthly / Math.max(1, a.spending)) * 100)} of spending` }))} /> : <p>No spending found yet.</p>}</section></div>
    {f.companies.length > 0 && <><section><h2>The businesses you pay</h2><p>{$(f.total)} a month goes to {f.companies.length} {f.companies.length === 1 ? 'company' : 'companies'} people can own shares in. Typical businesses like these keep about {$(f.profit, 2)} of it as profit. Tap a heading to sort, or a company to ask Penny.</p><Companies {...{ f, $ }} ask={toCoach} />
        <p className="fine">Margins are rounded teaching figures for each industry, not any company’s real accounts. The total margin is weighted by what you pay.</p></section>
      <div className="pair"><section><h2>Your mix of industries</h2><p>{pc(g.share)} of it goes to {g.label.toLowerCase()}. {f.groups.length > 1 ? `You use ${f.groups.length} industries in all.` : 'That is the only industry here.'} <button className="link" onClick={() => toCoach('What is an index fund?')}>Why does a mix matter to owners?</button></p>
          <Bars label="Payments a month by industry" rows={f.groups.map((x) => ({ name: x.label, value: x.monthly, text: pc(x.share), tip: `${$(x.monthly)} a month, ${x.count} ${x.count === 1 ? 'company' : 'companies'}` }))} /></section>
        <Ratios {...{ ratios, toCoach }} /></div></>}
    {!f.companies.length && <Ratios {...{ ratios, toCoach }} />}
    {a.spending > 0 && <Everyone {...{ a, f, $ }} />}
    {(f.holdings.length > 0 || f.own.state === 'ask' || f.own.state === 'error') && <Investments {...{ f, $, toCoach, connect, busy }} />}
    <section className="noticed"><h2>Worth a look</h2><ul>{notices(a, progress).map((n) => <li key={n.text}><p>{hide ? n.text.replace(/(S?\$|₹)[\d,]+/g, '•••') : n.text}</p><button className="link" onClick={() => toCoach(n.ask)}>{hide ? n.ask.replace(/(S?\$|₹)[\d,]+/g, '•••') : n.ask}</button></li>)}</ul></section>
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
