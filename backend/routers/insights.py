from typing import Annotated

from fastapi import APIRouter, Depends

from backend import repository
from backend.analytics import build_insights
from backend.db import UserContext, get_user
from backend.models import Insight

router = APIRouter(prefix="/insights", tags=["insights"])


@router.get("", response_model=list[Insight])
def get_insights(user: Annotated[UserContext, Depends(get_user)]) -> list[Insight]:
    return build_insights(repository.list_transactions(user))
