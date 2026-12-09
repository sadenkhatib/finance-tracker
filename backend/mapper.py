import re
import pandas as pd


def derive_merchant(description: str) -> str:
    """Extract a readable merchant name from a raw transaction description."""
    cleaned = re.sub(r"\b\d{4,}\b", "", description)
    cleaned = re.sub(r"[*#/\\|]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    parts = cleaned.split()
    return " ".join(parts[:4]).title() if parts else description[:40].title()


def merchant_key(description: str) -> str:
    """Stable lookup key for corrections and the merchant cache."""
    return derive_merchant(description).lower()

COLUMN_ALIASES = {
    "date": [
        "date", "transaction date", "posting date", "trans date", "value date",
        "started date", "completed date", "settlement date", "processed date",
    ],
    "description": [
        "description", "merchant", "payee", "transaction description", "memo",
        "name", "details", "narrative", "reference", "particulars",
    ],
    "amount": ["amount", "transaction amount", "sum", "value"],
    "debit": ["debit", "withdrawal", "debit amount", "withdrawals", "money out"],
    "credit": ["credit", "deposit", "credit amount", "deposits", "money in"],
    "transaction_type": ["transaction type", "type", "trans type"],
    "account": ["account name", "account", "account number"],
    "category": ["category", "transaction category"],
}


def detect_columns(df: pd.DataFrame) -> dict:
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
    s = s.str.strip('"\'')
    # Parenthetical negatives: (89.99) → -89.99
    paren = s.str.match(r'^\([\d,.]+\)$')
    s = s.where(~paren, '-' + s.str.strip('()'))
    # Strip currency symbols and internal spaces around minus
    s = s.str.replace(r'[£$€¥]', '', regex=True)
    s = s.str.replace(r',', '', regex=True)
    s = s.str.replace(r'-\s+', '-', regex=True)
    return pd.to_numeric(s, errors='coerce')


_DEBIT_CREDIT_VALUES = {"debit", "credit", "dr", "cr"}


def normalise_amounts(df: pd.DataFrame, mapping: dict) -> pd.DataFrame:
    if "debit" in mapping and "credit" in mapping:
        credits = _parse_amount(df[mapping["credit"]]).fillna(0)
        debits  = _parse_amount(df[mapping["debit"]]).fillna(0)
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


def apply_mapping(df: pd.DataFrame, mapping: dict) -> pd.DataFrame:
    rename: dict[str, str] = {}
    if "description" in mapping:
        rename[mapping["description"]] = "Description"
    if "account" in mapping:
        rename[mapping["account"]] = "Account Name"
    if "category" in mapping:
        rename[mapping["category"]] = "Bank Category"
    df = df.rename(columns=rename)
    if "Account Name" not in df.columns:
        df["Account Name"] = "Unknown"
    if "Bank Category" not in df.columns:
        df["Bank Category"] = ""
    return df


def map_csv(df: pd.DataFrame) -> tuple[pd.DataFrame, dict, list]:
    """
    Main entry point. Strips leading/trailing whitespace from column headers
    before detection. Returns (cleaned DataFrame, detected mapping, warnings).
    """
    df = df.copy()
    df.columns = df.columns.str.strip()
    warnings: list[str] = []
    mapping = detect_columns(df)

    has_date        = "date" in mapping
    has_description = "description" in mapping
    has_amount      = "amount" in mapping or ("debit" in mapping and "credit" in mapping)

    if not has_date:
        warnings.append("Could not detect a date column — please check your CSV headers.")
    if not has_description:
        warnings.append("Could not detect a description column — please check your CSV headers.")
    if not has_amount:
        warnings.append("Could not detect an amount column — please check your CSV headers.")

    if has_date:
        df = normalise_dates(df, mapping["date"])
    if "description" in mapping or "account" in mapping or "category" in mapping:
        df = apply_mapping(df, mapping)
    if has_amount:
        df = normalise_amounts(df, mapping)

    keep = ["Date", "Description", "Amount", "Transaction Type", "Account Name", "Bank Category"]
    df = df[[col for col in keep if col in df.columns]]
    return df, mapping, warnings
