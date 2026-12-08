# Clarity — Personal Finance Dashboard

A personal finance web app that ingests bank CSV exports, automatically categorises transactions, tracks budgets, and surfaces spending insights.

## What it does

- **Upload any bank CSV** — works with Barclays, Chase, Revolut, Bank of America, and others without any manual setup. A smart mapper fingerprints the column names and date formats automatically.
- **Auto-categorises transactions** — runs through a pipeline: user corrections first, then keyword matching, then a Gemini AI fallback for anything it can't match. Same merchant is never categorised twice.
- **Learn from corrections** — click any category badge in the transactions table to correct it. The correction is saved and applied to future uploads.
- **Dashboard** — net balance, monthly income/spending, net savings, 7-month income vs spending chart, spending by category donut, and recent transactions.
- **Transactions** — full searchable, filterable, sortable table with inline category correction and delete confirmation.
- **Budgets** — per-category monthly budget limits with progress bars. Limits are editable and saved locally.
- **Analytics** — 7-month trend chart, spending mix donut, and horizontal category breakdown.
- **AI insights** — short chips on the dashboard that surface non-obvious patterns (e.g. weekend vs weekday spending, month-over-month changes, recurring merchants).
- **Auth** — email/password sign up and login via Supabase. Session persists across refreshes. Settings page to update your name and password.

## Stack

- **Frontend** — React 18, TypeScript, Vite, Recharts
- **Backend** — FastAPI (Python 3.11), pandas
- **Auth & DB** — Supabase
- **AI** — Gemini API (free tier) for transaction categorisation fallback

## Running locally

Requires Python 3.11+, Node.js, and a `.env` file at the root with:

```
GEMINI_API_KEY=
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

One-time setup from the project root:

```
python3 -m venv venv
venv/bin/pip install -r requirements.txt
npm install && npm install --prefix frontend
```

Then:

```
npm run dev
```

This starts both the FastAPI backend on port 8000 and the Vite frontend on port 5173.
