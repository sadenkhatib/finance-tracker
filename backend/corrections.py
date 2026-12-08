import json
import os

CORRECTIONS_FILE = os.path.join(os.path.dirname(__file__), "corrections.json")

VALID_CATEGORIES: frozenset[str] = frozenset({
    "Groceries",
    "Dining",
    "Transport",
    "Entertainment",
    "Subscriptions",
    "Shopping",
    "Health",
    "Travel",
    "Utilities",
    "Income",
    "Other",
})


def load_corrections() -> dict[str, str]:
    if os.path.exists(CORRECTIONS_FILE):
        with open(CORRECTIONS_FILE, "r") as f:
            return json.load(f)
    return {}


def save_correction(description: str, category: str) -> None:
    corrections = load_corrections()
    corrections[description.lower()] = category
    with open(CORRECTIONS_FILE, "w") as f:
        json.dump(corrections, f, indent=2)


def apply_corrections(description: str, auto_category: str, corrections: dict[str, str]) -> str:
    return corrections.get(description.lower(), auto_category)
