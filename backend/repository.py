"""Data access for the signed-in user. Every query runs through the user's
RLS-scoped Supabase client, so it can only ever see that user's rows."""

import hashlib
import uuid
from collections import Counter
from collections.abc import Callable
from typing import Any

import pandas as pd

from backend.categoriser import categorise_transactions
from backend.corrections import load_corrections, save_correction
from backend.db import UserContext, rows_of, service_client
from backend.mapper import derive_merchant, merchant_key
from backend.models import Budget, Category, NewTransaction, Transaction

_COLUMNS = "id, date, description, merchant, amount, category, corrected, currency"
_PAGE_SIZE = 1000  # Supabase caps a single select at 1000 rows
_INSERT_CHUNK = 500
_CACHE_CHUNK = 200  # keys per merchant_cache lookup, keeps the URL short


def _to_transaction(row: dict[str, Any]) -> Transaction:
    return Transaction(
        id=str(row["id"]),
        date=str(row["date"]),
        description=str(row["description"]),
        merchant=str(row["merchant"]),
        amount=float(row["amount"]),
        category=str(row["category"]),
        corrected=bool(row["corrected"]),
        currency=str(row.get("currency") or "USD"),
    )


def _text_column(df: pd.DataFrame, name: str) -> list[str]:
    if name not in df.columns:
        return [""] * len(df)
    return df[name].fillna("").astype(str).tolist()


def _row_hash(date: str, description: str, amount: float, occurrence: int) -> str:
    """Identifies a CSV row so re-uploading the same export doesn't duplicate it.
    `occurrence` keeps genuinely repeated rows (two identical coffees on one day) apart."""
    raw = f"{date}|{description.strip().lower()}|{amount:.2f}|{occurrence}"
    return hashlib.sha256(raw.encode()).hexdigest()


# ── Shared merchant cache ─────────────────────────────────────────────────────


def _cache_lookup(ctx: UserContext) -> Callable[[list[str]], dict[str, str]]:
    def lookup(keys: list[str]) -> dict[str, str]:
        found: dict[str, str] = {}
        for start in range(0, len(keys), _CACHE_CHUNK):
            rows = rows_of(
                ctx.db.table("merchant_cache")
                .select("merchant_key, category")
                .in_("merchant_key", keys[start : start + _CACHE_CHUNK])
                .execute()
            )
            found.update({str(r["merchant_key"]): str(r["category"]) for r in rows})
        return found

    return lookup


def _cache_store(learned: dict[str, str]) -> None:
    """Users can read the cache but not write it, so writes use the server key.
    Without that key the cache simply isn't persisted."""
    admin = service_client()
    if admin is None or not learned:
        return
    admin.table("merchant_cache").upsert(
        [{"merchant_key": k, "category": c, "source": "llm"} for k, c in learned.items()],
        on_conflict="merchant_key",
    ).execute()


# ── Transactions ──────────────────────────────────────────────────────────────


def list_transactions(ctx: UserContext) -> list[Transaction]:
    out: list[Transaction] = []
    start = 0
    while True:
        rows = rows_of(
            ctx.db.table("transactions")
            .select(_COLUMNS)
            .order("date", desc=True)
            .order("id")
            .range(start, start + _PAGE_SIZE - 1)
            .execute()
        )
        out.extend(_to_transaction(r) for r in rows)
        if len(rows) < _PAGE_SIZE:
            return out
        start += _PAGE_SIZE


def _bank_history(ctx: UserContext) -> dict[str, str]:
    """{merchant key: category} the user's bank gave in earlier uploads, the
    most common label per merchant."""
    labels: dict[str, Counter[str]] = {}
    start = 0
    while True:
        rows = rows_of(
            ctx.db.table("transactions")
            .select("description, category")
            .eq("category_source", "bank")
            .order("id")
            .range(start, start + _PAGE_SIZE - 1)
            .execute()
        )
        for r in rows:
            key = merchant_key(str(r["description"]))
            if key:
                labels.setdefault(key, Counter())[str(r["category"])] += 1
        if len(rows) < _PAGE_SIZE:
            break
        start += _PAGE_SIZE
    return {key: counts.most_common(1)[0][0] for key, counts in labels.items()}


class NoUsableRowsError(ValueError):
    """An upload where no row has a readable date and amount."""


