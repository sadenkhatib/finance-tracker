import io
import re

import pandas as pd

# ── Merchant cleaning ─────────────────────────────────────────────────────────
# Bank descriptions bury the merchant in noise: card-processor prefixes
# ("SQ *", "TST*"), store numbers, reference codes, phone numbers, web
# domains and a trailing "CITY ST". These rules are generic, so they work on
# merchants we've never seen.

_LEADING_NOISE = re.compile(
    r"^(?:PENDING\s*-\s*|ACH\s+(?:CREDIT|DEBIT)\s+|(?:DEBIT\s+)?CARD\s+PURCHASE\s+|"
    r"CHECKCARD\s+|PURCHASE\s+|RECURRING\s+PAYMENT\s+|POS\s+|PAYROLL\s+|"
    r"DIRECT\s+DEP(?:OSIT)?\s+|DIR\s+DEP\s+)+",
    re.IGNORECASE,
)
# Payment processors that prefix the real merchant name.
_PROCESSOR_PREFIX = re.compile(r"^(?:TST|SQ|SP|PP|PY|DD|PAYPAL)\s*\*\s*", re.IGNORECASE)
_DOMAIN = re.compile(r"\.(?:COM|NET|ORG|IO|CO|UK|DE|FR|EU)\b", re.IGNORECASE)
_LEGAL_SUFFIXES = {"LTD", "LIMITED", "PLC", "INC", "LLC", "CORP", "CO", "BV", "AB", "SARL", "GMBH"}
_US_STATES = {
    "AL",
    "AK",
    "AZ",
    "AR",
    "CA",
    "CO",
    "CT",
    "DE",
    "FL",
    "GA",
    "HI",
    "ID",
    "IL",
    "IN",
    "IA",
    "KS",
    "KY",
    "LA",
    "ME",
    "MD",
    "MA",
    "MI",
    "MN",
    "MS",
    "MO",
    "MT",
    "NE",
    "NV",
    "NH",
    "NJ",
    "NM",
    "NY",
    "NC",
    "ND",
    "OH",
    "OK",
    "OR",
    "PA",
    "RI",
    "SC",
    "SD",
    "TN",
    "TX",
    "UT",
    "VT",
    "VA",
    "WA",
    "WV",
    "WI",
    "WY",
    "DC",
}
# Words banks append after the merchant that describe the payment, not the payee
# ("CON EDISON BILL PAYMENT", "SPECTRUM INTERNET AUTOPAY", "STEAM PURCHASE").
_TRAILING_NOISE = {
    "BILL",
    "PAYMENT",
    "PAYMENTS",
    "PMT",
    "AUTOPAY",
    "PURCHASE",
    "FEE",
    "FEES",
    "ONLINE",
    "RECURRING",
    "DEBIT",
    "SUBSCRIPTION",
}
# Store-format words after a chain's name ("COSTCO WHSE", "MEIJER STORE"), so
# every branch of the same chain gets the same merchant name.
_STORE_WORDS = {"WHSE", "WAREHOUSE", "STORE", "STORES", "SUPERCENTER", "SUPERSTORE", "OUTLET"}
# Weekdays and country codes that trail a name ("LYFT *RIDE SAT", "SPOTIFY USA").
_TRAILING_CONTEXT = {"MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN", "USA", "US", "UK", "GB"}
# Common bank abbreviations, spelled out so the name reads naturally.
_ABBREVIATIONS = {
    "MKT": "MARKET",
    "MKTPL": "MARKETPLACE",
    "MKTPLACE": "MARKETPLACE",
    "SUPERMKT": "SUPERMARKET",
    "INTL": "INTERNATIONAL",
    "SVC": "SERVICE",
    "SVCS": "SERVICES",
    "CTR": "CENTER",
}
# First words of two-word city names ("SAN FRANCISCO", "NEW YORK").
# Joining words that stay lowercase inside a name: "Culvers of Orland Park"
_SMALL_WORDS = {"OF", "THE", "AND", "AT", "ON", "IN", "BY", "FOR"}
_CITY_PREFIXES = {"SAN", "SANTA", "LOS", "LAS", "NEW", "ST", "FORT", "EL", "SALT"}
_MAX_WORDS = 4


