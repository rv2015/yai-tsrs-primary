# Moneyscape

Learn how businesses and the stock market work, starting from the companies behind your own spending.

- **Companies:** finds the public companies in up to a year of spending (a Plaid bank connection in the United States, a bank statement file in India and Singapore) and shows how each kind of business makes money.
- **Run the Business (3D):** run a shop, make a profit, sell shares in an IPO, then live with shareholders' expectations.
- **Stock City (3D):** own the industries you buy from, predict how news moves their shares, and see why.
- **Lessons (normal mode):** seven lessons with hands-on labs: shares, profit, share prices, a live order book, reading companies, diversification, and a short check before investing.
- **Ask Penny:** an AI coach that explains businesses and markets using the learner's own companies. It never recommends a stock.
- **Money Drive (3D):** a short extra on debt, saving and scams.

## Run it on your computer

Needs Node.js 22 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5180. Without keys, the app uses sample bank data and built-in tips. Accounts work straight away.

Other commands: `npm test`, `npm run dev:ui` (hot reload for page work, alongside `npm run dev`), and `npm run build:preview` for a single HTML file with sample data and no accounts.

## Deploy with pull requests

The app runs on Cloudflare Workers. Cloudflare builds every pull request with its own test link, and merging to `main` updates the live site.

1. In the Cloudflare dashboard, go to Workers & Pages, create a Worker from this GitHub repository and name it `moneyscape`.
2. Build command: `npm run build`. Deploy command: `npx wrangler deploy`. Preview command: `npx wrangler preview`. Turn on builds for preview branches.
3. Add the secrets below to the live Worker, and a separate set to Previews Base.
4. Turn on Cloudflare Access for preview links. They are public otherwise.

| Secret | What it does |
|---|---|
| `AUTH_SECRET` | Turns on accounts. Make one with `openssl rand -base64 48`, different for live and previews. Changing it signs everyone out and disconnects their banks from the app |
| `PLAID_CLIENT_ID`, `PLAID_SECRET` | Connect my bank. Use Plaid Sandbox keys for previews |
| `AI_API_KEY` | The AI coach (Groq by default, or any OpenAI-compatible service) |

For real banks, change the top-level `PLAID_ENV` in `wrangler.jsonc` to `production`. The app then only lets people with a confirmed email connect a bank.

### Email

Confirming addresses and resetting passwords needs a domain in Cloudflare Email Sending and the Workers Paid plan. Once the domain is ready, add this to `wrangler.jsonc` and set `EMAIL_FROM` under `vars`:

```jsonc
"send_email": [{ "name": "EMAIL" }]
```

Until then people can sign up without confirming their address, and a forgotten password cannot be reset.

## How data is kept

- Accounts use [Better Auth](https://better-auth.com). Passwords are hashed, sign-in tries are limited, and sessions last 14 days.
- Each person has their own storage object. Plaid tokens and results are encrypted in it with AES-GCM. Raw transactions are never stored or sent to the browser.
- A bank is disconnected when the person asks, deletes their account, or has not visited for 90 days.
- The AI receives the learner's messages, rounded totals, and the well-known public companies they buy from with a monthly total each, plus their level, favourite company, finished lessons, hard topics, which games they played and the lesson on screen, only after they agree. It gets no names, email addresses, dates, accounts, other shops or single transactions.
- Plaid access is read-only (the transactions product). The app cannot move money.
- All sign-ins go through one storage object, which suits an early launch. Split it before expecting many sign-ins per second.

## Countries

`shared/region.js` holds each country's currency, wording and source of spending. `provider` is the switch: `plaid` connects a bank, `upload` reads a statement. Local companies are in `shared/business.js` and the sample shopper is in `shared/demo.js`.

India and Singapore use a CSV statement because their bank data networks are not open to a new app: India's Account Aggregator network needs a registration with a financial regulator, and Singapore's SGFinDex works through participating institutions. The first country shown comes from the visitor's location as Cloudflare reports it, or the device's time zone when that country is not covered. That guess is not stored. A country picked at sign-up or on the account page always wins, and is saved in the account.

To add a service such as Setu later, add its server calls next to `server/plaid.js` and change `provider`.

The statement is read in the browser by `shared/statement.js` and is never uploaded. For signed-in people, the browser sends rounded totals and recognised company names, which are stored encrypted and deleted after 90 days without a visit. The reader finds columns by their headings. It was tested with made-up files laid out like common bank exports, not with real ones from every bank.

## Before real users

Set up email, publish a privacy policy and terms, get Plaid production approval and a legal review of the financial content, and decide on an age limit or parental consent if children will use it.

All game news, prices and company accounts are invented. Cost splits are rounded teaching examples. The company list in `shared/business.js` was written by hand, so check tickers and descriptions before launch.

## The Technical tab

Every figure in one place: net worth and how it changed, a six month outlook, what stands out, goals, regular payments, cash, card debt, money in and out for each 30 days, spending by kind, a sortable table of the businesses someone pays, industry mix and key ratios. All of it is worked out in `shared/figures.js` and tested. What a source cannot tell us is shown as "Not known", never as zero. The 30 day totals are saved with the other rounded totals and are not sent to the AI.

## What makes it personal

- **Goal, level and favourite company:** picked by the learner, saved with their progress. The goal decides what Technical leads with (`ORDER` in `src/Technical.jsx`), Penny's plan and what the AI leans towards (`shared/goals.js`). The level decides whether a figure is explained in a sentence or as a formula.
- **Facts about one person:** `facts` and `aimFor` in `shared/personal.js` use how often they visit, the usual weekday, changes in the last 30 days, and companies they both pay and own. Visits and weekdays stay on their own pages and are not sent to the AI.

- **Games** (`shared/play.js`, `shared/decisions.js`): the learner picks a shop and city districts from companies they pay. What happens to the shop follows their weekday, visits and recent changes. The city can start with their real investment mix, and beginners get a clue with each story. Money Drive swaps in questions from their own companies, cash and holdings, in an order set by their goal, and brings others on the next drive.

## Banks and investments

- A person can connect several banks or brokers (8 at most). Connecting the same one again replaces it, so nothing is counted twice.
- New connections ask Plaid for a year of transactions, and for investments where the bank offers them. In Plaid production, Investments is billed for each connection that uses it.
- Plaid sends a new bank's history in parts. Until it says it has finished, results are marked `waiting`, the page checks again every few seconds, and nothing partial is kept as the final answer.
- Every payment is counted: companies we recognise, and every other shop by name on the person's own page. Names of other shops are stored encrypted with the results and never sent to the AI.
- The AI gets rounded values of what someone owns, with names only for holdings that have a market symbol.

## Penny the agent

Penny looks things up and acts through a fixed list of tools in `shared/agent-tools.js`: open up or compare companies, work out growth, check readiness, quiz, plan, open lessons and games, and change the lesson level or favourite company (with Undo). No tool can move money, trade or contact anyone.

- `shared/agent.js` holds the loop. With AI, the model picks tools for up to four rounds and then answers. The server runs the tools on that person's own data, and the app only applies the two settings.
- Without AI (guests, or no key) a built-in guide reads the request and uses the same tools. The page says it is not AI.
- One question can use up to four AI calls. Each person can ask 60 questions a day.

## Addresses

The app is the Worker `moneyscape`. `moneyscape.pages.dev` is a small Cloudflare Pages project, also named `moneyscape`, whose only file is a `_worker.js` that passes each visit to the Worker through a service binding named `APP`. New versions of the Worker show there at once, and it never needs deploying again.
