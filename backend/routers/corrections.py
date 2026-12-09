from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from backend import repository
from backend.corrections import VALID_CATEGORIES
from backend.db import UserContext, get_user
from backend.models import CorrectionRequest, CorrectionResult

router = APIRouter(prefix="/corrections", tags=["corrections"])


@router.post("", response_model=CorrectionResult)
def post_correction(
    user: Annotated[UserContext, Depends(get_user)],
    body: CorrectionRequest,
) -> CorrectionResult:
    updated_ids = repository.apply_correction(user, body.transaction_id, body.category)
    if updated_ids is None:
        raise HTTPException(status_code=404, detail="Transaction not found.")
    return CorrectionResult(category=body.category, updated_ids=updated_ids)


@router.get("/categories")
def get_categories() -> list[str]:
    return sorted(VALID_CATEGORIES)
