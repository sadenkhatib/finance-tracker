"""Reading uploaded exports before mapping."""

import pandas as pd
import pytest

from backend import repository
from backend.db import UserContext
from backend.mapper import map_csv, read_bank_csv

# Chase checking layout: every row ends with an extra comma.
CHASE_CHECKING = (
    b"Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #\n"
    b'DEBIT,12/08/2026,"CARD AUTOPAY PPD ID: 123",-412.55,ACH_DEBIT,1834.20,,\n'
    b'CREDIT,12/05/2026,"ACME CORP PAYROLL PPD ID: 999",1650.00,ACH_CREDIT,2246.75,,\n'
)


def test_trailing_comma_rows_keep_their_columns() -> None:
    df, mapping, _ = map_csv(read_bank_csv(CHASE_CHECKING))
    assert mapping["date"] == "Posting Date"
    assert df["Date"].notna().all()
    assert df["Description"].tolist() == [
        "CARD AUTOPAY PPD ID: 123",
        "ACME CORP PAYROLL PPD ID: 999",
    ]


def test_byte_order_mark_is_ignored() -> None:
    df = read_bank_csv(b"\xef\xbb\xbfDate,Description,Amount\n2026-12-01,Shop,-5\n")
    assert list(df.columns) == ["Date", "Description", "Amount"]


def test_unreadable_dates_are_an_error_not_nothing_new() -> None:
    df = pd.DataFrame({"Date": [pd.NaT, pd.NaT], "Description": ["A", "B"], "Amount": [-1.0, -2.0]})
    ctx = UserContext(id="u", db=None)  # type: ignore[arg-type]  # never reached
    with pytest.raises(repository.NoUsableRowsError):
        repository.import_transactions(ctx, df)


def test_oversized_upload_is_refused() -> None:
    from fastapi.testclient import TestClient

    from backend.db import get_user
    from backend.main import app
    from backend.routers.transactions import MAX_UPLOAD_BYTES

    app.dependency_overrides[get_user] = lambda: UserContext(id="u", db=None)  # type: ignore[arg-type]
    try:
        big = b"Date,Description,Amount\n" + b"x" * MAX_UPLOAD_BYTES
        res = TestClient(app).post(
            "/transactions/upload", files={"file": ("big.csv", big, "text/csv")}
        )
    finally:
        app.dependency_overrides.clear()
    assert res.status_code == 413
