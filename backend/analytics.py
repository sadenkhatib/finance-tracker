"""Data science layer: recurring payments, anomalies, payday cycle, trends.

All analysis is relative to the latest date in the user's data, not today, so
an export from last year still gets meaningful "this month" numbers.

"Spending" here means money out in a real category: Income is excluded, and
so is Other, which holds transfers, card repayments and fees that would
otherwise swamp everything else. When a user has several currencies, only
the most common one is analysed, so amounts are never summed across them.
"""

import calendar
import uuid
from dataclasses import dataclass

import numpy as np
import pandas as pd

from backend.categoriser import PERSON_PAYMENT
from backend.models import (
    Analytics,
    Anomaly,
    Cadence,
    Insight,
    InsightType,
    MonthTotal,
    PaydayEffect,
    Projection,
    RecurringPayment,
    Transaction,
)

# ── Shared helpers ────────────────────────────────────────────────────────────

_SYMBOLS = {"USD": "$", "GBP": "£", "EUR": "€", "JPY": "¥", "CAD": "CA$", "AUD": "A$", "INR": "₹"}
_NON_SPENDING = {"Income", "Other"}
_FIXED_COSTS = {"Utilities", "Subscriptions"}  # not discretionary
# Day-to-day categories: only count as recurring if the charge is identical
# each time (a real subscription), not just "similar" like a bill would be.
_DISCRETIONARY = {"Groceries", "Dining", "Transport", "Shopping", "Entertainment"}


def _money(amount: float, currency: str) -> str:
    symbol = _SYMBOLS.get(currency, f"{currency} ")
    return f"{symbol}{amount:,.2f}" if amount < 100 else f"{symbol}{amount:,.0f}"


def _frame(transactions: list[Transaction]) -> tuple[pd.DataFrame, str]:
    """DataFrame of the user's main-currency transactions, plus that currency."""
    if not transactions:
        return pd.DataFrame(), "USD"
    df = pd.DataFrame([t.model_dump() for t in transactions])
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    df = df.dropna(subset=["date"])
    if df.empty:
        return df, "USD"
    currency = str(df["currency"].mode().iloc[0])
    df = df[df["currency"] == currency].copy()
    df["key"] = df["merchant"].str.lower().str.strip()
    df["month"] = df["date"].dt.to_period("M")
    return df, currency


def _spending(df: pd.DataFrame, net_refunds: bool = False) -> pd.DataFrame:
    """Spending rows with a positive `value`. Purchases only by default, for
    checks on individual charges. With net_refunds, money back in a spending
    category (a refund) is included with a negative value, so totals net it off."""
    in_category = ~df["category"].isin(_NON_SPENDING)
    rows = in_category if net_refunds else in_category & (df["amount"] < 0)
    out = df[rows].copy()
    out["value"] = -out["amount"]
    return out


# ── Recurring payments ────────────────────────────────────────────────────────


@dataclass(frozen=True)
class _CadenceRule:
    name: Cadence
    min_gap: float
    max_gap: float
    per_year: float
    min_occurrences: int
    months: int = 0  # step to the next charge in calendar months (0 = use days)


_CADENCES = [
    _CadenceRule("weekly", 5, 9, 52, 3),
    _CadenceRule("fortnightly", 12, 16, 26, 3),
    _CadenceRule("monthly", 26, 35, 12, 3, months=1),
    _CadenceRule("quarterly", 80, 100, 4, 2, months=3),
    _CadenceRule("yearly", 340, 390, 1, 2, months=12),
]


