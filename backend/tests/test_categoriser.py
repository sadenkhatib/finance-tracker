"""Pipeline tests. Gemini is never called here: GEMINI_API_KEY is cleared."""

import pytest

from backend import categoriser
from backend.categoriser import categorise_transactions
from backend.mapper import merchant_key, normalise_merchant


@pytest.fixture(autouse=True)
def no_gemini(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("SQ *BLUE BOTTLE COFFEE CHICAGO IL", "Blue Bottle Coffee"),
        ("TST* SHAKE SHACK CHICAGO IL", "Shake Shack"),
        ("BP#6734801 CHICAGO IL", "BP"),
        ("WHOLEFDS #10196 BROOKLYN NY", "Wholefds"),
        ("AMAZON.COM*MQ7TB7NV3 AMZN.COM/BILL WA", "Amazon"),
        ("HULU 888-265-0118 CA", "Hulu"),
        ("PENDING - UBER *TRIP 3RZJM", "Uber Trip"),
        ("DOORDASH*CHIPOTLE SAN FRANCISCO CA", "Doordash Chipotle"),
        ("RECURRING PAYMENT NETFLIX.COM", "Netflix"),
        ("SALARY EMPLOYER LTD", "Salary Employer"),
        ("McDonald's", "McDonald's"),
        ("PAYROLL DIRECT DEP NORTHWIND LABS", "Northwind Labs"),
        ("CON EDISON BILL PAYMENT", "Con Edison"),
        ("SPECTRUM INTERNET AUTOPAY", "Spectrum Internet"),
        ("LYFT *RIDE SAT 8PM", "Lyft Ride"),
        ("SPOTIFY USA 877-778-1161", "Spotify"),
        ("UNIQLO USA 5TH AVE", "Uniqlo"),
        ("APPLE.COM/BILL ICLOUD", "Apple"),
        ("CVS/PHARMACY #04471", "CVS Pharmacy"),
        ("WHOLEFDS MKT #10234", "Wholefds Market"),
        ("AMAZON MKTPL*2K4L19", "Amazon Marketplace"),
        ("WWW COSTCO COM", "Costco"),
        ("ANDY'S - ORLAND PARK ORLAND PARK IL          11/28", "Andy's Orland Park"),
        ("CULVERS OF ORLAND PARK ORLAND PARK IL        07/16", "Culvers of Orland Park"),
        ("WWW.SHOPNAME.ORG WWW.SHOPNAME.ORG VA 09/11", "Shopname"),
        ("Pirate Ship      payment    payment         WEB ID: 1234567", "Pirate Ship"),
        ("ACME CORP PAYROLL PPD ID: 9111111101", "Acme Corp Payroll"),
        ("TRADER JOE S #552", "Trader Joe's"),
        ("COSTCO WHSE #0388", "Costco"),
        ("MEIJER STORE #123", "Meijer"),
    ],
)
def test_normalise_merchant(raw: str, expected: str) -> None:
    assert normalise_merchant(raw) == expected


def test_same_merchant_shares_a_key() -> None:
    assert merchant_key("UBER *TRIP 5XQFD") == merchant_key("PENDING - UBER *TRIP 3RZJM")


def test_layers_run_in_order() -> None:
    descriptions = [
        "CORNER PHARMACY",
        "CORNER PHARMACY",
        "MYSTERY CO",
        "ACME PAYROLL",
        "QWERTY LABS",
    ]
    decisions = categorise_transactions(
        descriptions,
        amounts=[-10, -10, -5, 2000, 50],
        bank_categories=["", "Restaurants", "", "", ""],
        corrections={merchant_key("CORNER PHARMACY"): "Shopping"},
    )
    assert [(d.category, d.source) for d in decisions] == [
        ("Shopping", "correction"),  # correction beats the bank label
        ("Shopping", "correction"),
        ("Other", "default"),  # nothing matched, no LLM available
        ("Income", "keyword"),
        ("Income", "sign"),  # money in with no other match
    ]


def test_bank_category_and_mcc() -> None:
    decisions = categorise_transactions(
        ["SOMEWHERE", "ELSEWHERE", "ANOTHER"],
        amounts=[-1, -1, -1],
        bank_categories=["Food & Drink", "", "Payments"],
        mccs=["", "5411", ""],
    )
    assert [(d.category, d.source) for d in decisions] == [
        ("Dining", "bank"),
        ("Groceries", "bank"),
        ("Other", "default"),  # vague labels fall through
    ]


def test_keywords_need_whole_words() -> None:
    # "bus" must not match "business", "rent" must not match "parent".
    decisions = categorise_transactions(["BUSINESS PARENT CO"], amounts=[-1])
    assert decisions[0].source == "default"


def test_cache_then_llm_then_store(monkeypatch: pytest.MonkeyPatch) -> None:
    sent: list[list[str]] = []

    def fake_llm(merchants: list[str]) -> dict[str, str]:
        sent.append(merchants)
        return {m: "Subscriptions" for m in merchants}

    monkeypatch.setattr(categoriser, "_llm_categorise", fake_llm)
    stored: dict[str, str] = {}
    decisions = categorise_transactions(
        ["NETFLIX.COM", "RECURRING PAYMENT NETFLIX.COM", "WIDGETCORP"],
        amounts=[-15, -15, -5],
        cache_lookup=lambda keys: {"widgetcorp": "Shopping"} if "widgetcorp" in keys else {},
        cache_store=stored.update,
    )
    assert [(d.category, d.source) for d in decisions] == [
        ("Subscriptions", "llm"),
        ("Subscriptions", "llm"),
        ("Shopping", "cache"),
    ]
    assert sent == [["Netflix"]]  # one call, deduplicated by merchant
    assert stored == {"netflix": "Subscriptions"}


