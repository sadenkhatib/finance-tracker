import pandas as pd

# Common column name variations across banks
COLUMN_ALIASES = {
    "date": ["date", "transaction date", "posting date", "trans date", "value date"],
    "description": ["description", "merchant", "payee", "transaction description", "memo", "name", "details"],
    "amount": ["amount", "transaction amount", "sum", "value"],
    "debit": ["debit", "withdrawal", "debit amount", "withdrawals"],
    "credit": ["credit", "deposit", "credit amount", "deposits"],
    "transaction_type": ["transaction type", "type", "trans type"],
    "account": ["account name", "account", "account number"],
    "category": ["category", "transaction category"],
}


def detect_columns(df: pd.DataFrame) -> dict:
    """Auto-detect which CSV columns map to our expected fields."""
    normalised = {col.strip().lower(): col for col in df.columns}
    mapping = {}

    for field, aliases in COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in normalised:
                mapping[field] = normalised[alias]
                break

    return mapping


def normalise_amounts(df: pd.DataFrame, mapping: dict) -> pd.DataFrame:
    """Standardise amount + transaction type across different bank formats."""

    # Case 1: separate debit and credit columns
    if "debit" in mapping and "credit" in mapping:
        df["Amount"] = df[mapping["credit"]].fillna(0) - df[mapping["debit"]].fillna(0)
        df["Transaction Type"] = df["Amount"].apply(lambda x: "credit" if x > 0 else "debit")
        df["Amount"] = df["Amount"].abs()

    # Case 2: single amount column (negatives = debits)
    elif "amount" in mapping:
        df["Amount"] = pd.to_numeric(df[mapping["amount"]], errors="coerce")
        df["Transaction Type"] = df["Amount"].apply(lambda x: "credit" if x > 0 else "debit")
        df["Amount"] = df["Amount"].abs()

    return df


def normalise_dates(df: pd.DataFrame, date_col: str) -> pd.DataFrame:
    """Parse dates regardless of format."""
    df["Date"] = pd.to_datetime(df[date_col], infer_datetime_format=True, errors="coerce")
    return df


def apply_mapping(df: pd.DataFrame, mapping: dict) -> pd.DataFrame:
    """Rename detected columns to our standard names and fill missing ones."""
    rename = {}

    if "description" in mapping:
        rename[mapping["description"]] = "Description"
    if "account" in mapping:
        rename[mapping["account"]] = "Account Name"
    if "category" in mapping:
        rename[mapping["category"]] = "Bank Category"

    df = df.rename(columns=rename)

    # Fill optional columns if missing
    if "Account Name" not in df.columns:
        df["Account Name"] = "Unknown"
    if "Bank Category" not in df.columns:
        df["Bank Category"] = ""

    return df


def map_csv(df: pd.DataFrame) -> tuple[pd.DataFrame, dict, list]:
    """
    Main entry point. Returns:
    - cleaned DataFrame
    - detected column mapping
    - list of any warnings
    """
    warnings = []
    mapping = detect_columns(df)

    # Check required fields
    has_date = "date" in mapping
    has_description = "description" in mapping
    has_amount = "amount" in mapping or ("debit" in mapping and "credit" in mapping)

    if not has_date:
        warnings.append("Could not detect a date column — please select it manually.")
    if not has_description:
        warnings.append("Could not detect a description column — please select it manually.")
    if not has_amount:
        warnings.append("Could not detect an amount column — please select it manually.")

    if has_date:
        df = normalise_dates(df, mapping["date"])

    df = apply_mapping(df, mapping)

    if has_amount:
        df = normalise_amounts(df, mapping)

    # Keep only the columns we need
    keep = ["Date", "Description", "Amount", "Transaction Type", "Account Name", "Bank Category"]
    df = df[[col for col in keep if col in df.columns]]

    return df, mapping, warnings
