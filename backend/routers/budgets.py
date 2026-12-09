from typing import Annotated

from fastapi import APIRouter, Depends

from backend import repository
from backend.db import UserContext, get_user
from backend.models import Budget, BudgetUpdate, Category

router = APIRouter(prefix="/budgets", tags=["budgets"])

CurrentUser = Annotated[UserContext, Depends(get_user)]


@router.get("", response_model=list[Budget])
def get_budgets(user: CurrentUser) -> list[Budget]:
    return repository.list_budgets(user)


@router.put("/{category}", response_model=Budget)
def put_budget(user: CurrentUser, category: Category, body: BudgetUpdate) -> Budget:
    return repository.set_budget(user, category, body.limit)
