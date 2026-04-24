from pydantic import BaseModel


class Transaction(BaseModel):
    id: str
    date: str
    description: str
    amount: float
    category: str
    corrected: bool
    merchant: str