def detect_recurring(df: pd.DataFrame) -> list[RecurringPayment]:
    """A merchant is recurring when its charges come at a steady interval
    (weekly … yearly) for a steady amount, and it hasn't stopped."""
    if df.empty:
        return []
    ref_date = df["date"].max()
    expenses = df[(df["amount"] < 0) & ~df["category"].isin(_NON_SPENDING)]
    found: list[RecurringPayment] = []

    for _, g in expenses.groupby("key"):
        g = g.sort_values("date")
        gaps = (g["date"] - g["date"].shift()).dt.days.dropna()
        gaps = gaps[gaps > 0]
        if gaps.empty:
            continue
        median_gap = float(gaps.median())
        rule = next((r for r in _CADENCES if r.min_gap <= median_gap <= r.max_gap), None)
        if rule is None or len(g) < rule.min_occurrences:
            continue

        steady_timing = ((gaps - median_gap).abs() <= max(3.0, 0.25 * median_gap)).mean() >= 0.75
        amounts = g["amount"].abs()
        typical = float(amounts.median())
        category = str(g["category"].mode().iloc[0])
        tolerance = 0.01 * typical if category in _DISCRETIONARY else max(1.0, 0.15 * typical)
        steady_amount = ((amounts - typical).abs() <= tolerance).mean() >= (
            1.0 if category in _DISCRETIONARY else 0.75
        )
        last = g["date"].iloc[-1]
        step = (
            pd.DateOffset(months=rule.months)
            if rule.months
            else pd.Timedelta(days=int(round(median_gap)))
        )
        still_active = (ref_date - last).days <= 2 * median_gap
        if not (steady_timing and steady_amount and still_active):
            continue

        found.append(
            RecurringPayment(
                merchant=str(g["merchant"].mode().iloc[0]),
                category=category,
                cadence=rule.name,
                amount=round(typical, 2),
                annual_cost=round(typical * rule.per_year, 2),
                occurrences=len(g),
                last_date=last.strftime("%Y-%m-%d"),
                next_date=(last + step).strftime("%Y-%m-%d"),
            )
        )
    return sorted(found, key=lambda r: r.annual_cost, reverse=True)


# ── Anomalies ─────────────────────────────────────────────────────────────────

_MIN_CATEGORY_SIZE = 6
_ANOMALY_VS_HIGH_END = 2.5


def detect_anomalies(df: pd.DataFrame, recurring: list[RecurringPayment]) -> list[Anomaly]:
    """Charges that stand out even against your bigger purchases in the same
    category: at least 2.5x the 90th-percentile of the category's other charges
    (and 3x the typical one). Comparing with the top of the range rather than
    the middle matters because spending is lopsided: lots of $15 lunches and the
    odd $90 dinner is normal, not news. Recurring bills are skipped too."""
    spend = _spending(df)
    if spend.empty:
        return []
    recurring_keys = {r.merchant.lower() for r in recurring}
    spend = spend[~spend["key"].isin(recurring_keys)]

    found: list[tuple[float, Anomaly]] = []
    for category, g in spend.groupby("category"):
        if len(g) < _MIN_CATEGORY_SIZE:
            continue
        values = g["value"].astype(float)
        median = float(values.median())
        if median <= 0:
            continue
        for idx, row in g.iterrows():
            value = float(row["value"])
            high_end = float(values.drop(idx).quantile(0.9))
            if high_end <= 0:
                continue
            if (
                value >= _ANOMALY_VS_HIGH_END * high_end
                and value >= 3 * median
                and value - median >= 10
            ):
                found.append(
                    (
                        value / high_end,
                        Anomaly(
                            transaction_id=str(row["id"]),
                            category=str(category),
                            amount=round(value, 2),
                            typical=round(median, 2),
                            times_typical=round(value / median, 1),
                        ),
                    )
                )
    found.sort(key=lambda pair: pair[0], reverse=True)
    return [a for _, a in found[:20]]


# ── Monthly totals and projection ─────────────────────────────────────────────


def monthly_totals(df: pd.DataFrame) -> list[MonthTotal]:
    if df.empty:
        return []
    spend = _spending(df, net_refunds=True).groupby("month")["value"].sum().clip(lower=0)
    income = df[(df["amount"] > 0) & (df["category"] == "Income")].groupby("month")["amount"].sum()
    person = df[
        (df["category"] == "Other") & df["description"].str.contains(PERSON_PAYMENT, na=False)
    ]
    sent = (-person[person["amount"] < 0]["amount"]).groupby(person["month"]).sum()
    received = person[person["amount"] > 0]["amount"].groupby(person["month"]).sum()
    months = pd.period_range(df["month"].min(), df["month"].max(), freq="M")
    return [
        MonthTotal(
            month=str(m),
            spending=round(float(spend.get(m, 0.0)), 2),
            income=round(float(income.get(m, 0.0)), 2),
            sent=round(float(sent.get(m, 0.0)), 2),
            received=round(float(received.get(m, 0.0)), 2),
        )
        for m in months
    ]


