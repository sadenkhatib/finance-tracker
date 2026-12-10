"""Analytics tests on small hand-built histories."""

import uuid
from datetime import date, timedelta

from backend.analytics import (
    _frame,
    build_analytics,
    build_insights,
    detect_anomalies,
    detect_recurring,
    payday_effect,
)
from backend.models import Transaction


def tx(
    day: date, merchant: str, amount: float, category: str, currency: str = "USD"
) -> Transaction:
    return Transaction(
        id=str(uuid.uuid4()),
        date=day.isoformat(),
        description=merchant.upper(),
        merchant=merchant,
        amount=amount,
        category=category,
        corrected=False,
        currency=currency,
    )


START = date(2024, 1, 1)


def months(n: int, day: int, merchant: str, amount: float, category: str) -> list[Transaction]:
    return [tx(date(2024, m, day), merchant, amount, category) for m in range(1, n + 1)]


def test_monthly_subscription_is_recurring() -> None:
    df, _ = _frame(months(4, 5, "Netflix", -15.49, "Subscriptions"))
    [r] = detect_recurring(df)
    assert (r.merchant, r.cadence, r.amount, r.annual_cost) == ("Netflix", "monthly", 15.49, 185.88)
    assert r.next_date == "2024-05-05"


def test_bills_may_vary_but_groceries_must_match_exactly() -> None:
    bills = [tx(date(2024, m, 20), "Power Co", -100 - m * 3, "Utilities") for m in range(1, 5)]
    shop = [tx(date(2024, m, 3), "Corner Market", -50 - m * 3, "Groceries") for m in range(1, 5)]
    df, _ = _frame(bills + shop)
    assert [r.merchant for r in detect_recurring(df)] == ["Power Co"]


def test_irregular_or_stopped_charges_are_not_recurring() -> None:
    irregular = [tx(START + timedelta(days=d), "Gym", -30, "Health") for d in (0, 10, 50, 55)]
    stopped = months(3, 1, "Old App", -5, "Subscriptions")
    latest = [tx(date(2024, 9, 1), "Cafe", -4, "Dining")]
    df, _ = _frame(irregular + stopped + latest)
    assert detect_recurring(df) == []


def test_transfers_never_count_as_recurring() -> None:
    df, _ = _frame(months(4, 1, "Card Repayment", -500, "Other"))
    assert detect_recurring(df) == []


def test_robust_anomaly_flags_one_big_charge() -> None:
    normal = [tx(START + timedelta(days=i), "Diner", -(12 + i % 4), "Dining") for i in range(10)]
    big = tx(START + timedelta(days=11), "Steakhouse", -180, "Dining")
    df, _ = _frame([*normal, big])
    [a] = detect_anomalies(df, [])
    assert a.transaction_id == big.id
    assert a.times_typical > 10


def test_payday_effect() -> None:
    txs: list[Transaction] = []
    for m in (1, 2, 3):
        txs.append(tx(date(2024, m, 1), "Employer", 3000, "Income"))
        for d in range(1, 28):
            spend = 60 if d <= 7 else 20  # 3× more in the week after payday
            txs.append(tx(date(2024, m, d), "Shop", -spend, "Shopping"))
    df, _ = _frame(txs)
    effect = payday_effect(df)
    assert effect is not None and effect.paydays == 3
    assert 2.5 < effect.ratio < 3.5
    assert any("after payday" in i.text for i in build_insights(txs))


def test_uses_main_currency_and_its_symbol() -> None:
    txs = [
        *[tx(START + timedelta(days=i), "Pret", -8, "Dining", "GBP") for i in range(12)],
        tx(START, "Hotel", -900, "Travel", "USD"),
    ]
    result = build_analytics(txs)
    assert result.currency == "GBP"
    assert result.monthly[0].spending == 96.0  # the USD hotel is left out
    assert all("$" not in i.text for i in build_insights(txs))


def test_reference_month_is_latest_data_not_today() -> None:
    result = build_analytics(months(3, 10, "Netflix", -15.49, "Subscriptions"))
    assert result.reference_month == "2024-03"


def test_empty_history() -> None:
    assert build_analytics([]).recurring == []
    assert build_insights([])[0].text.startswith("Upload")


def test_refunds_reduce_monthly_spending() -> None:
    history = [
        tx(date(2024, 3, 2), "Shop A", -100.0, "Shopping"),
        tx(date(2024, 3, 5), "Shop A", 30.0, "Shopping"),  # refund
        tx(date(2024, 3, 6), "Employer", 2000.0, "Income"),
        tx(date(2024, 3, 7), "Card payment", 500.0, "Other"),  # neither income nor a refund
    ]
    (month,) = build_analytics(history).monthly
    assert month.spending == 70.0
    assert month.income == 2000.0


def test_occasional_bigger_meals_are_not_unusual() -> None:
    def day(n: int) -> date:
        return START + timedelta(days=n)

    lunches = [tx(day(i * 3), "Cafe", -12.0 - i % 5, "Dining") for i in range(14)]
    dinners = [tx(day(i * 9 + 1), "Bistro", -85.0 - i * 10, "Dining") for i in range(5)]
    one_off = [tx(START + timedelta(days=50), "Gadget Store", -420.0, "Shopping")]
    shopping = [tx(START + timedelta(days=i * 4), "Shop", -20.0 - i, "Shopping") for i in range(10)]
    df, _ = _frame(lunches + dinners + one_off + shopping)
    found = detect_anomalies(df, [])
    assert [a.category for a in found] == ["Shopping"]
    assert found[0].amount == 420.0


def test_payments_to_and_from_people_are_counted_apart() -> None:
    history = [
        tx(date(2024, 3, 2), "Shop", -100.0, "Shopping"),
        tx(date(2024, 3, 3), "Employer", 2000.0, "Income"),
        tx(date(2024, 3, 4), "Zelle payment to Sam", -600.0, "Other"),
        tx(date(2024, 3, 5), "Venmo from Alex", 40.0, "Other"),
        tx(date(2024, 3, 6), "Payment to card", -500.0, "Other"),  # own card: not counted
    ]
    (month,) = build_analytics(history).monthly
    assert (month.spending, month.income) == (100.0, 2000.0)
    assert (month.sent, month.received) == (600.0, 40.0)
