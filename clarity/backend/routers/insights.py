import uuid
import pandas as pd
from fastapi import APIRouter
from pydantic import BaseModel
from typing import Literal

from clarity.backend.routers.transactions import _store

router = APIRouter(prefix="/insights", tags=["insights"])

InsightType = Literal["positive", "negative", "neutral"]


class Insight(BaseModel):
    id: str
    text: str
    type: InsightType


def _transactions_df() -> pd.DataFrame:
    rows = [tx.model_dump() for tx in _store.values()]
    if not rows:
        return pd.DataFrame()
    df = pd.DataFrame(rows)
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    return df


def _top_category_insight(df: pd.DataFrame) -> str | None:
    expenses = df[df["amount"] < 0].copy()
    if expenses.empty:
        return None
    by_cat = expenses.groupby("category")["amount"].sum().abs().sort_values(ascending=False)
    top = by_cat.index[0]
    pct = int(by_cat.iloc[0] / by_cat.sum() * 100)
    return f"{pct}% of your spending goes to {top}"


def _weekend_vs_weekday(df: pd.DataFrame) -> str | None:
    expenses = df[df["amount"] < 0].dropna(subset=["date"]).copy()
    if len(expenses) < 10:
        return None
    expenses["is_weekend"] = expenses["date"].dt.dayofweek >= 5
    weekend_avg = expenses[expenses["is_weekend"]]["amount"].abs().mean()
    weekday_avg = expenses[~expenses["is_weekend"]]["amount"].abs().mean()
    if weekday_avg == 0:
        return None
    ratio = weekend_avg / weekday_avg
    if ratio >= 1.2:
        pct = int((ratio - 1) * 100)
        return f"You spend {pct}% more per transaction on weekends than weekdays"
    if ratio <= 0.8:
        pct = int((1 - ratio) * 100)
        return f"Your weekday spending is {pct}% higher per transaction than weekends"
    return None


def _month_over_month(df: pd.DataFrame) -> str | None:
    expenses = df[df["amount"] < 0].dropna(subset=["date"]).copy()
    if expenses.empty:
        return None
    expenses["month"] = expenses["date"].dt.to_period("M")
    monthly = expenses.groupby("month")["amount"].sum().abs().sort_index()
    if len(monthly) < 2:
        return None
    last, prev = monthly.iloc[-1], monthly.iloc[-2]
    if prev == 0:
        return None
    change = (last - prev) / prev * 100
    direction = "up" if change > 0 else "down"
    return f"Total spending is {direction} {abs(int(change))}% vs last month"


def _recurring_transactions(df: pd.DataFrame) -> str | None:
    expenses = df[df["amount"] < 0].copy()
    if expenses.empty:
        return None
    counts = expenses.groupby("merchant")["amount"].count()
    recurring = counts[counts >= 2]
    if recurring.empty:
        return None
    n = len(recurring)
    return f"{n} merchant{'s' if n != 1 else ''} appear{'s' if n == 1 else ''} to be recurring"


def _largest_single_expense(df: pd.DataFrame) -> str | None:
    expenses = df[df["amount"] < 0]
    if expenses.empty:
        return None
    row = expenses.loc[expenses["amount"].abs().idxmax()]
    return f"Largest single expense: {row['merchant']} (£{abs(row['amount']):.2f})"


def _classify(text: str) -> InsightType:
    lowered = text.lower()
    if any(w in lowered for w in ("up ", "more", "highest", "largest", "over")):
        return "negative"
    if any(w in lowered for w in ("down ", "less", "lower", "saved")):
        return "positive"
    return "neutral"


def _make(text: str) -> Insight:
    return Insight(id=str(uuid.uuid4()), text=text, type=_classify(text))


@router.get("", response_model=list[Insight])
def get_insights() -> list[Insight]:
    df = _transactions_df()
    if df.empty:
        return [_make("Upload a CSV to see personalised insights")]

    generators = [
        _top_category_insight,
        _weekend_vs_weekday,
        _month_over_month,
        _recurring_transactions,
        _largest_single_expense,
    ]

    chips: list[Insight] = []
    for fn in generators:
        result = fn(df)
        if result:
            chips.append(_make(result))

    return chips if chips else [_make("Not enough data for insights yet")]
