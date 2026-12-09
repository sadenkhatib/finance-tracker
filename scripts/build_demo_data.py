"""Build the demo dataset shown at /?demo.

Generates six months of made-up but realistic transactions in raw bank-export
form, runs them through the real categorisation pipeline (Gemini switched off,
so only the free layers run) and the real analytics/insights code, and writes
the result to frontend/src/demo/demo.json.

    venv/bin/python scripts/build_demo_data.py

Deterministic: the same seed always produces the same file.
"""

from __future__ import annotations

import json
import os
import random
import sys
import uuid
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ.pop("GEMINI_API_KEY", None)  # demo must never call the LLM

from backend.analytics import build_analytics, build_insights  # noqa: E402
from backend.categoriser import categorise_transactions  # noqa: E402
from backend.mapper import derive_merchant, merchant_key  # noqa: E402
from backend.models import Transaction  # noqa: E402

OUT = ROOT / "frontend" / "src" / "demo" / "demo.json"
START = date(2026, 5, 1)
END = date(2026, 11, 30)
NAMESPACE = uuid.UUID("6f1c2a4e-9d0b-4c3e-8a57-1b2c3d4e5f60")

main_rng = random.Random(20261209)
# The first month has its own stream so adding it left later months unchanged.
first_rng = random.Random(20260501)
rng = main_rng


@dataclass
class Row:
    day: date
    description: str
    amount: float  # negative = money out


rows: list[Row] = []


def add(day: date, description: str, amount: float) -> None:
    rows.append(Row(day, description, round(amount, 2)))


def months() -> list[date]:
    out, d = [], START
    while d <= END:
        out.append(d)
        d = date(d.year + (d.month == 12), d.month % 12 + 1, 1)
    return out


def on(month: date, day: int) -> date:
    return month.replace(day=min(day, 28 if month.month == 2 else 30))


def payday(d: date) -> date:
    while d.weekday() >= 5:  # pay on the Friday before a weekend
        d -= timedelta(days=1)
    return d


def days_in(month: date) -> list[date]:
    out, d = [], month
    while d.month == month.month and d <= END:
        out.append(d)
        d += timedelta(days=1)
    return out


def after_payday(d: date) -> bool:
    return d.day <= 7 or 15 <= d.day <= 21


DINING = [
    ("SQ *BLUE BOTTLE COFFEE", 4.75, 7.5),
    ("CHIPOTLE 2291", 11.5, 15.8),
    ("DOORDASH*THAI BASIL", 27.0, 44.0),
    ("SWEETGREEN BLEECKER", 13.9, 17.5),
    ("TST* LUCA TRATTORIA", 46.0, 92.0),
    ("SHAKE SHACK 1042", 14.0, 24.0),
]
GROCERIES = [
    ("TRADER JOE'S #552", 38.0, 96.0),
    ("WHOLEFDS MKT #10234", 42.0, 118.0),
    ("KEY FOOD SUPERMARKET", 18.0, 46.0),
]
TRANSPORT = [
    ("UBER *TRIP HELP.UBER.COM", 11.0, 31.0),
    ("LYFT *RIDE SAT 8PM", 13.0, 26.0),
    ("MTA*NYCT PAYGO", 2.9, 2.9),
]
SHOPPING = [
    ("AMAZON MKTPL*2K4L19", 14.0, 82.0),
    ("TARGET 00012345", 22.0, 74.0),
    ("UNIQLO USA 5TH AVE", 29.9, 89.0),
]

for m in months():
    rng = first_rng if m == START else main_rng
    # Income: paid on the 15th and the last working day of the month
    add(payday(on(m, 15)), "PAYROLL DIRECT DEP NORTHWIND LABS", 2150.00)
    add(payday(days_in(m)[-1]), "PAYROLL DIRECT DEP NORTHWIND LABS", 2150.00)

    # Bills and subscriptions
    add(on(m, 12), "CON EDISON BILL PAYMENT", -rng.uniform(64, 128))
    add(on(m, 18), "VERIZON WIRELESS AUTOPAY", -85.00)
    add(on(m, 22), "SPECTRUM INTERNET AUTOPAY", -69.99)
    add(on(m, 5), "NETFLIX.COM 866-579-7172", -15.49)
    add(on(m, 9), "SPOTIFY USA 877-778-1161", -11.99)
    add(on(m, 14), "APPLE.COM/BILL ICLOUD", -2.99)
    add(on(m, 17), "PLANET FITNESS CLUB FEES", -24.99)

    for d in days_in(m):
        weekend = d.weekday() >= 5
        boost = (1.45 if after_payday(d) else 1.0) * (1.35 if weekend else 1.0)

        if rng.random() < 0.42 * boost:
            name, lo, hi = rng.choice(DINING)
            add(d, name, -rng.uniform(lo, hi))
        if d.weekday() in (2, 6) and rng.random() < 0.85:
            name, lo, hi = rng.choice(GROCERIES)
            add(d, name, -rng.uniform(lo, hi))
        if rng.random() < 0.30:
            name, lo, hi = rng.choice(TRANSPORT)
            add(d, name, -rng.uniform(lo, hi))
        if rng.random() < 0.07 * boost:
            name, lo, hi = rng.choice(SHOPPING)
            add(d, name, -rng.uniform(lo, hi))
        if weekend and rng.random() < 0.12:
            add(d, "AMC THEATRES 1204", -rng.uniform(16, 34))
        if rng.random() < 0.03:
            add(d, "CVS/PHARMACY #04471", -rng.uniform(8, 42))

    if m.month in (7, 10):
        add(on(m, 20), "STEAM PURCHASE 425-889-9642", -19.99)