def _is_complete(ref_date: pd.Timestamp) -> bool:
    return ref_date.day >= calendar.monthrange(ref_date.year, ref_date.month)[1] - 1


def project_month(df: pd.DataFrame) -> Projection | None:
    """Where the latest month will land: spending so far, plus the remaining
    days at the daily rate of the previous (up to three) full months. Falls
    back to this month's own pace when there's no history."""
    spend = _spending(df, net_refunds=True)
    if spend.empty:
        return None
    ref_date = df["date"].max()
    month = ref_date.to_period("M")
    days_in_month = calendar.monthrange(ref_date.year, ref_date.month)[1]
    days_elapsed = int(ref_date.day)
    so_far = float(spend.loc[spend["month"] == month, "value"].sum())

    history = spend[(spend["month"] < month) & (spend["month"] >= month - 3)]
    if not history.empty:
        n_months = history["month"].nunique()
        history_days = sum(m.days_in_month for m in history["month"].unique())
        daily = float(history["value"].sum()) / history_days if n_months else 0.0
    else:
        daily = so_far / max(days_elapsed, 1)

    projected = so_far + daily * max(days_in_month - days_elapsed, 0)
    return Projection(
        month=str(month),
        spent_so_far=round(so_far, 2),
        projected=round(projected, 2),
        days_elapsed=days_elapsed,
        days_in_month=days_in_month,
    )


# ── Payday cycle ──────────────────────────────────────────────────────────────

_AFTER_PAYDAY_DAYS = 7


def payday_effect(df: pd.DataFrame) -> PaydayEffect | None:
    """Compare discretionary spending per day in the week after each payday
    with the rest of the pay cycle. Paydays are the larger income deposits
    (at least half the biggest one), so small refunds don't count."""
    income = df[(df["amount"] > 0) & (df["category"] == "Income")]
    if income.empty:
        return None
    salary = income[income["amount"] >= 0.5 * income["amount"].max()]
    paydays = sorted(salary["date"].dt.normalize().unique())
    if len(paydays) < 2:
        return None

    spend = _spending(df)
    spend = spend[~spend["category"].isin(_FIXED_COSTS)]
    if len(spend) < 15:
        return None
    start, end = paydays[0], df["date"].max().normalize()
    daily = (
        spend[spend["date"] >= start]
        .groupby(spend["date"].dt.normalize())["value"]
        .sum()
        .reindex(pd.date_range(start, end, freq="D"), fill_value=0.0)
    )
    last_payday = pd.Series(pd.NaT, index=daily.index)
    last_payday[last_payday.index.isin(paydays)] = last_payday.index[
        last_payday.index.isin(paydays)
    ]
    days_since = (daily.index.to_series() - last_payday.ffill()).dt.days

    after = daily[days_since < _AFTER_PAYDAY_DAYS]
    rest = daily[days_since >= _AFTER_PAYDAY_DAYS]
    if len(after) < 7 or len(rest) < 7 or rest.mean() <= 0 or after.sum() <= 0:
        return None
    return PaydayEffect(
        paydays=len(paydays),
        daily_after=round(float(after.mean()), 2),
        daily_rest=round(float(rest.mean()), 2),
        ratio=round(float(after.mean() / rest.mean()), 2),
    )


# ── Everything together ───────────────────────────────────────────────────────


def build_analytics(transactions: list[Transaction]) -> Analytics:
    df, currency = _frame(transactions)
    if df.empty:
        return Analytics(
            currency=currency,
            reference_month=None,
            recurring=[],
            anomalies=[],
            monthly=[],
            projection=None,
            payday=None,
        )
    recurring = detect_recurring(df)
    return Analytics(
        currency=currency,
        reference_month=str(df["date"].max().to_period("M")),
        recurring=recurring,
        anomalies=detect_anomalies(df, recurring),
        monthly=monthly_totals(df),
        projection=project_month(df),
        payday=payday_effect(df),
    )


