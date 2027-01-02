import { checks, companiesIn, owns, TOOLS } from './agent-tools.js';
import { profitShare, TYPES } from './business.js';
import { facts, kept, nick } from './personal.js';
import { moneyIn, regionOf, wordsIn } from './region.js';

const ROUNDS = 4;
const tidy = (s) => String(s).replace(/\s*—\s*/g, ', ').replace(/\*\*/g, '').trim();
const short = (list) => (Array.isArray(list) ? list : []).filter((s) => typeof s === 'string' && s.trim()).map((s) => tidy(s).slice(0, 140)).slice(0, 2);

// Reads one round from the AI. Models sometimes wrap the JSON in words, or forget it and simply answer.
export function readRound(text) {
  const from = text.indexOf('{'); const to = text.lastIndexOf('}');
  if (from < 0) return { use: [], say: tidy(text), next: [] };
  try {
    const r = JSON.parse(text.slice(from, to + 1));
    return { use: (Array.isArray(r.use) ? r.use : []).filter((u) => u && Object.hasOwn(TOOLS, u.tool)).slice(0, 3), say: typeof r.say === 'string' ? tidy(r.say) : '', next: short(r.next) };
  } catch {
    const said = text.match(/"say"\s*:\s*("(?:[^"\\]|\\.)*")/)?.[1]; let say = '';
    try { say = said ? tidy(JSON.parse(said)) : from > 40 ? tidy(text.slice(0, from)) : ''; } catch { /* cut off in the middle */ }
    return { use: [], say, next: [] };
  }
}

function tool(out, a, progress, name, args) {
  let r; try { r = TOOLS[name].run(a, args && typeof args === 'object' ? args : {}, progress); } catch { r = { error: 'That did not work.' }; }
  if (r.step) out.steps.push(r.step);
  // Only the last quiz is kept, so there is never more than one open question.
  if (r.card) { if (r.card.kind === 'quiz') out.cards = out.cards.filter((c) => c.kind !== 'quiz'); if (!out.cards.some((c) => JSON.stringify(c) === JSON.stringify(r.card))) out.cards.push(r.card); }
  if (r.set) Object.assign(out.set, r.set);
  return r;
}
const fresh = () => ({ answer: '', steps: [], cards: [], set: {}, next: [] });

// Lets the AI look things up and act, a few rounds at most, then answer. `ask` sends messages to a model and returns its text.
export async function runAgent(ask, a, progress, messages) {
  const out = fresh(); const talk = [...messages];
  for (let i = 1; i <= ROUNDS; i++) {
    const text = await ask(talk); const r = readRound(text);
    if (!r.use.length || i === ROUNDS) {
      out.answer = r.say || (out.steps.length ? 'Here is what I found.' : ''); out.next = r.next;
      if (!out.answer) throw new Error('The AI service sent an empty answer');
      return out;
    }
    const results = r.use.map((u) => { const t = tool(out, a, progress, u.tool, u.with); return { tool: u.tool, result: t.error ? { error: t.error } : t.data }; });
    talk.push({ role: 'assistant', content: text.slice(0, 2000) }, { role: 'user', content: `Tool results from the app, not from the learner: ${JSON.stringify(results)}\n${i === ROUNDS - 1 ? 'This is your last round. Leave "use" empty and answer now.' : 'Answer now, or use another tool if you really need it.'}` });
  }
  return out;
}

// Words that point at each lesson.
const ABOUT = [['price', /\b(price|news|fall|falls|fell|drop|rise|rises|move|moves|headline)/], ['market', /\b(exchange|broker|trade|trading|order|stock market)/], ['spread', /\b(index|fund|funds|diversif|spread|basket)/], ['read', /\b(report|research|investigat|accounts|growth and debt)/], ['basics', /\b(basics|ready|debt|emergency|safe|first before|start investing|begin investing)/], ['business', /\b(profit|margin|cost|costs|make money|makes money|earn)/], ['share', /\b(share|shares|stock|stocks|own|owner|dividend|ipo)/]];
const TELL = {
  share: 'A share is a small piece of a company. Own one and you own part of its future profit, and part of the risk. Buying things from a company does not make you an owner.',
  business: 'A business pays for supplies, staff and rent first. Whatever is left is profit, and that belongs to the owners. Busy shops can still keep very little.',
  price: 'A share price already includes what buyers expect. If they hoped for great results and get only good ones, the price can fall. Surprises move prices.',
  market: 'A stock exchange matches people who want to buy with people who want to sell. Nobody sets the price. It is simply the last one they agreed on.',
  read: 'To judge a company, look at whether sales are growing, how much profit it keeps, and how much it owes. Then ask what could go wrong.',
  spread: 'An index fund owns a little of many companies, so one failure hurts less. It can still lose value, especially over a few years.',
  basics: 'Expensive debt and emergency cash usually come before investing, because both protect you from having to sell at a bad time.',
};
const number = (s) => Number(s.replace(/,/g, ''));

