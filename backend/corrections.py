"""User category corrections, stored per user in Supabase.

Corrections are keyed by merchant_key(description), so fixing one transaction
teaches the pipeline about every past and future transaction from that merchant.
"""

from datetime import datetime, timezone
from typing import Any

from supabase import Client

VALID_CATEGORIES: frozenset[str] = frozenset({
    "Groceries",
    "Dining",
    "Transport",
    "Entertainment",
    "Subscriptions",
    "Shopping",
    "Health",
    "Travel",
    "Utilities",
    "Income",
    "Other",
})


def load_corrections(db: Client) -> dict[str, str]:
    """Return {merchant_key: category} for the signed-in user (RLS-scoped)."""
    rows: list[dict[str, Any]] = (
        db.table("corrections").select("merchant_key, category").execute().data
    )
    return {str(r["merchant_key"]): str(r["category"]) for r in rows}


def save_correction(db: Client, user_id: str, key: str, category: str) -> None:
    db.table("corrections").upsert(
        {
            "user_id": user_id,
            "merchant_key": key,
            "category": category,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        },
        on_conflict="user_id,merchant_key",
    ).execute()