def _is_location_or_reference(token: str) -> bool:
    """Store numbers, phone numbers, dates and long ids all mark the end of the name."""
    digits = len(re.findall(r"\d", token))
    return (
        token.startswith("#")
        or digits >= 3
        or (digits > 0 and len(token) >= 5)  # reference codes like "3RZJM"
        or bool(re.fullmatch(r"\d+/\d+", token))
        or bool(re.fullmatch(r"\d{1,2}(?::\d{2})?(?:AM|PM)", token, re.IGNORECASE))  # "8PM"
        or bool(re.fullmatch(r"\d+(?:ST|ND|RD|TH)", token, re.IGNORECASE))  # street "5TH AVE"
    )


def _clean_tokens(description: str) -> list[str]:
    text = _LEADING_NOISE.sub("", description.strip())
    text = _PROCESSOR_PREFIX.sub("", text)
    # ACH originator codes US banks append: "... PPD ID: 9111111101", "... WEB ID: 123"
    text = re.sub(r"\b(?:PPD|WEB|CCD|TEL|ARC|POP|BOC)\s+ID\b.*$", "", text, flags=re.IGNORECASE)
    text = text.replace("*", " * ").replace("/", " / ").replace("#", " #")
    # Web addresses written with spaces instead of dots: "WWW COSTCO COM" → "COSTCO"
    text = re.sub(r"^WWW\s+", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\s+(?:COM|NET|ORG)\b", "", text, flags=re.IGNORECASE)

    kept: list[str] = []
    after_star = False
    for raw in text.split():
        token = raw.strip(",;:-")
        if not token or token == "/":
            continue
        if token == "*":
            after_star = True
            continue
        if after_star and re.search(r"\d", token):  # "UBER *TRIP 5XQFD", "AMAZON.COM*MQ7TB7"
            after_star = False
            continue
        after_star = False
        if _DOMAIN.search(token):
            if kept:
                break  # "UBER TRIP HELP.UBER.COM" → stop here
            site = re.sub(r"^www\.", "", token, flags=re.IGNORECASE)  # "WWW.SHOP.ORG"
            kept.append(site[: site.index(".")])  # "NETFLIX.COM" → "NETFLIX"
            break  # what follows a domain is billing detail ("APPLE.COM/BILL ICLOUD")
        if _is_location_or_reference(token):
            if kept:
                break
            continue
        if token.isdigit():
            continue
        kept.append(_ABBREVIATIONS.get(token.upper(), token))

    # Banks drop apostrophes and leave the "S" on its own: "TRADER JOE S" → "TRADER JOE'S"
    merged: list[str] = []
    for token in kept:
        if token.upper() == "S" and merged and merged[-1][-1:].isalpha():
            merged[-1] += "'" + token
        else:
            merged.append(token)
    kept = merged

    trailing = _LEGAL_SUFFIXES | _TRAILING_NOISE | _TRAILING_CONTEXT | _STORE_WORDS
    while len(kept) > 1 and kept[-1].upper() in trailing:
        kept.pop()
    if len(kept) > 1 and kept[-1].upper() in _US_STATES:
        kept.pop()  # state
        upper = [w.upper() for w in kept]
        # The town is already in the name: "ANDY'S - ORLAND PARK ORLAND PARK IL"
        repeat = next(
            (k for k in (3, 2, 1) if len(kept) > 2 * k and upper[-k:] == upper[-2 * k : -k]),
            0,
        )
        if repeat:
            del kept[-repeat:]
        else:
            if len(kept) > 1:
                kept.pop()  # city
            while len(kept) > 1 and kept[-1].upper() in _CITY_PREFIXES:
                kept.pop()
    return kept[:_MAX_WORDS]


def _title(word: str) -> str:
    # BP, O2, AT&T, and short all-consonant initialisms like CVS or NYCT
    if (
        len(word) <= 2
        or "&" in word
        or (len(word) <= 4 and not re.search(r"[AEIOUY]", word.upper()))
    ):
        return word.upper()
    return "-".join(part[:1].upper() + part[1:].lower() for part in word.split("-"))


def normalise_merchant(description: str) -> str:
    """Readable merchant name: "SQ *BLUE BOTTLE COFFEE CHICAGO IL" → "Blue Bottle Coffee"."""
    tokens = _clean_tokens(description)
    if not tokens:
        return description.strip()[:40] or "Unknown"
    name = " ".join(tokens)
    # Leave names that already have deliberate casing ("DoorDash", "McDonald's") alone.
    if name.isupper() or name.islower():
        name = " ".join(
            w.lower() if i > 0 and w.upper() in _SMALL_WORDS else _title(w)
            for i, w in enumerate(tokens)
        )
    return name


def derive_merchant(description: str) -> str:
    """Merchant name stored on each transaction."""
    return normalise_merchant(description)


def merchant_key(description: str) -> str:
    """Stable lookup key for corrections and the shared merchant cache."""
    return re.sub(r"[^a-z0-9& ]", "", normalise_merchant(description).lower()).strip()


COLUMN_ALIASES = {
    "date": [
        "date",
        "transaction date",
        "posting date",
        "trans date",
        "value date",
        "started date",
        "completed date",
        "settlement date",
        "processed date",
    ],
    "description": [
        "description",
        "merchant",
        "payee",
        "transaction description",
        "memo",
        "name",
        "details",
        "narrative",
        "reference",
        "particulars",
    ],
    "amount": ["amount", "transaction amount", "sum", "value"],
    "debit": ["debit", "withdrawal", "debit amount", "withdrawals", "money out"],
    "credit": ["credit", "deposit", "credit amount", "deposits", "money in"],
    "transaction_type": ["transaction type", "type", "trans type"],
    "account": ["account name", "account", "account number"],
    "category": ["category", "transaction category"],
    "mcc": ["mcc", "merchant category code", "mcc code"],
    "currency": ["currency", "currency code", "ccy"],
    "state": ["state", "status", "transaction status"],
}

_SYMBOL_CURRENCY = {"£": "GBP", "$": "USD", "€": "EUR", "¥": "JPY"}
# Header names that only appear in exports from banks in one currency area.
_HEADER_CURRENCY = {"sort code": "GBP", "iban": "EUR", "bsb": "AUD", "transit number": "CAD"}
# Rows that never actually moved money.
_DEAD_STATES = {"reverted", "declined", "failed", "cancelled", "canceled", "voided"}


def detect_currency(df: pd.DataFrame, mapping: dict[str, str]) -> pd.Series:
    """Currency per row: an explicit column if the bank gives one, otherwise
    currency symbols in the amounts, otherwise a header only one region uses."""
    if "currency" in mapping:
        codes = df[mapping["currency"]].astype(str).str.strip().str.upper()
        fallback = codes[codes.str.fullmatch(r"[A-Z]{3}")].mode()
        default = fallback.iloc[0] if not fallback.empty else "USD"
        result: pd.Series = codes.where(codes.str.fullmatch(r"[A-Z]{3}"), default)
        return result

    amount_cols = [mapping[k] for k in ("amount", "debit", "credit") if k in mapping]
    text = " ".join(df[c].astype(str).str.cat(sep=" ") for c in amount_cols)
    counts = {code: text.count(sym) for sym, code in _SYMBOL_CURRENCY.items()}
    if any(counts.values()):
        return pd.Series(max(counts, key=lambda c: counts[c]), index=df.index)

    headers = {c.strip().lower() for c in df.columns}
    for header, code in _HEADER_CURRENCY.items():
        if header in headers:
            return pd.Series(code, index=df.index)
    return pd.Series("USD", index=df.index)


def detect_columns(df: pd.DataFrame) -> dict[str, str]:
    normalised = {col.strip().lower(): col for col in df.columns}
    mapping: dict[str, str] = {}
    for field, aliases in COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in normalised:
                mapping[field] = normalised[alias]
                break
    return mapping


def _parse_amount(series: pd.Series) -> pd.Series:
    """
    Robust amount parser. Handles:
    - Thousands separators:  "1,247.44"
    - Currency symbols:      "$84.32", "£61.80"
    - Spaced negatives:      "- 89.99"
    - Parenthetical negatives: "(89.99)" → -89.99
    - Quoted strings:        '"1,247.44"'
    """
    s = series.astype(str).str.strip()
    # Remove surrounding quotes
    s = s.str.strip("\"'")
    # Parenthetical negatives: (89.99) → -89.99
    paren = s.str.match(r"^\([\d,.]+\)$")
    s = s.where(~paren, "-" + s.str.strip("()"))
    # Strip currency symbols and internal spaces around minus
    s = s.str.replace(r"[£$€¥]", "", regex=True)
    s = s.str.replace(r",", "", regex=True)
    s = s.str.replace(r"-\s+", "-", regex=True)
    return pd.to_numeric(s, errors="coerce")


_DEBIT_CREDIT_VALUES = {"debit", "credit", "dr", "cr"}


def normalise_amounts(df: pd.DataFrame, mapping: dict[str, str]) -> pd.DataFrame:
    if "debit" in mapping and "credit" in mapping:
        credits = _parse_amount(df[mapping["credit"]]).fillna(0)
        debits = _parse_amount(df[mapping["debit"]]).fillna(0)
        df["Amount"] = credits - debits
        df["Transaction Type"] = df["Amount"].apply(lambda x: "credit" if x > 0 else "debit")
        df["Amount"] = df["Amount"].abs()
    elif "amount" in mapping:
        df["Amount"] = _parse_amount(df[mapping["amount"]])

        # If an explicit debit/credit type column exists, trust it over amount sign
        if "transaction_type" in mapping:
            type_vals = df[mapping["transaction_type"]].astype(str).str.lower().str.strip()
            if type_vals.isin(_DEBIT_CREDIT_VALUES).mean() > 0.5:
                df["Transaction Type"] = type_vals.map(
                    lambda v: "credit" if v in ("credit", "cr") else "debit"
                )
                df["Amount"] = df["Amount"].abs()
                return df

        df["Transaction Type"] = df["Amount"].apply(lambda x: "credit" if x > 0 else "debit")
        df["Amount"] = df["Amount"].abs()
    return df


def _parse_dates(series: pd.Series) -> pd.Series:
    """
    Try parsing dates robustly. Falls back to dayfirst=True when
    standard parsing produces too many nulls (catches DD/MM/YYYY).
    """
    parsed = pd.to_datetime(series, errors="coerce", dayfirst=False)
    null_rate = parsed.isna().mean()
    if null_rate > 0.1:
        parsed_dayfirst = pd.to_datetime(series, errors="coerce", dayfirst=True)
        if parsed_dayfirst.isna().mean() < null_rate:
            parsed = parsed_dayfirst
    return parsed


def normalise_dates(df: pd.DataFrame, date_col: str) -> pd.DataFrame:
    df["Date"] = _parse_dates(df[date_col])
    return df


def apply_mapping(df: pd.DataFrame, mapping: dict[str, str]) -> pd.DataFrame:
    rename: dict[str, str] = {}
    if "description" in mapping:
        rename[mapping["description"]] = "Description"
    if "account" in mapping:
        rename[mapping["account"]] = "Account Name"
    if "category" in mapping:
        rename[mapping["category"]] = "Bank Category"
    if "mcc" in mapping:
        rename[mapping["mcc"]] = "MCC"
    df = df.rename(columns=rename)
    if "Account Name" not in df.columns:
        df["Account Name"] = "Unknown"
    if "Bank Category" not in df.columns:
        df["Bank Category"] = ""
    return df


def read_bank_csv(contents: bytes) -> pd.DataFrame:
    """Read an uploaded export. `index_col=False` matters: some banks (Chase
    checking, for one) end every row with an extra comma, one more field than
    the header has. pandas would otherwise take the first field as a row label
    and shift every column left, so dates end up under the wrong heading.
    utf-8-sig drops the byte-order mark some exports start with."""
    return pd.read_csv(io.BytesIO(contents), index_col=False, encoding="utf-8-sig")


def map_csv(df: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, str], list[str]]:
    """
    Main entry point. Strips leading/trailing whitespace from column headers
    before detection. Returns (cleaned DataFrame, detected mapping, warnings).
    """
    df = df.copy()
    df.columns = df.columns.str.strip()
    warnings: list[str] = []
    mapping = detect_columns(df)

    has_date = "date" in mapping
    has_description = "description" in mapping
    has_amount = "amount" in mapping or ("debit" in mapping and "credit" in mapping)

    if not has_date:
        warnings.append("Could not detect a date column — please check your CSV headers.")
    if not has_description:
        warnings.append("Could not detect a description column — please check your CSV headers.")
    if not has_amount:
        warnings.append("Could not detect an amount column — please check your CSV headers.")

    if "state" in mapping:
        states = df[mapping["state"]].astype(str).str.strip().str.lower()
        df = df[~states.isin(_DEAD_STATES)]
    df["Currency"] = detect_currency(df, mapping)

    if has_date:
        df = normalise_dates(df, mapping["date"])
    if mapping.keys() & {"description", "account", "category", "mcc"}:
        df = apply_mapping(df, mapping)
    if has_amount:
        df = normalise_amounts(df, mapping)

    keep = [
        "Date",
        "Description",
        "Amount",
        "Transaction Type",
        "Account Name",
        "Bank Category",
        "MCC",
        "Currency",
    ]
    df = df[[col for col in keep if col in df.columns]]
    return df, mapping, warnings