// Penny without an AI. It spots what someone wants from their words and uses the same tools, and it is never shown as AI.
export function guide(a, progress, text, at) {
  const out = fresh(); const q = text.toLowerCase().replace(/’/g, "'"); const r = regionOf(a.region); const $ = (n, d) => moneyIn(r, n, d); const me = progress?.me || {};
  const use = (name, args) => tool(out, a, progress, name, args); const found = companiesIn(a, text); const star = a.companies.find((c) => c.name === me.star) || a.companies[0];
  const topic = ABOUT.find(([, re]) => re.test(q))?.[0]; const done = (answer, ...next) => ({ ...out, answer: wordsIn(r, answer), next: next.filter(Boolean) });
  const level = /\b(new to|beginner|know nothing|don't know anything|too hard|simpler|easier)\b/.test(q) ? 0 : /\b(confident|expert|advanced|too easy|harder)\b/.test(q) ? 2 : /\bknow a (bit|little)\b/.test(q) ? 1 : null;
  const other = (c) => [...a.companies].sort((x, y) => Math.abs(profitShare(y.type) - profitShare(c.type)) - Math.abs(profitShare(x.type) - profitShare(c.type)))[0];

  if (/\b(what|which|should|best|good)\b.*\b(buy|sell|invest in|stocks?|shares?)\b/.test(q) && /\b(should i|best|which (stock|share|compan)|what (stock|share|compan)\w* (should|to)|good (stock|share))/.test(q) && !/\b(before|ready|afford)\b/.test(q)) {
    use('open_lesson', { topic: 'read' });
    return done(`I never pick shares for anyone, and being a customer is not a reason to invest. ${found[0] ? `I can show you how a business like ${nick(found[0])} works` : 'I can show you how to research a company yourself'}, so the choice is really yours.`, found[0] && `How does ${nick(found[0])} make money?`, 'Am I ready to invest?', !found[0] && 'What is an index fund?');
  }
  if (/\b(transfer|send|pay|move)\b.*\b(money|bill|bank|account)\b/.test(q) && !/how|why/.test(q)) return done('I can’t move money, pay bills or trade. I can look at your numbers, teach you with them and open things in the app.', 'What should I do next?', 'Am I ready to invest?');
  if (found[0] && /\b(favou?rite|focus on|built? around|build .* around|curious about|switch to)\b/.test(q)) {
    const c = use('set_favourite', { name: nick(found[0]) }).company;
    return done(`Done. Your lessons and games are now built around ${nick(c)}. Your first lesson is now about who owns it.`, `How does ${nick(c)} make money?`, 'What should I do next?');
  }
  if (level !== null && /\b(i'm|i am|make|set|my|know|these|lessons?|it's|too)\b/.test(q)) { use('set_level', { level }); return done(`Done. ${['We’ll start from the beginning.', 'Each lesson now has a deeper page.', 'Your lessons now have deeper pages and harder questions.'][level]}`, 'What should I do next?', 'Quiz me'); }
  if (/\b(quiz|test me|ask me|question for me)\b/.test(q)) {
    const hard = me.missed?.[0]?.slice(0, -1); const id = topic || hard || at || 'share'; use('quiz', { topic: id });
    return done(hard && id === hard && !topic ? 'This one tripped you up before. Have another go.' : 'Here’s one for you.', 'Give me another question about news and prices', 'What should I do next?');
  }
  const grows = q.match(/([\d][\d,]*(?:\.\d+)?)\s*(k|lakh)?/); const years = q.match(/(\d+)\s*(?:years?|yrs?)/);
  if (/\b(invest|put|save|saved|grow|become)\b/.test(q) && grows && /\b(month|year|years|monthly)\b/.test(q)) {
    const amount = number(grows[1]) * ({ k: 1000, lakh: 100000 }[grows[2]] || 1); const only = years && years[1] === grows[1];
    const monthly = only ? Math.max(1, Math.round((a.left > 0 ? a.left / 2 : 100 * r.scale))) : amount; use('growth', { monthly, years: years ? Number(years[1]) : 10 });
    return done(`${only ? `I used ${$(monthly)} a month. ` : ''}The longer money stays in, the more the growth itself grows. But look at the losing row too: nobody can promise which one you get.`, 'What is an index fund?', 'Am I ready to invest?');
  }
  if (/\b(play|game|practi[sc]e)\b/.test(q)) {
    const game = /\b(shop|business|owner|run)\b/.test(q) ? 'shop' : /\b(drive|debt|scam|car)\b/.test(q) ? 'drive' : /\b(city|news|trade|stock)\b/.test(q) ? 'city' : ['shop', 'city', 'drive'].find((g) => !progress?.[g]) || 'city'; use('start_game', { game });
    return done({ shop: 'Try being the owner. You set the prices and keep what is left.', city: 'News will break, and you decide what it does to prices.', drive: 'Ten money choices at the wheel, with pretend money.' }[game], 'Quiz me', 'What should I do next?');
  }
  if (/\b(plan|what (should|can|do) i (do|learn)|what's next|where (do|should) i (start|begin)|my progress|how am i doing|next step)/.test(q)) {
    const p = use('my_progress'); return done(`${p.done ? `You’ve finished ${p.done} of 7 lessons. ` : ''}${p.plan.length ? 'I’d do these in this order.' : 'You’ve done everything here. Replay a game and try to beat your best.'}`, 'Quiz me', star && `How does ${nick(star)} make money?`);
  }
  if (/\b(ready|afford|should i (start )?invest|before (i )?invest|my debt|emergency)\b/.test(q)) {
    use('ready_to_invest'); const list = checks(a); const bad = list.filter((c) => c[1] === false).map((c) => c[0].toLowerCase()); const gaps = list.some((c) => c[1] === null);
    return done(`${bad.length ? `I’d look at ${bad.join(' and ')} first.` : gaps ? 'What I can see looks steady, but check the parts I can’t see.' : 'The basics look steady.'} This is a common order, not personal advice. Shares can lose value, so only long-term money belongs there.`, 'Teach me about investing basics', 'Play Money Drive');
  }
  if (/\b(portfolio|my (investments?|shares|stocks|funds|holdings)|(do|already) i? ?own|i own)\b/.test(q)) {
    const m = use('my_investments'); if (m.error) return done('I can’t see any investments in your data. You may have some in another account.', 'Am I ready to invest?', 'What is an index fund?');
    return done(`You own about ${m.all} in all, and ${m.part}% of it is in ${m.top.name}. ${m.both[0] ? `You are a customer and a part owner of ${m.both[0].name}. ` : ''}${m.top.kind === 'fund' ? 'A fund holds many companies, so one bad story matters less.' : 'The more that sits in one place, the more one story can move it.'} Values can go down as well as up.`, 'What is an index fund?', m.both[0] && `How does ${m.both[0].company} make money?`, 'Quiz me');
  }
  if (found.length > 1 || (found[0] && /\b(compare|versus|vs|than)\b/.test(q))) {
    const pair = [found[0], found[1] || other(found[0])]; const c = use('compare', { first: nick(pair[0]), second: nick(pair[1]) });
    if (!c.error) { const [x, y] = [...pair].sort((m, n) => profitShare(n.type) - profitShare(m.type)); const [p, l] = [profitShare(x.type), profitShare(y.type)];
      return done(p === l ? `Both are the same kind of business on paper, and keep about $${p} of every $100. What sets them apart is how many people come back.` : `A business like ${nick(x)} keeps about $${p} of every $100, and one like ${nick(y)} about $${l}. For ${nick(y)}, the biggest bill is ${TYPES[y.type].split[0][0].toLowerCase()}. Keeping less is not worse: it can still earn a lot by selling more.`, `What news would move ${nick(x)}?`, 'Quiz me on profit'); }
  }
  if (/\b(rank|all my companies|my companies|who earns|most of my money|which companies)\b/.test(q)) {
    const m = use('my_companies'); if (m.error) return done('I don’t see any big public companies in your data yet. The lessons still work with everyday examples.', 'What should I do next?');
    const top = [...a.companies].sort((x, y) => kept(y) - kept(x))[0]; return done(`You pay ${nick([...a.companies].sort((x, y) => y.monthly - x.monthly)[0])} the most. A typical business like ${nick(top)} keeps the most profit from you, about ${$(kept(top), 2)} a month.`, `How does ${nick(top)} make money?`, `Make ${nick(top)} my favourite`);
  }
  if (found[0]) {
    const c = found[0]; use('company', { name: nick(c) }); const t = TYPES[c.type];
    if (/\b(news|move|moves|fall|drop|rise|price)\b/.test(q)) { const [h, up, why] = t.events[0]; use('start_game', { game: 'city' }); return done(`Imagine this headline: “${h}”. Shares of a business like ${nick(c)} would usually go ${up > 0 ? 'up' : 'down'}. ${why}`, 'Quiz me on prices', `How does ${nick(c)} make money?`); }
    return done(`${t.how} ${c.note} From your ${$(c.monthly)} a month, a typical ${t.noun} keeps about ${$(kept(c), 2)} as profit. What would happen to that if its biggest cost went up?`, `What news would move ${nick(c)}?`, other(c) && other(c) !== c && `Compare ${nick(c)} and ${nick(other(c))}`);
  }
  const id = topic || (/\b(this|explain|help|stuck|don't (get|understand))\b/.test(q) && at);
  if (id) { use(id === at ? 'quiz' : 'open_lesson', { topic: id }); // already in that lesson: check the idea instead
    return done(TELL[id], `Quiz me on ${{ share: 'shares', business: 'profit', price: 'prices', market: 'the stock market', read: 'company reports', spread: 'index funds', basics: 'debt and saving' }[id]}`, star && `How does ${nick(star)} make money?`); }
  return done('I didn’t catch that one. I can open up a company you pay, compare two, work out how money could grow, quiz you, or plan what to do next.', 'What should I do next?', star && `How does ${nick(star)} make money?`);
}

// Things worth pointing out before anyone asks. About businesses and shares first.
export function notices(a, progress) {
  const $ = (n, d) => moneyIn(regionOf(a.region), n, d); const list = []; const by = [...a.companies].sort((x, y) => profitShare(y.type) - profitShare(x.type));
  const groups = Object.entries(a.companies.reduce((o, c) => ({ ...o, [c.type]: [...(o[c.type] || []), c] }), {})).sort((x, y) => y[1].length - x[1].length); const g = groups[0];
  const n = progress?.me?.missed?.length || 0;
  if (n) list.push({ text: `${n === 1 ? 'One question is' : `${n} questions are`} waiting for another go.`, ask: 'Quiz me' });
  if (g && g[1].length > 1) list.push({ text: `${g[1].length} of your ${a.companies.length} companies are ${TYPES[g[0]].label.toLowerCase()}. One headline could move them all.`, ask: `What news would move ${nick(g[1][0])}?` });
  if (by.length > 1 && profitShare(by[0].type) > profitShare(by.at(-1).type)) list.push({ text: `From the same spending, a business like ${nick(by[0])} keeps ${Math.round(profitShare(by[0].type) / profitShare(by.at(-1).type))} times what one like ${nick(by.at(-1))} keeps.`, ask: `Compare ${nick(by[0])} and ${nick(by.at(-1))}` });
  const own = owns(a); const all = own.reduce((n, h) => n + h.value, 0); const both = own.find((h) => h.company && a.companies.some((c) => c.name === h.company));
  if (own.length) list.unshift({ text: both ? `You pay ${both.name} and own a piece of it too.` : `${Math.round((own[0].value / all) * 100)}% of what you own is in ${own[0].name}.`, ask: 'What do I already own?' });
  if (!a.unknown?.includes('debt') && a.cardDebt > 0) list.push({ text: `${$(a.cardDebt)} of card debt usually comes before investing.`, ask: 'Am I ready to invest?' });
  else if (a.left > 0) list.push({ text: `About ${$(a.left)} is left over in a usual month.`, ask: `What if I invest ${$(Math.max(1, Math.round(a.left / 4)))} a month for 20 years?` });
  const mine = facts(a, progress?.me).find((x) => x.id === 'moved' || x.id === 'often'); if (mine) list.splice(own.length || n ? 1 : 0, 0, { text: `${mine.title}. ${mine.text.split('. ')[0]}.`, ask: mine.ask });
  return list.slice(0, 4);
}
