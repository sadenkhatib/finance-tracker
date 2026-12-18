import os

from dotenv import load_dotenv

# Load .env from the project root before anything reads os.environ
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

from fastapi import FastAPI  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402

from backend.routers import analytics, budgets, corrections, insights, transactions  # noqa: E402

DEFAULT_ORIGINS = "http://localhost:5173,http://localhost:5174,http://localhost:3000"
ALLOWED_ORIGINS = [
    o.strip() for o in os.environ.get("ALLOWED_ORIGINS", DEFAULT_ORIGINS).split(",") if o.strip()
]

app = FastAPI(title="Clarity Finance API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(transactions.router)
app.include_router(corrections.router)
app.include_router(insights.router)
app.include_router(budgets.router)
app.include_router(analytics.router)


# HEAD too: uptime monitors such as UptimeRobot check with HEAD by default.
@app.api_route("/health", methods=["GET", "HEAD"])
def health() -> dict[str, str]:
    return {"status": "ok"}
