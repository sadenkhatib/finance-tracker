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
- Database: Supabase 
- No Streamlit — fully migrated away

## Folder structure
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

## Ownership
Solo project — one developer owns the frontend (React, UI, Recharts), the
backend (FastAPI, categorisation pipeline), and the data science / insights layer.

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

## Front end 
- **Invoke the `frontend-design` skill** before writing any frontend code, every session, no exceptions.

- If a reference image is provided: match layout, spacing, typography, and color exactly. Swap in placeholder content (images via `https://placehold.co/`, generic copy). Do not improve or add to the design.
- If no reference image: design from scratch with high craft (see guardrails below).
- Screenshot your output, compare against reference, fix mismatches, re-screenshot. Do at least 2 comparison rounds. Stop only when no visible differences remain or user says so.

- **Dev server:** Vite runs at `http://localhost:5173` via `npm run dev` (or `npm run dev` from project root which starts both backend + frontend via concurrently)
- Check the server is running before screenshotting — if not, start it first.

## Screenshot workflow
- `screenshot.mjs` lives at the project root. Puppeteer is installed at `node_modules/puppeteer`.
- **Always screenshot from the Vite dev server:** `node screenshot.mjs http://localhost:5173`
- Screenshots save automatically to `./screenshots/screenshot-N.png` (auto-incremented, never overwritten).
- Optional label suffix: `node screenshot.mjs http://localhost:5173 label` → `screenshot-N-label.png`
- After screenshotting, read the PNG with the Read tool — Claude can see and analyze the image directly.
- Do at least 2 screenshot → compare → fix passes. Stop only when visually correct or user says so.
- When comparing, be specific: "heading is 32px but should be 24px", "card gap is 16px but should be 24px"
- Check: spacing/padding, font size/weight/line-height, colors (exact hex), alignment, border-radius, shadows

- Always check the `brand_assets/` folder before designing. It may contain logos, color guides, style guides, or images.
- If assets exist there, use them. Do not use placeholders where real assets are available.
- If a logo is present, use it. If a color palette is defined, use those exact values — do not invent brand colors.

- **Colors:** Never use default Tailwind palette (indigo-500, blue-600, etc.). Pick a custom brand color and derive from it.
- **Shadows:** Never use flat `shadow-md`. Use layered, color-tinted shadows with low opacity.
- **Typography:** Never use the same font for headings and body. Pair a display/serif with a clean sans. Apply tight tracking (`-0.03em`) on large headings, generous line-height (`1.7`) on body.
- **Gradients:** Layer multiple radial gradients. Add grain/texture via SVG noise filter for depth.
- **Animations:** Only animate `transform` and `opacity`. Never `transition-all`. Use spring-style easing.
- **Interactive states:** Every clickable element needs hover, focus-visible, and active states. No exceptions.
- **Images:** Add a gradient overlay (`bg-gradient-to-t from-black/60`) and a color treatment layer with `mix-blend-multiply`.
- **Spacing:** Use intentional, consistent spacing tokens — not random Tailwind steps.
- **Depth:** Surfaces should have a layering system (base → elevated → floating), not all sit at the same z-plane.

- Do not add sections, features, or content not in the reference
- Do not "improve" a reference design — match it
- Do not stop after one screenshot pass
- Do not use `transition-all`
- Do not use default Tailwind blue/indigo as primary color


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
POST /transactions/upload — multipart `file` (CSV), returns Transaction[]
GET /transactions — returns Transaction[]
POST /corrections — body: { transaction_id: string, category: string }
GET /corrections/categories — returns string[]
GET /insights — returns Insight[] ({ id: string, text: string, type: "positive" | "negative" | "neutral" })
GET /health — returns { status: "ok" }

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