# One-offs that give the analytics something to find
add(date(2026, 8, 7), "DELTA AIR LINES 0062391", -412.60)
add(date(2026, 8, 14), "MARRIOTT HOTEL LISBON", -538.20)
add(date(2026, 8, 16), "AIRBNB * HM4K2XQ", -186.00)
add(date(2026, 9, 26), "TICKETMASTER *LIVE NATION", -128.50)
add(date(2026, 10, 17), "TST* THE GRAND BRASSERIE", -214.00)
add(date(2026, 11, 28), "BEST BUY 00001234", -349.99)

rows.sort(key=lambda r: (r.day, r.description))

descriptions = [r.description for r in rows]
amounts = [r.amount for r in rows]
decisions = categorise_transactions(descriptions, amounts=amounts)

# The real app sends merchants the free layers can't name to Gemini. The demo
# runs offline, so these stand in for Gemini's (cached) answers. They are not
# marked as corrections.
GEMINI_STANDIN = {
    "NETFLIX.COM 866-579-7172": "Subscriptions",
    "SPOTIFY USA 877-778-1161": "Subscriptions",
    "DOORDASH*THAI BASIL": "Dining",
    "AMAZON MKTPL*2K4L19": "Shopping",
    "CHIPOTLE 2291": "Dining",
    "SHAKE SHACK 1042": "Dining",
    "TST* LUCA TRATTORIA": "Dining",
    "SWEETGREEN BLEECKER": "Dining",
    "AMC THEATRES 1204": "Entertainment",
    "STEAM PURCHASE 425-889-9642": "Entertainment",
    "TICKETMASTER *LIVE NATION": "Entertainment",
    "TRADER JOE'S #552": "Groceries",
    "UNIQLO USA 5TH AVE": "Shopping",
    "TARGET 00012345": "Shopping",
    "BEST BUY 00001234": "Shopping",
    "APPLE.COM/BILL ICLOUD": "Shopping",
    "MTA*NYCT PAYGO": "Transport",
    "DELTA AIR LINES 0062391": "Travel",
    "AIRBNB * HM4K2XQ": "Travel",
}

# A correction the demo user made by hand, so the "Corrected" tag shows up.
USER_CORRECTIONS = {
    "APPLE.COM/BILL ICLOUD": "Subscriptions",
}

transactions: list[Transaction] = []
report: dict[str, tuple[str, str]] = {}
seen: dict[tuple[date, str, float], int] = {}
for row, decision in zip(rows, decisions, strict=True):
    category, corrected, source = decision.category, False, decision.source
    if source == "default":
        assert row.description in GEMINI_STANDIN, f"no category for {row.description}"
        category, source = GEMINI_STANDIN[row.description], "gemini*"
    if row.description in USER_CORRECTIONS:
        category, corrected, source = USER_CORRECTIONS[row.description], True, "correction"
    key = (row.day, row.description, row.amount)
    seen[key] = seen.get(key, 0) + 1
    tx_id = str(uuid.uuid5(NAMESPACE, f"{key}{seen[key]}"))
    transactions.append(
        Transaction(
            id=tx_id,
            date=row.day.isoformat(),
            description=row.description,
            amount=row.amount,
            category=category,
            corrected=corrected,
            merchant=derive_merchant(row.description),
            currency="USD",
        )
    )
    report[row.description] = (category, source)

transactions.sort(key=lambda t: t.date, reverse=True)

BUDGETS = [
    ("Dining", 320),
    ("Groceries", 450),
    ("Transport", 140),
    ("Shopping", 220),
    ("Entertainment", 90),
    ("Utilities", 260),
    ("Subscriptions", 40),
    ("Health", 80),
]

payload = {
    "generated_by": "scripts/build_demo_data.py",
    "transactions": [t.model_dump() for t in transactions],
    "analytics": build_analytics(transactions).model_dump(),
    "insights": [i.model_dump() for i in build_insights(transactions)],
    "budgets": [{"category": c, "limit": float(v)} for c, v in BUDGETS],
}

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(payload, indent=1) + "\n")

if "--report" in sys.argv:
    for desc, (cat, src) in sorted(report.items(), key=lambda kv: kv[1]):
        print(f"{cat:14} {src:10} {desc}  [{merchant_key(desc)}]")
print(f"Wrote {len(transactions)} transactions to {OUT.relative_to(ROOT)}")
print("Insights:", *[i.text for i in build_insights(transactions)], sep="\n  ")
