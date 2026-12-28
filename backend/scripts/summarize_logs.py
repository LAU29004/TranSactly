"""Offline aggregation of CentFluence request events. Never reproduce input lines."""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
import json
from math import ceil, isfinite
from pathlib import Path
import sys
from uuid import UUID

if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.utils import telemetry as schema


def require(condition):
    if not condition:
        raise ValueError("Invalid event")


def duration(n):
    return type(n) in (int, float) and isfinite(n) and 0 <= n <= 10**12


def parse(line):
    r = json.loads(line)
    require(r["event"] == "request_completed" and UUID(r["request_id"]).version == 4)
    stamp = datetime.fromisoformat(r["timestamp"])
    require(stamp.tzinfo is not None)
    require(r["route"] in schema.ROUTES and r["method"] in schema.METHODS)
    require(r["mode"] in ("none", "offline", "model") and r["outcome"] in schema.OUTCOMES)
    require(type(r["status_code"]) is int and 100 <= r["status_code"] < 600)
    times = r["latency_ms"]
    require("total" in times and all(k in schema.STEPS and duration(v) for k, v in times.items()))
    for key in ("tools", "errors", "validation_failures"):
        require(isinstance(r[key], list))
    for step in r["tools"]:
        require(step["name"] in schema.TOOLS and step["status"] in ("success", "error")
                and duration(step["latency_ms"]))
    require(all(code in schema.ERRORS for code in r["errors"]))
    require(all(f["stage"] in ("request", "tool") and f["code"] in schema.VALIDATION
                for f in r["validation_failures"]))
    require(r["fallback_reason"] in schema.REASONS | {None})
    require(r["fallback_used"] is (r["fallback_reason"] is not None))
    model = r["llm"]
    for key in ("calls", "missing_usage", "input_tokens", "output_tokens", "total_tokens"):
        require(type(model[key]) is int and 0 <= model[key] <= 10**12)
    require(model["input_tokens"] + model["output_tokens"] == model["total_tokens"])
    require(model["missing_usage"] <= model["calls"])
    require(model["usage_available"] is (model["missing_usage"] == 0))
    require(isinstance(model["steps"], list) and len(model["steps"]) == model["calls"])
    for step in model["steps"]:
        require(duration(step["latency_ms"]) and step["status"] in ("success", "error"))
    return r, stamp


def percentile(samples, p):
    return sorted(samples)[ceil(len(samples) * p / 100) - 1]


def summarize(lines, route=None, since=None):
    counts, usage, reasons, errors, failures, routes = (Counter() for _ in range(6))
    timings, tools = defaultdict(list), defaultdict(list)
    tool_errors = Counter()
    for line in lines:
        try:
            r, stamp = parse(line)
        except (ValueError, TypeError, AttributeError, KeyError, OverflowError, RecursionError):
            counts["skipped"] += 1
            continue
        if (route and route != r["route"]) or (since and stamp < since):
            continue
        counts["total"] += 1
        counts[r["outcome"]] += 1
        counts[r["mode"]] += 1
        counts["http_errors"] += int(r["status_code"] >= 400)
        routes[r["route"]] += 1
        if r["fallback_used"]:
            reasons[r["fallback_reason"]] += 1
        errors.update(r["errors"])
        failures.update((f["stage"], f["code"]) for f in r["validation_failures"])
        for key, value in r["latency_ms"].items():
            timings[key].append(value)
        for t in r["tools"]:
            tools[t["name"]].append(t["latency_ms"])
            tool_errors[t["name"]] += int(t["status"] == "error")
        for key in ("calls", "input_tokens", "output_tokens", "total_tokens", "missing_usage"):
            usage[key] += r["llm"][key]
        for step in r["llm"]["steps"]:
            timings["model_per_call"].append(step["latency_ms"])

    total = counts["total"]
    rate = f"{counts['success']/total:.1%}" if total else "n/a"
    out = ["# CentFluence request summary", "", "## Overview", "",
           "| Metric | Value |", "|---|---:|",
           f"| Requests | {total} |", f"| Successful | {counts['success']} |",
           f"| Success rate | {rate} |", f"| Error outcomes | {counts['error']} |",
           f"| Validation outcomes | {counts['validation_failed']} |",
           f"| Fallback outcomes | {counts['fallback']} |", f"| HTTP errors | {counts['http_errors']} |",
           f"| Validation events | {failures.total()} |", f"| All fallbacks | {reasons.total()} |",
           f"| Offline requests | {counts['offline']} |", f"| Model requests | {counts['model']} |",
           f"| Malformed or unrelated lines skipped | {counts['skipped']} |",
           "", "## Latency (ms)", "", "Nested steps overlap. Percentiles use nearest rank.", "",
           "| Step | Samples | Average | p50 | p95 | Maximum |", "|---|---:|---:|---:|---:|---:|"]
    for step, values in sorted(timings.items()):
        out.append(f"| {step} | {len(values)} | {sum(values)/len(values):.3f} | "
                   f"{percentile(values, 50):.3f} | {percentile(values, 95):.3f} | {max(values):.3f} |")
    out.extend(["", "## Tool usage", "", "| Tool | Calls | Failures | p95 (ms) |", "|---|---:|---:|---:|"])
    for name in sorted(schema.TOOLS):
        samples = tools[name]
        p95 = f"{percentile(samples, 95):.3f}" if samples else "n/a"
        out.append(f"| {name} | {len(samples)} | {tool_errors[name]} | {p95} |")
    out.extend(["", "## Model usage", "", f"- Calls: {usage['calls']}",
                f"- Known input tokens: {usage['input_tokens']}",
                f"- Known output tokens: {usage['output_tokens']}",
                f"- Known total tokens: {usage['total_tokens']}",
                f"- Calls missing usage: {usage['missing_usage']}"])
    for title, counter in [("Routes", routes), ("Validation failures", failures),
                           ("Errors", errors), ("Fallback reasons", reasons)]:
        out.extend(["", "## " + title, ""])
        for key, n in sorted(counter.items()):
            label = " / ".join(key) if isinstance(key, tuple) else key
            out.append(f"- {label}: {n}")
        if not counter:
            out.append("None.")
    return "\n".join(out) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path)
    parser.add_argument("--route", choices=sorted(schema.ROUTES))
    parser.add_argument("--last-hours", type=int, metavar="N")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    hours = args.last_hours
    if hours is not None and not 1 <= hours <= 87600:
        parser.error("--last-hours must be 1 to 87600")
    since = datetime.now(timezone.utc) - timedelta(hours=hours) if hours else None
    try:
        with args.file.open(encoding="utf-8-sig", errors="replace") as stream:
            report = summarize(stream, args.route, since)
        if args.output:
            if args.output.resolve() == args.file.resolve():
                parser.error("Output must differ from input")
            args.output.write_text(report, encoding="utf8")
        else:
            print(report, end="")
    except OSError:
        parser.error("Cannot read input or write report")


if __name__ == "__main__":
    main()
