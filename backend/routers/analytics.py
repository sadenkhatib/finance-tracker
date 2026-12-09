from typing import Annotated

from fastapi import APIRouter, Depends

from backend import repository
from backend.analytics import build_analytics
from backend.db import UserContext, get_user
from backend.models import Analytics

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("", response_model=Analytics)
def get_analytics(user: Annotated[UserContext, Depends(get_user)]) -> Analytics:
    return build_analytics(repository.list_transactions(user))
