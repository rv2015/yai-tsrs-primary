# Moneyscape

Learn money and investing from your own numbers, in 3D games or guided lessons.

- **Overview:** reads 90 days of bank data through Plaid, then shows spending, repeating payments, card debt and safety net.
- **3D games:** Market City (invest for ten simulated years, crash included) and Money Drive (ten everyday money choices).
- **Normal mode:** six lessons with quizzes, plus a growth calculator.
- **Coach:** an AI model that answers using rounded monthly totals.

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
- The AI receives the learner's messages and rounded totals, only after they agree. It gets no names, shops, dates or accounts.
- Plaid access is read-only (the transactions product). The app cannot move money.

## Before real users

This is a prototype. It still needs sign-in, encrypted token storage, a privacy policy, Plaid production approval, a legal review of the financial content, and an age and parental consent plan if children will use it.

Market returns in the games are simulated teaching assumptions, not forecasts. See `shared/market.js`.
