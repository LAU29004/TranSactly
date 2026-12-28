"""Deterministic, conservative scoring; never use an LLM as the judge."""
from collections import Counter
from decimal import Decimal
from math import ceil
import re

NUMBER = r"-?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?"
CASH = re.compile(rf"(-?)(?:₹|\bINR\b|\bRs\.?)\s*({NUMBER})|({NUMBER})\s*(?:rupees|INR)\b", re.I)
EMPTY = re.compile(r"\b(no (?:matching |recorded |available |eligible )?(?:data|transactions|expenses|income|spending|records|rent|payments)|nothing spent|didn.t (?:spend|earn|receive)|zero)\b", re.I)
ASK = re.compile(r"\?|clarif|please specify|more (?:detail|information|context)", re.I)


def amounts(text):
    values = []
    for m in CASH.finditer(text.replace("−", "-")):
        value = Decimal((m[2] or m[3]).replace(",", ""))
        values.append(-abs(value) if m[1] else value)
    if not values and re.fullmatch(NUMBER, text.strip()):
        values.append(Decimal(text.strip().replace(",", "")))
    return values


def close(actual, expected):
    return actual is not None and abs(Decimal(str(actual)) - Decimal(expected)) <= Decimal("0.01")


def final_ok(text, expected):
    values = amounts(text)
    if expected["behavior"] == "no_data":
        return all(v == 0 for v in values) and bool(values or EMPTY.search(text))
    if expected["ranking"]:
        pos = 0
        for item in expected["ranking"]:
            idx = text.lower().find(item["name"].lower(), pos)
            if idx < 0:
                return False
            pos = idx + len(item["name"])
            matches = amounts(text[pos:].splitlines()[0]) if text[pos:] else []
            if not matches or not close(matches[0], item["amount"]):
                return False
        return len(values) == len(expected["ranking"])
    if len(values) > 1:
        # A breakdown must identify the requested total, not merely mention it.
        focus = r"sav(?:ed|ings)|net" if len(expected["tools"]) == 2 else r"total|monthly cost"
        values = [v for line in text.splitlines() if re.search(focus, line, re.I) for v in amounts(line)]
    return len(values) == 1 and close(values[0], expected["amount"])


def score(case, calls, results, answer, error=None):
    e = case["expected"]
    text = answer.get("text", "")
    names = [c["name"] for c in calls]
    checks = {"tool": Counter(names) == Counter(e["tools"])}
    if e["tools"]:
        checks["arguments"] = checks["tool"] and len(results) == len(calls) and all(
            c.get("category") == e["category"] and c.get("limit") == e["limit"] for c in calls)
        period = ({"start_date": e["start_date"], "end_date": e["end_date"]}
                  if e["start_date"] else {"scope": "all_history"}) | {"timezone": "Asia/Kolkata"}
        checks["date" if e["start_date"] else "all_history"] = bool(results) and answer.get("period") == period and all(
            r["period"] == period for r in results)
        last = results[-1] if results else {}
        key = {"get_income": "income", "get_spend": "spend", "get_subscriptions": "monthlyTotal",
               "get_top_merchants": "merchants"}[e["tools"][0]] if len(e["tools"]) == 1 else "savings"
        actual = last.get(key)
        if key == "merchants":
            checks["tool_amount"] = bool(actual) and len(actual) == len(e["ranking"]) and all(
                m["name"] == ref["name"] and close(m["amount"], ref["amount"])
                for m, ref in zip(actual, e["ranking"]))
        else:
            checks["tool_amount"] = close(actual, e["amount"])
        checks["answer_amount"] = final_ok(text, e)
        if e["behavior"] == "no_data":
            checks["no_data"] = checks["answer_amount"] and last.get("count", last.get("credits")) == 0
    else:
        actual = None
        checks["clarification"] = bool(ASK.search(text)) and not amounts(text) and not calls
    if error:
        checks = dict.fromkeys(checks, False)
    return dict(id=case["id"], group=case["group"], question=case["question"], expected=e,
                calls=calls, period=answer.get("period"), actual=actual, answer=text,
                checks=checks, error=error, passed=all(checks.values()))


def percentile(values, p):
    return sorted(values)[max(0, ceil(len(values) * p) - 1)] if values else None


def summary(rows):
    keys = sorted({key for row in rows for key in row["checks"]})
    scores = {}
    for key in keys + ["end_to_end"]:
        flags = [r["passed"] for r in rows] if key == "end_to_end" else [
            row["checks"][key] for row in rows if key in row["checks"]]
        scores[key] = [sum(flags), len(flags)]
    return scores