def test_llm_failure_defaults_to_other(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(categoriser, "_llm_categorise", lambda merchants: {})
    decisions = categorise_transactions(["WIDGETCORP"], amounts=[-5])
    assert (decisions[0].category, decisions[0].source) == ("Other", "default")


def test_llm_is_skipped_when_switched_off(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    calls: list[list[str]] = []

    def fake_llm(names: list[str]) -> dict[str, str]:
        calls.append(names)
        return {n: "Dining" for n in names}

    monkeypatch.setattr("backend.categoriser._llm_categorise", fake_llm)
    off = categorise_transactions(["ZXQV HOLDINGS 4471"], amounts=[-12.0], use_llm=False)
    assert calls == []
    assert off[0].category == "Other"

    on = categorise_transactions(["ZXQV HOLDINGS 4471"], amounts=[-12.0])
    assert len(calls) == 1
    assert on[0].category == "Dining"


@pytest.mark.parametrize(
    "description",
    [
        "Payment Thank You-Mobile",
        "AUTOMATIC PAYMENT - THANK",
        "Zelle payment to JOHN SMITH JPM99abc12",
        "ONLINE TRANSFER TO CHK ...1234",
        "Payment to Chase card ending in 1234 11/02",
        "VENMO PAYMENT 1023456789",
        "BOOK TRANSFER CREDIT B/O: SOME BANK REF: 12345",
        "PAYPAL           TRANSFER                   PPD ID: PAYPALSD11",
        "Online RealTime payment to Brokerage Securities transaction#: 123",
        "WITHDRAWAL 08/06",
        "INTERNATIONAL INCOMING WIRE FEE",
        "MONTHLY SERVICE FEE",
    ],
)
def test_transfers_and_card_payments_are_other(description: str) -> None:
    decision = categorise_transactions([description], amounts=[100.0], use_llm=False)[0]
    assert (decision.category, decision.source) == ("Other", "keyword")


def test_bills_are_still_utilities() -> None:
    for d in ["SPECTRUM INTERNET AUTOPAY", "VERIZON WIRELESS AUTOPAY"]:
        decision = categorise_transactions([d], amounts=[-80.0], use_llm=False)[0]
        assert decision.category == "Utilities"


def test_chase_health_and_wellness_label() -> None:
    decision = categorise_transactions(
        ["WALGREENS #1234"], bank_categories=["Health & Wellness"], use_llm=False
    )[0]
    assert decision.category == "Health"


def test_money_out_is_never_income() -> None:
    def cache(keys: list[str]) -> dict[str, str]:
        return {k: "Income" for k in keys}  # a bad cached answer

    out = categorise_transactions(["QWERTY LABS"], amounts=[-15.0], cache_lookup=cache)
    assert out[0].category == "Other"
    kept = categorise_transactions(
        ["QWERTY LABS"], amounts=[-15.0], corrections={"qwerty labs": "Income"}
    )
    assert kept[0].category == "Income"  # the user's own choice stands


def test_membership_fees_are_not_bank_fees() -> None:
    assert categorise_transactions(["CITY GYM CLUB FEES"], amounts=[-24.99])[0].category != "Other"


def test_bank_label_is_reused_for_the_same_merchant(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[list[str]] = []

    def fake_llm(merchants: list[str]) -> dict[str, str]:
        calls.append(merchants)
        return {n: "Groceries" for n in merchants}

    monkeypatch.setattr("backend.categoriser._llm_categorise", fake_llm)
    # Same file: the card row is labelled by the bank, the debit row isn't.
    same_file = categorise_transactions(
        ["ANDY'S - ORLAND PARK", "ANDY'S - ORLAND PARK ORLAND PARK IL 11/28"],
        amounts=[-9.0, -8.0],
        bank_categories=["Food & Drink", ""],
    )
    # A later file, with the label remembered from an earlier upload.
    later = categorise_transactions(
        ["ANDY'S - ORLAND PARK ORLAND PARK IL 12/02"],
        amounts=[-7.0],
        bank_history={"andys orland park": "Dining"},
    )
    assert [d.category for d in same_file] == ["Dining", "Dining"]
    assert later[0].category == "Dining"
    assert calls == []  # never asked Gemini


@pytest.mark.parametrize(
    "description,bank",
    [
        ("ISLAMIC RELIEF EM ECOMM", ""),
        ("PALOS ISLAMIC CENTER", ""),
        ("GRACE COMMUNITY CHURCH ONLINE", ""),
        ("WWW.SOMECHARITY.ORG WWW.SOMECHARITY.ORG VA 09/11", ""),
        ("QWERTY LABS", "Gifts & Donations"),
    ],
)
def test_donations_are_giving(description: str, bank: str) -> None:
    out = categorise_transactions([description], amounts=[-10.0], bank_categories=[bank])
    assert out[0].category == "Giving"