# ── Insights: generate candidates, rank by effect size ────────────────────────


@dataclass(frozen=True)
class _Candidate:
    text: str
    type: InsightType
    score: float  # effect size; bigger = more worth showing


def _month_name(period: str) -> str:
    return pd.Period(period, freq="M").strftime("%B")


def _complete_months(df: pd.DataFrame, monthly: list[MonthTotal]) -> list[MonthTotal]:
    if not monthly:
        return []
    return monthly if _is_complete(df["date"].max()) else monthly[:-1]


def _payday_insight(effect: PaydayEffect | None) -> _Candidate | None:
    if effect is None:
        return None
    if effect.ratio >= 1.25:
        pct = round((effect.ratio - 1) * 100)
        return _Candidate(
            f"You spend {pct}% more per day in the week after payday",
            "negative",
            min(effect.ratio - 1, 3.0),
        )
    if effect.ratio <= 0.8:
        pct = round((1 - effect.ratio) * 100)
        return _Candidate(
            f"Your spending drops {pct}% in the week after payday", "positive", 1 - effect.ratio
        )
    return None


def _projection_insight(
    df: pd.DataFrame, projection: Projection | None, monthly: list[MonthTotal], currency: str
) -> _Candidate | None:
    if projection is None or projection.days_elapsed >= projection.days_in_month - 1:
        return None
    previous = [m.spending for m in monthly if m.month < projection.month][-3:]
    if not previous or np.mean(previous) <= 0:
        return None
    usual = float(np.mean(previous))
    pct = round((projection.projected - usual) / usual * 100)
    if abs(pct) < 10:
        return None
    word = "above" if pct > 0 else "below"
    return _Candidate(
        f"On track to spend {_money(projection.projected, currency)} in "
        f"{_month_name(projection.month)}, {abs(pct)}% {word} your usual",
        "negative" if pct > 0 else "positive",
        abs(pct) / 100,
    )


def _month_change_insight(complete: list[MonthTotal]) -> _Candidate | None:
    if len(complete) < 2 or complete[-2].spending <= 0:
        return None
    last, prev = complete[-1], complete[-2]
    pct = round((last.spending - prev.spending) / prev.spending * 100)
    if abs(pct) < 5:
        return None
    word = "up" if pct > 0 else "down"
    return _Candidate(
        f"Spending was {word} {abs(pct)}% in {_month_name(last.month)} "
        f"vs {_month_name(prev.month)}",
        "negative" if pct > 0 else "positive",
        abs(pct) / 100,
    )


def _category_shift_insight(
    df: pd.DataFrame, complete: list[MonthTotal], currency: str
) -> _Candidate | None:
    if len(complete) < 2:
        return None
    last, prev = pd.Period(complete[-1].month, "M"), pd.Period(complete[-2].month, "M")
    spend = _spending(df, net_refunds=True)
    by = spend[spend["month"].isin([last, prev])].pivot_table(
        index="category", columns="month", values="value", aggfunc="sum", fill_value=0.0
    )
    if last not in by.columns or prev not in by.columns:
        return None
    total = float(by[last].sum())
    if total <= 0:
        return None
    delta = by[last] - by[prev]
    category = str(delta.abs().idxmax())
    change, before = float(delta[category]), float(by[prev][category])
    if before <= 0 or abs(change) < 0.05 * total:
        return None
    pct = round(change / before * 100)
    if abs(pct) < 25:
        return None
    word = "up" if change > 0 else "down"
    return _Candidate(
        f"{category} {word} {abs(pct)}% in {_month_name(str(last))} "
        f"({_money(abs(change), currency)} {'more' if change > 0 else 'less'})",
        "negative" if change > 0 else "positive",
        abs(change) / total,
    )


