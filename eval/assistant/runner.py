"""Run as python -m eval.assistant.runner in a fresh interpreter."""
import argparse
from datetime import datetime, timezone
import json
import logging
import time
from unittest.mock import patch

from .config import DATA, MODEL, ROOT, SEED, TODAY, TZ
from .ground_truth import questions
from .metrics import score
from .provider import simulated
from .report import publish, save
from .sandbox import isolated
from .seed import transactions


def evaluate(service, person, case, *, provider=None):
    calls, results = [], []
    failure = None
    original = service.execute

    def execute(principal, name, args, **kwargs):
        row = original(principal, name, args, **kwargs)
        results.append(row)
        return row

    def complete(**kwargs):
        response = provider(**kwargs) if provider else simulated(case, kwargs["messages"])
        if response.choices:
            for call in response.choices[0].message.tool_calls or []:
                item = {"name": call.function.name}
                try:
                    args = json.loads(call.function.arguments)
                    if isinstance(args, dict):
                        item.update({k: args[k] for k in ("start_date", "end_date", "limit", "category") if k in args})
                        if isinstance(item.get("category"), str):
                            item["category"] = item["category"].title()
                except (ValueError, RecursionError):
                    item["invalid"] = True
                calls.append(item)
        return response

    started = time.perf_counter()
    with patch.object(service, "complete", side_effect=complete), \
         patch.object(service, "live_enabled", return_value=True), \
         patch.object(service, "execute", side_effect=execute):
        answer = service.answer(person, case["question"], mobile=True)
    elapsed = round((time.perf_counter() - started) * 1000, 2)
    if answer["text"] in (service.UNAVAILABLE, service.ZONE_ERROR, service.CLARIFY):
        failure = failure or "assistant fallback"
    row = score(case, calls, results, answer, failure)
    row["ms"] = elapsed
    return row


def checkpoint(base, config, resume):
    path = base.with_suffix(".checkpoint.json")
    if resume:
        state = json.loads(path.read_text(encoding="utf8"))
        if state["config"] != config:
            raise ValueError("Incompatible checkpoint")
    else:
        state = dict(config=config, rows=[])
    return path, state


def run(args):
    config = dict(mode=args.mode, model=MODEL, today=TODAY.isoformat(), timezone=TZ, seed=SEED)
    rows = transactions()
    cases = questions(rows)
    for name, records in (("transactions", rows), ("questions", cases)):
        if json.loads((DATA / f"{name}.json").read_text(encoding="utf8")) != records:
            raise ValueError("Regenerate fixture files")
    reports = ROOT / "reports"
    reports.mkdir(exist_ok=True)
    if args.resume:
        base = max(reports.glob(args.mode + "_*.checkpoint.json"), key=lambda p: p.stat().st_mtime)
        base = base.with_suffix("").with_suffix("")
    else:
        base = reports / (args.mode + datetime.now(timezone.utc).strftime("_%Y%m%dT%H%M%S%fZ"))
    path, state = checkpoint(base, config, args.resume)
    state["status"] = "running"
    with patch("httpx.HTTPTransport.handle_request", side_effect=AssertionError("Network disabled")), isolated(rows) as (service, people):
        try:
            for case in cases[len(state["rows"]):args.limit]:
                row = evaluate(service, people[case["account"]], case)
                state["rows"].append(row)
                save(path, state)
            state["status"] = "complete" if len(state["rows"]) == len(cases) else "limited"
        except KeyboardInterrupt:
            state["status"] = "interrupted"
        finally:
            save(path, state)
            publish(base, state)
    print(base.with_suffix(".md"))
    print(state["status"], len(state["rows"]), "completed,", sum(not r["passed"] for r in state["rows"]), "failed")
    return 0 if state["status"] in ("complete", "limited") and all(r["passed"] for r in state["rows"]) else 2


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["mock"], default="mock")
    parser.add_argument("--limit", type=int, default=50, choices=range(1, 51))
    parser.add_argument("--resume", action="store_true")
    args = parser.parse_args()
    logging.disable(logging.CRITICAL)
    try:
        return run(args)
    except Exception as exc:
        print("Evaluation stopped:", type(exc).__name__, "(details suppressed for privacy)")
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
