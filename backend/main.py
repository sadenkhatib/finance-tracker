from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.routers import transactions, corrections, insights

app = FastAPI(title="Clarity Finance API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(transactions.router)
app.include_router(corrections.router)
app.include_router(insights.router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
