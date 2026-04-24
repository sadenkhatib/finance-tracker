# Clarity — Finance Dashboard

## What this project is
A personal finance dashboard at the intersection of SWE and Data Science.
Ingests CSV bank exports from any bank, auto-categorises transactions using
a multi-layer pipeline, lets users correct categories, visualises spending
trends, and surfaces AI-powered insights on spending behaviour.

Target: something a stranger would actually use. Clean UI, smart categorisation,
non-obvious AI insights. Not another Mint clone.

## Stack
- Frontend: React + TypeScript + Vite
- Backend: FastAPI (Python 3.11+)
- Styling: TailwindCSS
- Visualisations: Recharts
- Data manipulation: pandas
- AI/LLM: Gemini API (free tier) — no OpenAI, no Anthropic API calls
- Database: Supabase (coming soon)
- No Streamlit — fully migrated away

## Folder structure
clarity/
├── backend/
│   ├── main.py                  — FastAPI app entry point
│   ├── routers/
│   │   ├── transactions.py      — POST /upload, GET /transactions
│   │   ├── corrections.py       — POST /corrections
│   │   └── insights.py          — GET /insights (AI layer)
│   ├── categoriser.py           — multi-layer categorisation pipeline
│   ├── mapper.py                — smart CSV column mapper, multi-bank
│   ├── corrections.py           — correction storage and lookup
│   └── data/
│       └── sample.csv           — realistic messy sample data for dev
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── TransactionTable.tsx
│   │   │   ├── Charts.tsx
│   │   │   └── InsightChips.tsx
│   │   ├── hooks/
│   │   │   └── useTransactions.ts
│   │   ├── types/
│   │   │   └── index.ts         — shared TypeScript types
│   │   └── api/
│   │       └── client.ts        — all fetch calls to FastAPI
│   └── vite.config.ts
└── CLAUDE.md

## Categories
Groceries, Dining, Transport, Entertainment, Subscriptions, Shopping,
Health, Travel, Utilities, Income, Other

## Normalised transaction schema
Every transaction after mapping must have:
- date: string (ISO format)
- description: string (raw from CSV)
- amount: float (negative = expense, positive = income)
- category: string (from categories list above)
- corrected: bool (true if user manually corrected it)
- merchant: string (cleaned merchant name, derived from description)

## Categorisation pipeline — strict layer order
1. User corrections lookup (corrections.py) — highest priority
2. MCC code matching — if CSV includes MCC column
3. Keyword regex patterns — broad terms not specific merchant names
4. Gemini API fallback — batched (20 at a time), cached by merchant string

Never hardcode specific merchant names. Regex patterns match fragments
e.g. r"(pizza|burger|grill|bistro|restaurant)" not "PIZZA HUT".

## What makes this stand out — core differentiators
1. Multi-bank CSV support — mapper.py fingerprints headers, date formats,
   column names. Works on any export without user setup.
2. Categorisation pipeline — free layers first, LLM only as fallback.
   Corrections are learned and shared across uploads.
3. AI insights layer — specific, non-obvious observations on spending
   patterns. Not "you spent £340 on dining" but "you spend 60% more
   the week after payday". Returned as short chips, not paragraphs.
4. Data Science layer — anomaly detection, recurring transaction
   identification, month-over-month trend modelling, merchant clustering.

## Team split
- Frontend (React, UI, Recharts visualisations) — [your name]
- Backend + Data Science (FastAPI, categorisation, insights, pandas) — [friend's name]

## AI/LLM rules
- Use Gemini API (free tier) only
- Never suggest OpenAI or Anthropic API calls
- All LLM calls go through a single helper in categoriser.py
- Batch calls, never per-transaction
- Cache results by merchant string so same merchant never costs twice
- Gemini API key stored in .env, never hardcoded

## Coding conventions
- Python 3.11+, typed with type hints everywhere
- TypeScript strict mode — no any types
- pandas for all data manipulation in backend
- All API calls from frontend go through src/api/client.ts only
- FastAPI routers are thin — business logic lives in categoriser.py/mapper.py
- Keep categoriser layers in strict order, never skip layers
- Commit per feature, small PRs, descriptive commit messages

## UI Design reference
Replicate Finance Tracker Web.html exactly for visual style.
Colours, dark sidebar, typography, spacing, component patterns all come
from that file. Do not deviate from it.

## Current status
- Migrating from Streamlit to React + FastAPI
- Existing Python logic (categoriser.py, mapper.py, corrections.py) stays
- Scaffolding new folder structure first
- Frontend to be built from HTML prototype

## Environment
- .env file at root — GEMINI_API_KEY
- Never commit .env
- .gitignore must cover .env, node_modules, __pycache__, venv

## What we are NOT doing
- No Streamlit
- No OpenAI or paid APIs
- No hardcoded merchant names
- No TypeScript any types
- No business logic in FastAPI routers

## API contract
POST /upload — returns { transactions: Transaction[] }
GET /transactions — returns { transactions: Transaction[] }
POST /corrections — body: { id: string, category: string }
GET /insights — returns { insights: string[] }

## Transaction type
{
  id: string
  date: string
  description: string
  merchant: string
  amount: float
  category: string
  corrected: boolean
}
