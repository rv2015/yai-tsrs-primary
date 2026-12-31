# Moneyscape

Learn how businesses and the stock market work, starting from the companies behind your own spending.

- **Companies:** finds the public companies in 90 days of bank data (through Plaid) and shows how each kind of business makes money.
- **Run the Business (3D):** run a shop, make a profit, sell shares in an IPO, then live with shareholders' expectations.
- **Stock City (3D):** own the industries you buy from, predict how news moves their shares, and see why.
- **Normal mode:** seven lessons with hands-on labs: shares, profit, share prices, a live order book, reading companies, diversification, and a short check before investing.
- **Coach:** an AI model that explains businesses and markets using the learner's own companies. It never recommends a stock.
- **Money Drive (3D):** a short extra on debt, saving and scams.

## Run it

Needs Node.js 22 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://127.0.0.1:5180. Without keys, the app uses sample bank data and built-in tips.

| Setting | What it turns on |
|---|---|
| `PLAID_CLIENT_ID`, `PLAID_SECRET` | Connect my bank. Start with Plaid's free Sandbox and its test login |
| `AI_API_KEY` | The AI coach (Groq by default, or any OpenAI-compatible service) |

Other commands: `npm test`, `npm run build` then `npm start`, and `npm run build:preview` for a single HTML file with sample data.

## Privacy

- Plaid tokens and transactions stay on the server, in memory, and disappear on restart. Transactions are never sent to the browser.
- The AI receives the learner's messages, rounded totals, and the well-known public companies they buy from with a monthly total each, only after they agree. It gets no personal names, dates, accounts, other shops or single transactions.
- Plaid access is read-only (the transactions product). The app cannot move money.

## Before real users

This is a prototype. It still needs sign-in, encrypted token storage, a privacy policy, Plaid production approval, a legal review of the financial content, and an age and parental consent plan if children will use it.

All game news, prices and company accounts are invented. Cost splits are rounded teaching examples. The company list in `shared/business.js` was written by hand, so check tickers and descriptions before launch.
