"""Measure the categorisation pipeline on the sample bank exports.

    venv/bin/python -m backend.eval_categoriser            # free layers + Gemini
    venv/bin/python -m backend.eval_categoriser --no-llm   # free layers only

Prints, per file, the share of rows each layer decided and how many ended up
as "Other". Gemini answers are cached in memory across files, the same way
the shared merchant cache works in the app.
"""

import argparse
import os
from collections import Counter
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv

from backend.categoriser import categorise_transactions
from backend.mapper import map_csv, read_bank_csv

ROOT = Path(__file__).resolve().parent.parent
LAYERS = ["correction", "bank", "keyword", "sign", "cache", "llm", "default"]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-llm", action="store_true", help="skip Gemini")
    parser.add_argument("--show-other", action="store_true", help="list merchants left as Other")
    args = parser.parse_args()

    load_dotenv(ROOT / ".env")
    if args.no_llm:
        os.environ.pop("GEMINI_API_KEY", None)

    memory: dict[str, str] = {}
    totals: Counter[str] = Counter()
    other_total = rows_total = 0

    print(f"{'file':28} {'rows':>5} {'other':>7}  " + " ".join(f"{name:>10}" for name in LAYERS))
    for path in sorted((ROOT / "sample_data").glob("*.csv")):
        df, _, _ = map_csv(read_bank_csv(Path(path).read_bytes()))
        df = df.dropna(subset=["Date", "Amount"]).reset_index(drop=True)
        descriptions = df["Description"].fillna("").astype(str).tolist()
        amounts = [
            abs(float(a)) if str(t).lower() == "credit" else -abs(float(a))
            for a, t in zip(df["Amount"], df["Transaction Type"], strict=True)
        ]
        decisions = categorise_transactions(
            descriptions,
            amounts=amounts,
            bank_categories=df.get("Bank Category", pd.Series([""] * len(df)))
            .fillna("")
            .astype(str)
            .tolist(),
            mccs=df.get("MCC", pd.Series([""] * len(df))).fillna("").astype(str).tolist(),
            cache_lookup=lambda keys: {k: memory[k] for k in keys if k in memory},
            cache_store=memory.update,
        )
        layers: Counter[str] = Counter(d.source for d in decisions)
        other = sum(d.category == "Other" for d in decisions)
        totals.update(layers)
        other_total += other
        rows_total += len(decisions)
        size = len(decisions)
        print(
            f"{path.name:28} {len(decisions):5} {100 * other / len(decisions):6.1f}%  "
            + " ".join(f"{100 * layers[name] / size:9.0f}%" for name in LAYERS)
        )
        if args.show_other:
            left = sorted(
                {descriptions[i] for i, d in enumerate(decisions) if d.category == "Other"}
            )
            print("   Other:", " | ".join(left))

    print(
        f"{'ALL':28} {rows_total:5} {100 * other_total / rows_total:6.1f}%  "
        + " ".join(f"{100 * totals[name] / rows_total:9.0f}%" for name in LAYERS)
    )
    free = sum(totals[name] for name in ("correction", "bank", "keyword", "sign", "cache"))
    print(
        f"\nDecided without an LLM call: {100 * free / rows_total:.0f}% · "
        f"LLM: {100 * totals['llm'] / rows_total:.0f}% · "
        f"unique merchants sent to LLM: {len(memory)}"
    )


if __name__ == "__main__":
    main()
