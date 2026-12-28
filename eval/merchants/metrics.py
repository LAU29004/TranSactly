"""Rows are expected labels and columns are predictions."""
from collections import Counter
from statistics import mean
from eval.assistant.metrics import percentile
from .config import CATEGORIES, STRATEGIES


def ratio(n, d):
    return n / d if d else None


def metrics(rows):
    matrix = {c: dict.fromkeys(CATEGORIES, 0) for c in CATEGORIES}
    for row in rows:
        matrix[row["expected"]][row["prediction"]] += 1
    scores = {}
    for c, counts in matrix.items():
        tp = counts[c]
        actual = sum(counts.values())
        predicted = sum(group[c] for group in matrix.values())
        scores[c] = dict(support=actual, precision=ratio(tp, predicted),
                         recall=ratio(tp, actual), f1=ratio(2 * tp, actual + predicted))
    supported = [v for v in scores.values() if v["support"]]
    times = [r["ms"] for r in rows]
    n = len(rows)
    return dict(n=n, accuracy=ratio(sum(matrix[c][c] for c in CATEGORIES), n),
                macro_f1=mean(v["f1"] for v in supported) if supported else None,
                weighted_f1=ratio(sum(v["f1"] * v["support"] for v in supported), n),
                others_rate=ratio(sum(r["prediction"] == "Others" for r in rows), n),
                categories=scores, confusion=matrix,
                mean_ms=mean(times) if times else None,
                p50_ms=percentile(times, .50), p95_ms=percentile(times, .95),
                mock_calls=sum(row["calls"] for row in rows),
                sources=dict(Counter(row["source"] for row in rows)),
                actual_api_usd=0, live_cost_usd=None)


def compare(predictions):
    methods = {key: metrics([r for r in predictions if r["method"] == key]) for key in STRATEGIES}
    baseline = methods["llm_mock"]["mock_calls"]
    reduction = ratio(baseline - methods["hybrid_mock"]["mock_calls"], baseline)
    return methods, reduction
