from typing import Literal, get_args

from pydantic import BaseModel, Field

Category = Literal[
    "Groceries", "Dining", "Transport", "Entertainment", "Subscriptions",
    "Shopping", "Health", "Travel", "Utilities", "Income", "Other",
]

# The one list of categories; everything else imports it from here.
CATEGORIES: tuple[str, ...] = get_args(Category)


class Transaction(BaseModel):
    id: str
    date: str
    description: str
    amount: float
    category: str
    corrected: bool
    merchant: str


class NewTransaction(BaseModel):
    """A transaction entered by hand in the app."""
    date: str
    description: str
    merchant: str
    amount: float
    category: Category


class CorrectionRequest(BaseModel):
    transaction_id: str
    category: Category


class CorrectionResult(BaseModel):
    category: Category
    updated_ids: list[str]


class Budget(BaseModel):
    category: Category
    limit: float = Field(ge=0)


class BudgetUpdate(BaseModel):
    limit: float = Field(ge=0)


InsightType = Literal["positive", "negative", "neutral"]


class Insight(BaseModel):
    id: str
    text: str
    type: InsightType
