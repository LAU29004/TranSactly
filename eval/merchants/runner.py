"""Offline classification comparison. No provider credentials or live mode."""
import argparse
from collections import Counter
import logging

from .config import REPORTS, STRATEGIES
from .metrics import compare
from .report import publish
from .seed import load


def sample_rows():
    # Deliberately separate from the user's unlabelled spreadsheet.
    examples = [
        ("Demo Cafe", "Food"), ("Pilot Mart", "Shopping"), ("Nova-Cabs", "Travel"),
        ("Pilot Cinema", "Entertainment"), ("Demo Payroll", "Income"), ("Lumi Vale", "Transfer"),
        ("Pilot Electricity", "Bills"), ("Demo College", "Education"), ("Pilot Pharmacy", "Healthcare"),
        ("Demo Broadband", "Utilities"), ("Pilot Hardware", "Home Improvement"),
        ("Demo-Kiosk", "Others"), ("Nova-Ferry", "Travel"), ("Pilot-Films", "Entertainment"),
        ("Demo-Tiffin", "Food"), ("Pilot-Threads", "Shopping"),
    ]
    return [dict(merchant_id=f"S{i:02}", merchant_name=name, verified=True, intent="generic",
                 transaction_type="credit" if label == "Income" else "debit", expected_category=label)
            for i, (name, label) in enumerate(examples, 1)]


def evaluate(rows, strategies, dataset):
    verified = [r for r in rows if r["verified"]]
    predictions = []
    before = strategies.blocked
    for row in verified:
        for method in STRATEGIES:
            output = strategies.predict(method, row["merchant_name"], row["transaction_type"], row["intent"])
            predictions.append(dict(id=row["merchant_id"], name=row["merchant_name"], method=method,
                                    expected=row["expected_category"], **output))
    methods, reduction = compare(predictions)
    return dict(dataset=dataset, total=len(rows), verified=len(verified),
                blank=sum(not r["expected_category"] for r in rows), methods=methods,
                call_reduction=reduction, suppressed=strategies.blocked - before, predictions=predictions)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--validate-only", action="store_true")
    mode.add_argument("--sample", action="store_true")
    args = parser.parse_args()
    logging.disable(logging.CRITICAL)
    try:
        rows = sample_rows() if args.sample else load()
    except (UnicodeError, OSError):
        parser.error("Cannot read the UTF-8 template")
    except ValueError as exc:
        parser.error(str(exc))
    verified = Counter(r["expected_category"] for r in rows if r["verified"])
    print(f"{len(rows)} rows, {verified.total()} verified, "
          f"{sum(not r['expected_category'] for r in rows)} blank labels")
    if args.validate_only:
        return
    from .strategies import benchmark
    with benchmark() as strategies:
        result = evaluate(rows, strategies, "Separate synthetic sample" if args.sample else "Review sheet")
    print(publish(result, REPORTS))
    print("Merchant memory unchanged. External calls: 0. Actual API cost: $0.")


if __name__ == "__main__":
    main()
