import csv
from datetime import datetime, timezone
import json

from .config import CATEGORIES, STRATEGIES


def fmt(value, unit="%"):
    if value is None:
        return "N/A"
    return f"{value:.2%}" if unit == "%" else f"{value:.4f}"


def render(result):
    methods = result["methods"]
    out = ["# Merchant classification · " + result["dataset"], "",
           "**Offline simulation.** Both model paths use scripted completions. "
           "No live model accuracy, token usage, latency or pricing was measured.", "",
           f"Verified: {result['verified']}/{result['total']} · Blank labels: {result['blank']} · "
           f"Unverified: {result['total'] - result['verified']}", "",
           "| Strategy | Accuracy | Macro F1 | Weighted F1 | Others | Mean ms | p50 ms | p95 ms | Mock calls | API cost |",
           "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for name, data in methods.items():
        cells = [fmt(data[k]) for k in ("accuracy", "macro_f1", "weighted_f1", "others_rate")]
        cells.extend(fmt(data[k], "ms") for k in ("mean_ms", "p50_ms", "p95_ms"))
        out.append(f"| {name} | " + " | ".join(cells) + f" | {data['mock_calls']} | $0.00 |")
    out.extend(["", f"Hybrid mock call reduction vs LLM only: {fmt(result['call_reduction'])}. "
                "Secondary calls count. Negative values mean more calls.", "",
                "## Per-category scores", "", "Cells show precision / recall / F1. Support is the verified row count.", "",
                "| Category | Support | Rules | LLM mock | Hybrid mock |", "|---|---:|---|---|---|"])
    for category in CATEGORIES:
        scores = [data["categories"][category] for data in methods.values()]
        cells = [" / ".join(fmt(s[k]) for k in ("precision", "recall", "f1")) for s in scores]
        out.append(f"| {category} | {scores[0]['support']} | " + " | ".join(cells) + " |")
    out.extend(["", "## Hybrid sources", ""])
    for source, n in sorted(methods["hybrid_mock"]["sources"].items()):
        out.append(f"- {source}: {n}")
    if not result["verified"]:
        out.append("No verified rows. Complete the review sheet to calculate scores.")
    out.extend(["", "## Merchant memory", "",
                f"Rows before and after: 0 / 0. Suppressed save calls: {result['suppressed']}. "
                "The isolated SQLite database was read-only during classification.",
                "", "## Misclassifications", ""])
    errors = [p for p in result["predictions"] if p["prediction"] != p["expected"]]
    if errors:
        out.extend(["| ID | Merchant | Strategy | Expected | Predicted |", "|---|---|---|---|---|"])
        for p in errors:
            out.append("| " + " | ".join(p[k] for k in ("id", "name", "method", "expected", "prediction")) + " |")
    else:
        out.append("None among scored rows." if result["verified"] else "No scored rows.")
    out.extend(["", "Confusion matrices are included in the companion CSV and JSON."])
    return "\n".join(out) + "\n"


def publish(result, folder):
    folder.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    base = folder / ("merchant_benchmark_" + stamp)
    base.with_suffix(".md").write_text(render(result), encoding="utf8")
    base.with_suffix(".json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf8")
    with (folder / f"predictions_{stamp}.csv").open("w", encoding="utf8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames="id name method expected prediction source calls ms".split())
        writer.writeheader()
        writer.writerows(result["predictions"])
    with (folder / f"confusion_matrix_{stamp}.csv").open("w", encoding="utf8", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["method", "expected", *CATEGORIES])
        for name in STRATEGIES:
            for category, counts in result["methods"][name]["confusion"].items():
                writer.writerow([name, category, *(counts[c] for c in CATEGORIES)])
    return base.with_suffix(".md")
