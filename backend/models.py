from typing import Literal, get_args

from pydantic import BaseModel, Field

Category = Literal[
    "Groceries",
    "Dining",
    "Transport",
    "Entertainment",
    "Subscriptions",
    "Shopping",
    "Health",
    "Travel",
    "Utilities",
    "Giving",
    "Income",
    "Other",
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
    currency: str = "USD"


class NewTransaction(BaseModel):
    """A transaction entered by hand in the app."""

    date: str
    description: str
    merchant: str
    amount: float
    category: Category
    currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")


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


# ── Analytics ─────────────────────────────────────────────────────────────────

Cadence = Literal["weekly", "fortnightly", "monthly", "quarterly", "yearly"]


class RecurringPayment(BaseModel):
    merchant: str
    category: str
    cadence: Cadence
    amount: float  # typical charge, positive
    annual_cost: float
    occurrences: int
    last_date: str
    next_date: str


class Anomaly(BaseModel):
    transaction_id: str
    category: str
    amount: float  # positive
    typical: float  # median charge in that category
    times_typical: float


class MonthTotal(BaseModel):
    month: str  # YYYY-MM
    spending: float
    income: float
    # Payments to and from people (Zelle, Venmo...): not spending or income,
    # but real money out and in, so Cashflow counts them.
    sent: float = 0.0
    received: float = 0.0


class Projection(BaseModel):
    month: str
    spent_so_far: float
    projected: float
    days_elapsed: int
    days_in_month: int


class PaydayEffect(BaseModel):
    paydays: int
    daily_after: float  # avg daily discretionary spend in the 7 days after payday
    daily_rest: float  # avg daily discretionary spend the rest of the cycle
    ratio: float


class Analytics(BaseModel):
    currency: str
    reference_month: str | None  # latest month with data, YYYY-MM
    recurring: list[RecurringPayment]
    anomalies: list[Anomaly]
    monthly: list[MonthTotal]
    projection: Projection | None
    payday: PaydayEffect | None


class ClearResult(BaseModel):
    removed: int
