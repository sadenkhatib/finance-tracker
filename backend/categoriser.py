"""Multi-layer categorisation pipeline.

Layers run in strict order; the first one that answers wins:

1. correction — the user's own fix for this merchant
2. bank       — the bank's category column, or an MCC code
3. keyword    — generic word fragments ("pharmacy", "restaurant"), never brands
4. sign       — money in with no other match is Income
5. cache      — a previous Gemini answer for this merchant (shared, free)
6. llm        — Gemini, batched 20 merchants at a time
7. default    — "Other" when nothing else could decide

Free layers come first so the LLM only sees what they can't handle, and each
merchant costs at most one LLM lookup ever.
"""

import json
import logging
import os
import re
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Literal

from backend.mapper import merchant_key, normalise_merchant
from backend.models import CATEGORIES

log = logging.getLogger(__name__)

Source = Literal["correction", "bank", "keyword", "sign", "cache", "llm", "default"]

_VALID: frozenset[str] = frozenset(CATEGORIES)
_LLM_BATCH = 20
_DEFAULT_MODEL = "gemini-3.5-flash-lite"


@dataclass(frozen=True)
class Decision:
    category: str
    source: Source


# ── Layer 2: bank-provided category / MCC ─────────────────────────────────────

# Category labels banks put in their exports, mapped onto ours. Matched on
# lowercased exact text; anything unknown falls through to the next layer.
BANK_CATEGORY_MAP: dict[str, str] = {
    # Groceries
    "groceries": "Groceries",
    "grocery": "Groceries",
    "supermarkets": "Groceries",
    # Dining
    "food & drink": "Dining",
    "food & dining": "Dining",
    "restaurants": "Dining",
    "fast food": "Dining",
    "coffee shops": "Dining",
    "alcohol & bars": "Dining",
    "eating out": "Dining",
    "dining": "Dining",
    "takeaways": "Dining",
    # Transport
    "gas": "Transport",
    "gas & fuel": "Transport",
    "fuel": "Transport",
    "transportation": "Transport",
    "transport": "Transport",
    "auto & transport": "Transport",
    "automotive": "Transport",
    "parking": "Transport",
    "public transportation": "Transport",
    "ride share": "Transport",
    # Entertainment
    "entertainment": "Entertainment",
    "movies & dvds": "Entertainment",
    "music": "Entertainment",
    "games": "Entertainment",
    "arts": "Entertainment",
    # Subscriptions
    "subscriptions": "Subscriptions",
    "television": "Subscriptions",
    "streaming": "Subscriptions",
    "electronics & software": "Subscriptions",
    # Shopping
    "shopping": "Shopping",
    "home improvement": "Shopping",
    "home": "Shopping",
    "clothing": "Shopping",
    "electronics": "Shopping",
    "general merchandise": "Shopping",
    # Health
    "health & beauty": "Health",
    "health & fitness": "Health",
    "health & wellness": "Health",
    "health": "Health",
    "haircut": "Health",
    "personal care": "Health",
    "pharmacy": "Health",
    "gym": "Health",
    "doctor": "Health",
    # Travel
    "travel": "Travel",
    "hotel": "Travel",
    "air travel": "Travel",
    "holidays": "Travel",
    # Utilities — household bills
    "bills & utilities": "Utilities",
    "utilities": "Utilities",
    # Giving
    "gifts & donations": "Giving",
    "charity": "Giving",
    "charities": "Giving",
    "donations": "Giving",
    "charitable giving": "Giving",
    "mobile phone": "Utilities",
    "internet": "Utilities",
    "auto insurance": "Utilities",
    "insurance": "Utilities",
    "mortgage & rent": "Utilities",
    "bills": "Utilities",
    "phone": "Utilities",
    # Income
    "paycheck": "Income",
    "income": "Income",
    "salary": "Income",
    "interest income": "Income",
    # Card repayments and fees aren't spending in any category. Vague labels
    # like "Payments" are left out on purpose: some banks file payroll under them.
    "credit card payment": "Other",
    "fees & adjustments": "Other",
    "atm": "Other",
    "fees": "Other",
    "bank fees": "Other",
}