def import_transactions(ctx: UserContext, df: pd.DataFrame) -> tuple[list[Transaction], int]:
    """Categorise and store a mapped CSV. Returns (newly added, duplicates skipped)."""
    if df.empty:
        raise NoUsableRowsError("This file has no transactions in it.")
    df = df.dropna(subset=["Date", "Amount"]).reset_index(drop=True)
    if df.empty:
        # Every row lost its date or amount: the file wasn't read as intended,
        # which shouldn't be reported as "nothing new".
        raise NoUsableRowsError(
            "Couldn't read the dates or amounts in this file. "
            "Check it's the CSV export from your bank, not a statement."
        )
    descriptions = df["Description"].fillna("").astype(str).tolist()
    signed = [
        abs(float(a)) if str(t).lower() == "credit" else -abs(float(a))
        for a, t in zip(
            df["Amount"], df.get("Transaction Type", pd.Series(["debit"] * len(df))), strict=True
        )
    ]
    currencies = _text_column(df, "Currency") if "Currency" in df.columns else ["USD"] * len(df)
    corrections = load_corrections(ctx.db)
    decisions = categorise_transactions(
        descriptions,
        amounts=signed,
        bank_categories=_text_column(df, "Bank Category"),
        mccs=_text_column(df, "MCC"),
        corrections=corrections,
        cache_lookup=_cache_lookup(ctx),
        cache_store=_cache_store,
        use_llm=ctx.use_ai,
        bank_history=_bank_history(ctx),
    )

    dates = pd.to_datetime(df["Date"]).dt.strftime("%Y-%m-%d").tolist()
    seen: Counter[tuple[str, str, float]] = Counter()
    rows: list[dict[str, Any]] = []
    for i, desc in enumerate(descriptions):
        amount = round(signed[i], 2)
        date = dates[i]

        base = (date, desc.strip().lower(), amount)
        occurrence = seen[base]
        seen[base] += 1

        rows.append(
            {
                "user_id": ctx.id,
                "date": date,
                "description": desc,
                "merchant": derive_merchant(desc),
                "amount": amount,
                "category": decisions[i].category,
                "category_source": decisions[i].source,
                "currency": currencies[i],
                "corrected": decisions[i].source == "correction",
                "source": "upload",
                "hash": _row_hash(date, desc, amount, occurrence),
            }
        )

    inserted: list[dict[str, Any]] = []
    for start in range(0, len(rows), _INSERT_CHUNK):
        inserted.extend(
            rows_of(
                ctx.db.table("transactions")
                .upsert(
                    rows[start : start + _INSERT_CHUNK],
                    on_conflict="user_id,hash",
                    ignore_duplicates=True,
                )
                .execute()
            )
        )
    return [_to_transaction(r) for r in inserted], len(rows) - len(inserted)


def _usual_currency(ctx: UserContext) -> str:
    """Hand-entered transactions default to the currency of the user's latest one."""
    rows = rows_of(
        ctx.db.table("transactions").select("currency").order("date", desc=True).limit(1).execute()
    )
    return str(rows[0]["currency"]) if rows else "USD"


def create_transaction(ctx: UserContext, tx: NewTransaction) -> Transaction:
    row = {
        "user_id": ctx.id,
        "date": tx.date,
        "description": tx.description,
        "merchant": tx.merchant.strip() or derive_merchant(tx.description),
        "amount": round(tx.amount, 2),
        "category": tx.category,
        "currency": tx.currency or _usual_currency(ctx),
        "category_source": "manual",
        "source": "manual",
        "hash": f"manual-{uuid.uuid4()}",
    }
    created = rows_of(ctx.db.table("transactions").insert(row).execute())
    return _to_transaction(created[0])


def delete_transaction(ctx: UserContext, transaction_id: str) -> bool:
    deleted = rows_of(ctx.db.table("transactions").delete().eq("id", transaction_id).execute())
    return len(deleted) > 0


def clear_data(ctx: UserContext, include_learning: bool) -> int:
    """Delete every transaction the user has; with include_learning, also their category
    corrections and budgets, so the account is back to how a new user starts.
    The shared merchant cache is left alone. Returns how many transactions were removed."""
    removed = rows_of(ctx.db.table("transactions").delete().eq("user_id", ctx.id).execute())
    if include_learning:
        ctx.db.table("corrections").delete().eq("user_id", ctx.id).execute()
        ctx.db.table("budgets").delete().eq("user_id", ctx.id).execute()
    return len(removed)


# ── Corrections ───────────────────────────────────────────────────────────────


def apply_correction(ctx: UserContext, transaction_id: str, category: Category) -> list[str] | None:
    """Save the correction and re-label every transaction from the same merchant.
    Returns the ids that changed, or None if the transaction doesn't exist."""
    found = rows_of(
        ctx.db.table("transactions")
        .select("id, description, merchant")
        .eq("id", transaction_id)
        .limit(1)
        .execute()
    )
    if not found:
        return None

    tx = found[0]
    save_correction(ctx.db, ctx.id, merchant_key(str(tx["description"])), category)
    updated = rows_of(
        ctx.db.table("transactions")
        .update({"category": category, "corrected": True, "category_source": "correction"})
        .eq("merchant", tx["merchant"])
        .execute()
    )
    return [str(r["id"]) for r in updated]


# ── Budgets ───────────────────────────────────────────────────────────────────


def list_budgets(ctx: UserContext) -> list[Budget]:
    rows = rows_of(ctx.db.table("budgets").select("category, monthly_limit").execute())
    return [Budget(category=r["category"], limit=float(r["monthly_limit"])) for r in rows]


def set_budget(ctx: UserContext, category: Category, limit: float) -> Budget:
    ctx.db.table("budgets").upsert(
        {"user_id": ctx.id, "category": category, "monthly_limit": round(limit, 2)},
        on_conflict="user_id,category",
    ).execute()
    return Budget(category=category, limit=limit)
