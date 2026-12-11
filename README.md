# Clarity

**See where your money goes.** Upload the CSV export from your bank and Clarity
cleans up the merchant names, puts every transaction in a category, and shows
your spending, cashflow, budgets and patterns you wouldn't spot yourself.

**[Open Clarity](https://clarityfinancetracker.vercel.app)**, or try the demo there without an account.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="frontend/public/previews/laptop-dark.webp">
  <img alt="Clarity's dashboard on a laptop" src="frontend/public/previews/laptop-light.webp">
</picture>

## What it does

- **Works with any bank's CSV.** Clarity recognises the columns, date formats
  and quirks of different exports (Chase, Bank of America, Barclays, Revolut and
  others) with no setup. It turns bank shorthand like `SQ *NORTHSIDE COFFEE 0423`
  into "Northside Coffee".
- **Categorises for you, and learns.** Change a category once and every past
  and future transaction at that merchant follows. Labels your bank already
  gives a merchant are reused across files, so a card export teaches Clarity
  about your checking account too.
- **Spending and cashflow.** Monthly trends, spending by category, money in vs
  money out (payments to and from friends included), refunds netted out.
- **Budgets** per category, with progress for the current month.
- **Insights that aren't obvious.** Short notes like "Your spending drops 65% in
  the week after payday" or "On track to spend $510 in December, 15% above your
  usual". Clarity also flags unusual charges and finds recurring payments.
- **Private by design.** Your data is only visible to your account. AI is
  optional: when it's on, only cleaned merchant names are sent, never amounts,
  dates or account details. Delete your data at any time.

<table>
  <tr>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="frontend/public/previews/feature-transactions-dark.webp"><img alt="Categorised transactions" src="frontend/public/previews/feature-transactions-light.webp"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="frontend/public/previews/feature-statistics-dark.webp"><img alt="Spending trends and insights" src="frontend/public/previews/feature-statistics-light.webp"></picture></td>
  </tr>
  <tr>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="frontend/public/previews/feature-cashflow-dark.webp"><img alt="Cashflow, money in vs money out" src="frontend/public/previews/feature-cashflow-light.webp"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="frontend/public/previews/feature-budgets-dark.webp"><img alt="Budgets by category" src="frontend/public/previews/feature-budgets-light.webp"></picture></td>
  </tr>
</table>

## How categorisation works

Each transaction goes through free layers first; AI is only the last resort.

1. **Your corrections** for that merchant
2. **Your bank's own label** or the card network's merchant code (MCC)
3. **Keyword rules** for broad terms ("pharmacy", "airline", "donation"), with
   transfers, card payments and bank fees kept out of spending
4. **Amount sign**: unplaced money in counts as income
5. **Bank labels from your earlier uploads** for the same merchant
6. **A shared list of merchants** already categorised
7. **Google Gemini**, in batches of 20 cleaned merchant names, and only if you
   leave AI on. Answers are cached so a merchant is never looked up twice.

On the sample exports in [`sample_data/`](sample_data), 87% of transactions are
categorised without any AI call.

## Built with

| | |
|---|---|
| Frontend | React 18, TypeScript, Vite, Recharts |
| Backend | FastAPI, pandas (Python 3.11+) |
| Auth and database | Supabase: Postgres with row-level security, email and Google sign-in |
| AI | Google Gemini (free tier), optional |
| Hosting | Vercel (frontend), Render (backend) |
| Quality | pytest, ruff, mypy, ESLint, GitHub Actions CI |

```
backend/     FastAPI app: CSV mapping, categoriser, analytics, routers, tests
frontend/    React app: dashboard, transactions, statistics, budgets, landing page
supabase/    Database schema, row-level security and migrations
scripts/     Demo data builder and landing page screenshot capture
sample_data/ Made-up exports in several bank layouts
```

## Run it locally

You need Python 3.11+, Node.js 20+ and a free [Supabase](https://supabase.com)
project. A [Gemini API key](https://aistudio.google.com/apikey) is optional.

1. Apply the migrations in `supabase/migrations/` to your Supabase project.
2. Create `.env` in the repository root:

   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   GEMINI_API_KEY=your-gemini-key   # optional
   ```

3. Install everything:

   ```bash
   python3 -m venv venv
   venv/bin/pip install -r requirements-dev.txt
   npm install && npm install --prefix frontend
   ```

4. Start the backend (port 8000) and frontend (port 5173) together:

   ```bash
   npm run dev
   ```

Open http://localhost:5173 and upload one of the files in `sample_data/`.

### Tests and checks

```bash
venv/bin/pytest -q
venv/bin/ruff check . && venv/bin/mypy backend
cd frontend && npm run lint && npm run build
```

## Privacy

Read the [privacy policy](https://clarityfinancetracker.vercel.app/privacy) and
[terms](https://clarityfinancetracker.vercel.app/terms). Questions:
clarity.finapp@gmail.com.

## Licence

[MIT](LICENSE)