# ISO 18245 merchant category code ranges.
_MCC_RANGES: list[tuple[int, int, str]] = [
    (3000, 3299, "Travel"),
    (3351, 3999, "Travel"),
    (4511, 4511, "Travel"),
    (4722, 4723, "Travel"),
    (7011, 7012, "Travel"),
    (7512, 7512, "Travel"),
    (4111, 4131, "Transport"),
    (4784, 4784, "Transport"),
    (5541, 5542, "Transport"),
    (7523, 7523, "Transport"),
    (4812, 4816, "Utilities"),
    (4900, 4900, "Utilities"),
    (4899, 4899, "Subscriptions"),
    (8398, 8398, "Giving"),  # charitable organisations
    (8661, 8661, "Giving"),  # religious organisations
    (5968, 5968, "Subscriptions"),
    (5411, 5422, "Groceries"),
    (5441, 5499, "Groceries"),
    (5811, 5814, "Dining"),
    (5912, 5912, "Health"),
    (7230, 7230, "Health"),
    (7997, 7997, "Health"),
    (8011, 8099, "Health"),
    (7832, 7841, "Entertainment"),
    (7911, 7996, "Entertainment"),
    (7998, 7999, "Entertainment"),
    (5200, 5399, "Shopping"),
    (5600, 5699, "Shopping"),
    (5700, 5735, "Shopping"),
    (5900, 5911, "Shopping"),
    (5940, 5999, "Shopping"),
]


def _bank_match(bank_category: str, mcc: str) -> str | None:
    label = bank_category.strip().lower()
    if label and label in BANK_CATEGORY_MAP:
        return BANK_CATEGORY_MAP[label]
    digits = re.sub(r"\D", "", mcc)
    if len(digits) == 4:
        code = int(digits)
        for low, high, category in _MCC_RANGES:
            if low <= code <= high:
                return category
    return None


# ── Layer 3: generic keywords ─────────────────────────────────────────────────

# Generic words only — no brand names. Brands are learned by the LLM layer once
# and cached, so the rules here stay true for any bank in any country.
CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "Income": [
        "payroll",
        "salary",
        "wages",
        "paycheck",
        "direct dep",
        "direct deposit",
        "refund",
        "reimbursement",
        "dividend",
        "interest paid",
        "cashback",
    ],
    "Groceries": [
        "grocery",
        "groceries",
        "supermarket",
        "superstore",
        "market",
        "mkt",
        "food store",
        "greengrocer",
        "butcher",
        "liquor store",
    ],
    "Dining": [
        "restaurant",
        "pizza",
        "burger",
        "sushi",
        "cafe",
        "coffee",
        "espresso",
        "diner",
        "deli",
        "grill",
        "bistro",
        "brasserie",
        "tavern",
        "pub",
        "bar & grill",
        "bakery",
        "taco",
        "burrito",
        "ramen",
        "noodle",
        "steakhouse",
        "bbq",
        "barbecue",
        "takeaway",
        "eatery",
        "kitchen",
        "food truck",
        "brewing",
        "brewery",
        "sandwich",
        "bagel",
        "smoothie",
    ],
    "Transport": [
        "fuel",
        "petrol",
        "gas station",
        "service station",
        "taxi",
        "cab",
        "parking",
        "toll",
        "transit",
        "metro",
        "railway",
        "rail",
        "train",
        "bus",
        "tram",
        "ferry",
        "ride",
        "rides",
        "trip",
        "travel charge",
        "car wash",
    ],
    "Entertainment": [
        "cinema",
        "movie",
        "movies",
        "theatre",
        "theater",
        "concert",
        "tickets",
        "bowling",
        "arcade",
        "museum",
        "gaming",
        "games",
        "escape room",
        "golf",
    ],
    "Subscriptions": [
        "subscription",
        "membership",
        "streaming",
        "storage",
        "premium",
        "monthly plan",
    ],
    "Shopping": [
        "hardware",
        "home improvement",
        "department store",
        "electronics",
        "clothing",
        "apparel",
        "outlet",
        "boutique",
        "marketplace",
        "mktp",
        "bookstore",
        "supercenter",
    ],
    "Health": [
        "pharmacy",
        "chemist",
        "doctor",
        "hospital",
        "clinic",
        "dental",
        "dentist",
        "gym",
        "fitness",
        "medical",
        "optician",
        "optometrist",
        "barber",
        "barbershop",
        "salon",
        "haircut",
        "physio",
        "therapy",
        "health",
    ],
    "Travel": [
        "airline",
        "airlines",
        "airways",
        "flight",
        "hotel",
        "motel",
        "hostel",
        "airport",
        "car rental",
        "car hire",
        "resort",
        "vacation",
    ],
    "Giving": [
        "donation",
        "donations",
        "donate",
        "charity",
        "charities",
        "charitable",
        "relief",
        "appeal",
        "foundation",
        "fundraiser",
        "fundraising",
        "mosque",
        "masjid",
        "islamic center",
        "church",
        "parish",
        "ministries",
        "temple",
        "synagogue",
        "gurdwara",
        "zakat",
        "sadaqah",
        "tithe",
        "tithing",
    ],
    "Utilities": [
        "electric",
        "electricity",
        "energy",
        "power company",
        "water",
        "gas company",
        "gas bill",
        "broadband",
        "internet",
        "wireless",
        "mobile",
        "phone",
        "airtime",
        "utilities",
        "utility",
        "council tax",
        "insurance",
        "mortgage",
        "rent",
        "cable",
        "telecom",
        "bill pmt",
        "bill payment",
    ],
}