def _subscription_insight(
    recurring: list[RecurringPayment], df: pd.DataFrame, currency: str
) -> _Candidate | None:
    if not recurring:
        return None
    annual = sum(r.annual_cost for r in recurring)
    days = max((df["date"].max() - df["date"].min()).days, 30)
    yearly_spend = max(0.0, float(_spending(df, net_refunds=True)["value"].sum())) * 365 / days
    biggest = recurring[0]
    n = len(recurring)
    return _Candidate(
        f"{n} recurring bill{'s' if n != 1 else ''} and subscriptions cost "
        f"{_money(annual, currency)} a year"
        f" — biggest is {biggest.merchant}",
        "neutral",
        min(annual / yearly_spend, 1.0) if yearly_spend > 0 else 0.1,
    )


def _anomaly_insight(
    anomalies: list[Anomaly], df: pd.DataFrame, currency: str
) -> _Candidate | None:
    if not anomalies:
        return None
    top = anomalies[0]
    merchant = df.loc[df["id"] == top.transaction_id, "merchant"]
    name = str(merchant.iloc[0]) if not merchant.empty else top.category
    return _Candidate(
        f"{name} at {_money(top.amount, currency)} was {_times(top.times_typical)} "
        f"your usual {top.category} spend",
        "negative",
        min(top.times_typical / 5, 1.0),
    )


def _times(ratio: float) -> str:
    return f"{ratio:.0f}×" if ratio >= 10 else f"{ratio:.1f}×"


def _weekend_insight(df: pd.DataFrame) -> _Candidate | None:
    spend = _spending(df)
    spend = spend[~spend["category"].isin(_FIXED_COSTS)]
    if len(spend) < 10:
        return None
    days = pd.date_range(df["date"].min().normalize(), df["date"].max().normalize(), freq="D")
    daily = spend.groupby(spend["date"].dt.normalize())["value"].sum().reindex(days, fill_value=0.0)
    weekend = daily[days.dayofweek >= 5].mean()
    weekday = daily[days.dayofweek < 5].mean()
    if weekday <= 0 or weekend <= 0:
        return None
    ratio = weekend / weekday
    if ratio >= 1.25:
        return _Candidate(
            f"You spend {round((ratio - 1) * 100)}% more per day on weekends", "negative", ratio - 1
        )
    if ratio <= 0.8:
        return _Candidate(
            f"Weekdays cost you {round((1 / ratio - 1) * 100)}% more per day than weekends",
            "neutral",
            1 / ratio - 1,
        )
    return None


def _top_category_insight(df: pd.DataFrame) -> _Candidate | None:
    spend = _spending(df, net_refunds=True)
    if spend.empty:
        return None
    by = spend.groupby("category")["value"].sum().clip(lower=0).sort_values(ascending=False)
    if by.sum() <= 0:
        return None
    share = by.iloc[0] / by.sum()
    return _Candidate(
        f"{round(share * 100)}% of your spending goes to {by.index[0]}", "neutral", 0.15
    )  # always true, so it only fills spare slots


_MAX_INSIGHTS = 5


def build_insights(transactions: list[Transaction]) -> list[Insight]:
    df, currency = _frame(transactions)
    if df.empty:
        return [
            Insight(
                id=str(uuid.uuid4()),
                text="Upload a CSV to see personalised insights",
                type="neutral",
            )
        ]

    analytics = build_analytics(transactions)
    complete = _complete_months(df, analytics.monthly)
    candidates = [
        _payday_insight(analytics.payday),
        _projection_insight(df, analytics.projection, analytics.monthly, currency),
        _month_change_insight(complete),
        _category_shift_insight(df, complete, currency),
        _subscription_insight(analytics.recurring, df, currency),
        _anomaly_insight(analytics.anomalies, df, currency),
        _weekend_insight(df),
        _top_category_insight(df),
    ]
    ranked = sorted((c for c in candidates if c is not None), key=lambda c: c.score, reverse=True)
    if not ranked:
        return [
            Insight(id=str(uuid.uuid4()), text="Not enough data for insights yet", type="neutral")
        ]
    return [Insight(id=str(uuid.uuid4()), text=c.text, type=c.type) for c in ranked[:_MAX_INSIGHTS]]
