import json
import os
import re

from backend.mapper import merchant_key

# Categories match CLAUDE.md exactly.
# Patterns use fragments, never full merchant names.
CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "Groceries": [
        "grocery", "groceries", "supermarket", "tesco", "waitrose", "sainsbury",
        "whole foods", "trader joe", "aldi", "lidl", "asda", "morrisons",
        "co-op", "coop", "marks & spencer food", "m&s food", "spar",
        "produce", "greengrocer", "farmshop",
    ],
    "Dining": [
        "restaurant", "pizza", "burger", "sushi", "thai", "cafe", "diner",
        "doordash", "ubereats", "grubhub", "deliveroo", "just eat",
        "bistro", "brasserie", "takeaway", "take-away",
        "grill", "pub ", "brunch", "deli", "bbq", "barbecue", "seafood",
        "taco", "burrito", "bakery", "bagel", "sandwich", "noodle",
        "ramen", "steakhouse", "steak", "tavern", "smoothie", "juice bar",
        "coffee", "espresso", "patisserie",
    ],
    "Transport": [
        "fuel", "petrol", "gas station", "forecourt",
        "uber", "lyft", "taxi", "cab ", "parking", "toll ", "transit",
        "metro", "tube ", "bus ", "tram", "train", "railway", "rail ",
        "ferry", "oyster", "tfl ", "national rail", "eurostar",
        "autozone", "jiffy lube",
    ],
    "Entertainment": [
        "cinema", "movies", "theatre", "theater", "concert", "ticketmaster",
        "xbox", "playstation", "steam ", "twitch", "audible",
        "amusement", "bowling", "escape room", "arcade",
    ],
    "Subscriptions": [
        "netflix", "spotify", "hulu", "disney+", "apple music", "amazon prime",
        "youtube premium", "apple one", "icloud", "dropbox", "adobe",
        "microsoft 365", "office 365", "nintendo switch online",
        "subscription", "recurring",
    ],
    "Shopping": [
        "amazon", "target", "walmart", "costco", "ebay", "etsy", "best buy",
        "home depot", "ikea", "zara", "h&m", "nordstrom", "macy",
        "gap ", "old navy", "asos", "next ", "primark", "argos",
        "hardware store", "department store",
    ],
    "Health": [
        "pharmacy", "chemist", "doctor", "hospital", "clinic", "dentist",
        "gym", "fitness", "medical", "optician", "barbershop", "salon",
        "haircut", "physio", "therapist", "dental",
    ],
    "Travel": [
        "airline", "flight", "hotel", "airbnb", "booking.com", "expedia",
        "marriott", "hilton", "ibis", "premier inn", "hertz", "enterprise",
        "car hire", "car rental", "airport", "lounge",
    ],
    "Utilities": [
        "electric", "electricity", "water bill", "gas bill", "broadband",
        "internet", "wifi", "phone bill", "mobile plan",
        "at&t", "verizon", "t-mobile", "comcast", "bt ", "sky ", "virgin media",
        "council tax", "sewage", "waste", "heating",
    ],
    "Income": [
        "payroll", "salary", "wages", "direct deposit", "transfer in",
        "refund", "reimbursement", "dividend", "interest paid", "cashback",
        "bacs credit", "faster payment received",
    ],
}

_PATTERNS: dict[str, re.Pattern[str]] = {
    cat: re.compile("|".join(re.escape(kw) for kw in kws), re.IGNORECASE)
    for cat, kws in CATEGORY_KEYWORDS.items()
}

_VALID_CATEGORIES: frozenset[str] = frozenset(CATEGORY_KEYWORDS.keys()) | {"Other"}


def _keyword_match(description: str) -> str | None:
    for category, pattern in _PATTERNS.items():
        if pattern.search(description):
            return category
    return None


def _llm_categorise(descriptions: list[str]) -> dict[str, str]:
    try:
        from google import genai  # type: ignore[import-untyped]
    except ImportError:
        return {d: "Other" for d in descriptions}

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        return {d: "Other" for d in descriptions}

    client = genai.Client(api_key=api_key)
    cats = ", ".join(f'"{c}"' for c in sorted(_VALID_CATEGORIES))
    payload = json.dumps([{"id": i, "description": d} for i, d in enumerate(descriptions)])

    prompt = (
        f"Categorise each bank transaction into exactly one of: {cats}.\n\n"
        f"Transactions:\n{payload}\n\n"
        'Respond with only a JSON array: [{"id": 0, "category": "..."}, ...]'
    )

    response = client.models.generate_content(model="gemini-1.5-flash", contents=prompt)
    raw = (
        response.text.strip()
        .removeprefix("```json")
        .removeprefix("```")
        .removesuffix("```")
        .strip()
    )
    parsed: list[dict] = json.loads(raw)

    result: dict[str, str] = {}
    for item in parsed:
        cat = item.get("category", "Other")
        if cat not in _VALID_CATEGORIES:
            cat = "Other"
        result[descriptions[item["id"]]] = cat
    return result


def categorise_batch(
    descriptions: list[str],
    corrections: dict[str, str] | None = None,
) -> list[str]:
    """3-layer pipeline: corrections → keyword regex → Gemini batch (≤20 at a time).

    `corrections` maps merchant_key(description) → category for the current user.
    """
    corrections = corrections or {}

    results: dict[str, str] = {}
    unmatched: list[str] = []

    for desc in descriptions:
        key = merchant_key(desc)
        if key in corrections:
            results[desc] = corrections[key]
        elif (match := _keyword_match(desc)) is not None:
            results[desc] = match
        elif desc not in results:
            unmatched.append(desc)

    if unmatched:
        unique_unmatched = list(dict.fromkeys(unmatched))
        # Batch in groups of 20 per Gemini free-tier best practice
        for i in range(0, len(unique_unmatched), 20):
            batch = unique_unmatched[i : i + 20]
            results.update(_llm_categorise(batch))

    return [results.get(desc, "Other") for desc in descriptions]


def categorise(description: str, corrections: dict[str, str] | None = None) -> str:
    return categorise_batch([description], corrections)[0]