# Money moving between accounts or people: card repayments, transfers and
# person-to-person payments. Not spending or income in any category, and checked
# before the other keywords so "PAYMENT THANK YOU-MOBILE" isn't read as a phone bill.
# Catching these here also means names of people paid never reach the LLM.
_TRANSFER = re.compile(
    r"\b(?:payment\s*-?\s*thank\s*you|thank\s*you\s*for\s*(?:your\s*)?payment|payment\s+received|"
    r"automatic\s+payment\s*-\s*thank|credit\s+card\s+payment|card\s+ending\s+in|"
    r"transfer|zelle|venmo|cash\s*app|withdrawal|wire|real\s*-?\s*time\s+payment|"
    # Bank charges only: "CLUB FEES" or "MEMBERSHIP FEE" are real purchases.
    r"(?:service|monthly|maintenance|overdraft|nsf|insufficient\s+funds|returned\s+item|"
    r"foreign\s+transaction|international\s+transaction|atm|wire)\s+(?:charge|fees?))\b",
    re.IGNORECASE,
)

# Person-to-person apps. Filed as Other (Clarity can't tell rent from paying a
# friend back), but Cashflow still counts them as money out and in.
PERSON_PAYMENT = re.compile(r"\b(?:zelle|venmo|cash\s*app)\b", re.IGNORECASE)

_PATTERNS: dict[str, re.Pattern[str]] = {
    category: re.compile(r"\b(?:" + "|".join(re.escape(w) for w in words) + r")\b", re.IGNORECASE)
    for category, words in CATEGORY_KEYWORDS.items()
}


_ORG_SITE = re.compile(r"\.org\b", re.IGNORECASE)


def _keyword_match(description: str) -> str | None:
    if _TRANSFER.search(description):
        return "Other"
    for category, pattern in _PATTERNS.items():
        if pattern.search(description):
            return category
    # Charities nearly always use .org web addresses ("WWW.SOMECHARITY.ORG").
    if _ORG_SITE.search(description):
        return "Giving"
    return None


# ── Layer 6: Gemini (the only place the LLM is called) ────────────────────────


def _llm_categorise(merchants: list[str]) -> dict[str, str]:
    """Categorise up to 20 merchant names in one Gemini call.

    Only cleaned merchant names are sent — never amounts, dates or account
    details. Returns {} if Gemini isn't configured or the call fails (e.g. the
    free-tier rate limit), so callers fall back to "Other".
    """
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key or not merchants:
        return {}
    try:
        from google import genai
        from google.genai import types
    except ImportError:
        return {}

    options = ", ".join(c for c in CATEGORIES)
    prompt = (
        "You categorise merchants from bank statements.\n"
        f"Allowed categories: {options}.\n"
        "Giving is for charities, donations and places of worship.\n"
        "Use Other only for transfers, fees or merchants you genuinely cannot place.\n"
        "Return a JSON array with one object per merchant, in the same order: "
        '[{"id": 0, "category": "..."}]\n\n'
        f"Merchants:\n{json.dumps([{'id': i, 'merchant': m} for i, m in enumerate(merchants)])}"
    )
    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=os.environ.get("GEMINI_MODEL", _DEFAULT_MODEL),
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json", temperature=0
            ),
        )
        parsed = json.loads(response.text or "[]")
    except Exception as exc:  # rate limit, network, bad JSON — never fail the upload
        log.warning("Gemini categorisation failed: %s", exc)
        return {}

    result: dict[str, str] = {}
    if not isinstance(parsed, list):
        return result
    for item in parsed:
        if not isinstance(item, dict):
            continue
        idx, category = item.get("id"), item.get("category")
        if isinstance(idx, int) and 0 <= idx < len(merchants) and category in _VALID:
            result[merchants[idx]] = str(category)
    return result


