import io
import re
import uuid
from typing import Annotated

import pandas as pd
from fastapi import APIRouter, HTTPException, UploadFile, File

from clarity.backend.mapper import map_csv
from clarity.backend.categoriser import categorise_batch
from clarity.backend.corrections import load_corrections
from clarity.backend.models import Transaction

router = APIRouter(prefix="/transactions", tags=["transactions"])

# In-memory store — keyed by transaction id
_store: dict[str, Transaction] = {}


def _derive_merchant(description: str) -> str:
    """Extract a clean merchant name from a raw transaction description."""
    cleaned = re.sub(r"\b\d{4,}\b", "", description)
    cleaned = re.sub(r"[*#/\\|]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    parts = cleaned.split()
    return " ".join(parts[:4]).title() if parts else description[:40].title()


def _df_to_transactions(df: pd.DataFrame, corrections: dict[str, str]) -> list[Transaction]:
    descriptions = df["Description"].fillna("").tolist()
    categories = categorise_batch(descriptions, corrections)

    transactions: list[Transaction] = []
    for idx, (_, row) in enumerate(df.iterrows()):
        desc = str(row.get("Description", "") or "")
        amount_raw: float = float(row.get("Amount", 0.0))
        tx_type: str = str(row.get("Transaction Type", "debit")).lower()
        amount = amount_raw if tx_type == "credit" else -abs(amount_raw)

        date_val = row.get("Date")
        date_str = (
            date_val.strftime("%Y-%m-%d")
            if pd.notna(date_val) and hasattr(date_val, "strftime")
            else str(date_val)
        )

        transactions.append(
            Transaction(
                id=str(uuid.uuid4()),
                date=date_str,
                description=desc,
                amount=amount,
                category=categories[idx],
                corrected=desc.lower() in corrections,
                merchant=_derive_merchant(desc),
            )
        )
    return transactions


@router.post("/upload", response_model=list[Transaction])
async def upload_csv(file: Annotated[UploadFile, File(description="Bank CSV export")]) -> list[Transaction]:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are accepted.")

    contents = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(contents))
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not parse CSV: {exc}") from exc

    df, _mapping, warnings = map_csv(df)

    if "Description" not in df.columns or "Amount" not in df.columns:
        raise HTTPException(
            status_code=422,
            detail=f"CSV is missing required columns. Warnings: {warnings}",
        )

    corrections = load_corrections()
    transactions = _df_to_transactions(df.reset_index(drop=True), corrections)

    _store.clear()
    for tx in transactions:
        _store[tx.id] = tx

    return transactions


@router.get("", response_model=list[Transaction])
def get_transactions() -> list[Transaction]:
    return list(_store.values())
