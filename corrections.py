import json
import os

CORRECTIONS_FILE = "corrections.json"


def load_corrections() -> dict:
    if os.path.exists(CORRECTIONS_FILE):
        with open(CORRECTIONS_FILE, "r") as f:
            return json.load(f)
    return {}


def save_correction(description: str, category: str):
    corrections = load_corrections()
    corrections[description.lower()] = category
    with open(CORRECTIONS_FILE, "w") as f:
        json.dump(corrections, f, indent=2)


def apply_corrections(description: str, auto_category: str, corrections: dict) -> str:
    return corrections.get(description.lower(), auto_category)