# ── Pipeline ──────────────────────────────────────────────────────────────────

CacheLookup = Callable[[list[str]], dict[str, str]]
CacheStore = Callable[[dict[str, str]], None]


def categorise_transactions(
    descriptions: Sequence[str],
    amounts: Sequence[float] | None = None,
    bank_categories: Sequence[str] | None = None,
    mccs: Sequence[str] | None = None,
    corrections: dict[str, str] | None = None,
    cache_lookup: CacheLookup | None = None,
    cache_store: CacheStore | None = None,
    use_llm: bool = True,
    bank_history: dict[str, str] | None = None,
) -> list[Decision]:
    """Run every transaction through the layers in order. Returns one Decision
    per description, recording both the category and which layer chose it.
    With use_llm=False nothing is sent to Gemini: unplaced merchants become Other.
    bank_history maps merchant keys to the category the user's bank gave them in
    earlier uploads, so a merchant labelled on a card export keeps that label
    when it shows up unlabelled in a checking export."""
    n = len(descriptions)
    amounts = amounts if amounts is not None else [0.0] * n
    bank_categories = bank_categories if bank_categories is not None else [""] * n
    mccs = mccs if mccs is not None else [""] * n
    corrections = corrections or {}

    decisions: list[Decision | None] = [None] * n
    keys = [merchant_key(d) for d in descriptions]
    pending: dict[str, list[int]] = {}  # merchant key → rows still undecided

    for i, desc in enumerate(descriptions):
        key = keys[i]
        if key in corrections:
            decisions[i] = Decision(corrections[key], "correction")
        elif (bank := _bank_match(str(bank_categories[i] or ""), str(mccs[i] or ""))) is not None:
            decisions[i] = Decision(bank, "bank")
        elif (kw := _keyword_match(desc)) is not None:
            decisions[i] = Decision(kw, "keyword")
        elif amounts[i] > 0:
            decisions[i] = Decision("Income", "sign")
        elif key:
            pending.setdefault(key, []).append(i)
        else:
            decisions[i] = Decision("Other", "default")

    # The bank's own label for the same merchant, from this file or earlier ones,
    # before asking the shared cache or Gemini.
    bank_by_key = dict(bank_history or {})
    for i, d in enumerate(decisions):
        if d is not None and d.source == "bank":
            bank_by_key[keys[i]] = d.category
    for key in [k for k in pending if k in bank_by_key]:
        for i in pending.pop(key):
            decisions[i] = Decision(bank_by_key[key], "bank")

    if pending and cache_lookup is not None:
        try:
            for key, category in cache_lookup(list(pending)).items():
                for i in pending.pop(key, []):
                    decisions[i] = Decision(category, "cache")
        except Exception as exc:
            log.warning("Merchant cache lookup failed: %s", exc)

    if pending and use_llm:
        # Send readable names (better LLM accuracy), remember which key each came from.
        names = {key: normalise_merchant(descriptions[rows[0]]) for key, rows in pending.items()}
        learned: dict[str, str] = {}
        todo = list(pending)
        for start in range(0, len(todo), _LLM_BATCH):
            batch = todo[start : start + _LLM_BATCH]
            answers = _llm_categorise([names[k] for k in batch])
            if not answers:
                break  # Gemini unavailable or rate-limited: stop and default the rest
            for key in batch:
                if names[key] in answers:
                    learned[key] = answers[names[key]]
        for key, category in learned.items():
            for i in pending.pop(key):
                decisions[i] = Decision(category, "llm")
        if learned and cache_store is not None:
            try:
                cache_store(learned)
            except Exception as exc:
                log.warning("Merchant cache write failed: %s", exc)

    # Money out can't be income, whatever a lookup said ("INCOMING WIRE FEE").
    # The user's own corrections are left as they are.
    return [
        Decision("Other", d.source)
        if d is not None and d.category == "Income" and amounts[i] < 0 and d.source != "correction"
        else d
        if d is not None
        else Decision("Other", "default")
        for i, d in enumerate(decisions)
    ]


def categorise(description: str, corrections: dict[str, str] | None = None) -> str:
    """Single-transaction convenience wrapper (no cache, no amount)."""
    return categorise_transactions([description], corrections=corrections)[0].category
