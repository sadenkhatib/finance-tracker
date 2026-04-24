from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from clarity.backend.corrections import save_correction, VALID_CATEGORIES
from clarity.backend.routers.transactions import _store

router = APIRouter(prefix="/corrections", tags=["corrections"])

CATEGORIES = list(VALID_CATEGORIES)


class CorrectionRequest(BaseModel):
    transaction_id: str
    category: str


@router.post("")
def post_correction(body: CorrectionRequest) -> dict[str, str]:
    if body.category not in VALID_CATEGORIES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid category '{body.category}'. Valid: {sorted(VALID_CATEGORIES)}",
        )

    tx = _store.get(body.transaction_id)
    if tx is None:
        raise HTTPException(status_code=404, detail="Transaction not found.")

    save_correction(tx.description, body.category)

    tx.category = body.category
    tx.corrected = True
    _store[body.transaction_id] = tx

    return {"status": "ok", "transaction_id": body.transaction_id, "category": body.category}


@router.get("/categories")
def get_categories() -> list[str]:
    return sorted(CATEGORIES)
