"""Data access for the signed-in user. Every query runs through the user's
RLS-scoped Supabase client, so it can only ever see that user's rows."""

import hashlib
import uuid
from collections import Counter
from typing import Any

import pandas as pd

from backend.categoriser import categorise_batch
from backend.corrections import load_corrections, save_correction
from backend.db import UserContext
from backend.mapper import derive_merchant, merchant_key
from backend.models import Budget, Category, NewTransaction, Transaction

_COLUMNS = "id, date, description, merchant, amount, category, corrected"
_PAGE_SIZE = 1000   # Supabase caps a single select at 1000 rows
_INSERT_CHUNK = 500


def _to_transaction(row: dict[str, Any]) -> Transaction:
    return Transaction(
        id=str(row["id"]),
        date=str(row["date"]),
        description=str(row["description"]),
        merchant=str(row["merchant"]),
        amount=float(row["amount"]),
        category=str(row["category"]),
        corrected=bool(row["corrected"]),
    )


def _row_hash(date: str, description: str, amount: float, occurrence: int) -> str:
    """Identifies a CSV row so re-uploading the same export doesn't duplicate it.
    `occurrence` keeps genuinely repeated rows (two identical coffees on one day) apart."""
    raw = f"{date}|{description.strip().lower()}|{amount:.2f}|{occurrence}"
    return hashlib.sha256(raw.encode()).hexdigest()


# ── Transactions ──────────────────────────────────────────────────────────────

def list_transactions(ctx: UserContext) -> list[Transaction]:
    out: list[Transaction] = []
    start = 0
    while True:
        rows: list[dict[str, Any]] = (
            ctx.db.table("transactions")
            .select(_COLUMNS)
            .order("date", desc=True)
            .order("id")
            .range(start, start + _PAGE_SIZE - 1)
            .execute()
            .data
        )
        out.extend(_to_transaction(r) for r in rows)
        if len(rows) < _PAGE_SIZE:
            return out
        start += _PAGE_SIZE


def import_transactions(ctx: UserContext, df: pd.DataFrame) -> tuple[list[Transaction], int]:
    """Categorise and store a mapped CSV. Returns (newly added, duplicates skipped)."""
    df = df.dropna(subset=["Date", "Amount"]).reset_index(drop=True)
    descriptions = df["Description"].fillna("").astype(str).tolist()
    corrections = load_corrections(ctx.db)
    categories = categorise_batch(descriptions, corrections)

    seen: Counter[tuple[str, str, float]] = Counter()
    rows: list[dict[str, Any]] = []
    for i, desc in enumerate(descriptions):
        raw = abs(float(df.at[i, "Amount"]))
        tx_type = str(df.at[i, "Transaction Type"]).lower() if "Transaction Type" in df else "debit"
        amount = round(raw if tx_type == "credit" else -raw, 2)
        date = pd.Timestamp(df.at[i, "Date"]).strftime("%Y-%m-%d")

        base = (date, desc.strip().lower(), amount)
        occurrence = seen[base]
        seen[base] += 1

        rows.append({
            "user_id": ctx.id,
            "date": date,
            "description": desc,
            "merchant": derive_merchant(desc),
            "amount": amount,
            "category": categories[i],
            "corrected": merchant_key(desc) in corrections,
            "source": "upload",
            "hash": _row_hash(date, desc, amount, occurrence),
        })

    inserted: list[dict[str, Any]] = []
    for start in range(0, len(rows), _INSERT_CHUNK):
        inserted.extend(
            ctx.db.table("transactions")
            .upsert(rows[start : start + _INSERT_CHUNK], on_conflict="user_id,hash", ignore_duplicates=True)
            .execute()
            .data
        )
    return [_to_transaction(r) for r in inserted], len(rows) - len(inserted)


def create_transaction(ctx: UserContext, tx: NewTransaction) -> Transaction:
    row = {
        "user_id": ctx.id,
        "date": tx.date,
        "description": tx.description,
        "merchant": tx.merchant.strip() or derive_merchant(tx.description),
        "amount": round(tx.amount, 2),
        "category": tx.category,
        "source": "manual",
        "hash": f"manual-{uuid.uuid4()}",
    }
    created = ctx.db.table("transactions").insert(row).execute().data
    return _to_transaction(created[0])


def delete_transaction(ctx: UserContext, transaction_id: str) -> bool:
    deleted = ctx.db.table("transactions").delete().eq("id", transaction_id).execute().data
    return len(deleted) > 0


# ── Corrections ───────────────────────────────────────────────────────────────

def apply_correction(ctx: UserContext, transaction_id: str, category: Category) -> list[str] | None:
    """Save the correction and re-label every transaction from the same merchant.
    Returns the ids that changed, or None if the transaction doesn't exist."""
    found: list[dict[str, Any]] = (
        ctx.db.table("transactions")
        .select("id, description, merchant")
        .eq("id", transaction_id)
        .limit(1)
        .execute()
        .data
    )
    if not found:
        return None

    tx = found[0]
    save_correction(ctx.db, ctx.id, merchant_key(str(tx["description"])), category)
    updated: list[dict[str, Any]] = (
        ctx.db.table("transactions")
        .update({"category": category, "corrected": True})
        .eq("merchant", tx["merchant"])
        .execute()
        .data
    )
    return [str(r["id"]) for r in updated]


# ── Budgets ───────────────────────────────────────────────────────────────────

def list_budgets(ctx: UserContext) -> list[Budget]:
    rows: list[dict[str, Any]] = (
        ctx.db.table("budgets").select("category, monthly_limit").execute().data
    )
    return [Budget(category=r["category"], limit=float(r["monthly_limit"])) for r in rows]


def set_budget(ctx: UserContext, category: Category, limit: float) -> Budget:
    ctx.db.table("budgets").upsert(
        {"user_id": ctx.id, "category": category, "monthly_limit": round(limit, 2)},
        on_conflict="user_id,category",
    ).execute()
    return Budget(category=category, limit=limit)
