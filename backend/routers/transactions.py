import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from starlette.concurrency import run_in_threadpool

from backend import repository
from backend.db import UserContext, get_user
from backend.mapper import map_csv, read_bank_csv
from backend.models import ClearResult, NewTransaction, Transaction

router = APIRouter(prefix="/transactions", tags=["transactions"])

CurrentUser = Annotated[UserContext, Depends(get_user)]


@router.get("", response_model=list[Transaction])
def get_transactions(user: CurrentUser) -> list[Transaction]:
    return repository.list_transactions(user)


# Years of bank history is well under 1 MB; anything far bigger isn't a bank export.
MAX_UPLOAD_BYTES = 5 * 1024 * 1024


@router.post("/upload", response_model=list[Transaction])
async def upload_csv(
    user: CurrentUser,
    file: Annotated[UploadFile, File(description="Bank CSV export")],
) -> list[Transaction]:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are accepted.")

    contents = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413, detail="This file is too large. Bank CSV exports are under 5 MB."
        )
    try:
        df = read_bank_csv(contents)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not parse CSV: {exc}") from exc

    df, _mapping, warnings = map_csv(df)
    if not {"Date", "Description", "Amount"}.issubset(df.columns):
        raise HTTPException(
            status_code=422,
            detail=f"CSV is missing required columns. {' '.join(warnings)}",
        )

    try:
        added, _skipped = await run_in_threadpool(repository.import_transactions, user, df)
    except repository.NoUsableRowsError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return added


@router.post("", response_model=Transaction, status_code=status.HTTP_201_CREATED)
def create_transaction(user: CurrentUser, body: NewTransaction) -> Transaction:
    return repository.create_transaction(user, body)


@router.delete("", response_model=ClearResult)
def clear_transactions(
    user: CurrentUser,
    include_learning: Annotated[
        bool, Query(description="Also forget category corrections and budgets")
    ] = False,
) -> ClearResult:
    return ClearResult(removed=repository.clear_data(user, include_learning))


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(user: CurrentUser, transaction_id: uuid.UUID) -> Response:
    if not repository.delete_transaction(user, str(transaction_id)):
        raise HTTPException(status_code=404, detail="Transaction not found.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
