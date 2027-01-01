"""Manual, bounded Groq benchmark. Only built-in synthetic fixtures are accepted."""
import argparse
import json
import logging
import os
import time

from .ground_truth import questions
from .metrics import summary
from .runner import evaluate
from .sandbox import isolated
from .seed import transactions


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm-synthetic", action="store_true", required=True)
    parser.add_argument("--limit", type=int, choices=range(1, 51), default=5)
    args = parser.parse_args()
    key = os.environ.get("GROQ_EVAL_API_KEY", "").strip()
    if not key:
        parser.error("Set a dedicated GROQ_EVAL_API_KEY. No application credentials are loaded.")
    logging.disable(logging.CRITICAL)
    rows = transactions()
    results = []
    with isolated(rows) as (service, people):
        import httpx
        from groq import Groq, RateLimitError
        with Groq(api_key=key, base_url="https://api.groq.com", timeout=20, max_retries=0,
                  http_client=httpx.Client(trust_env=False, follow_redirects=False, timeout=20)) as client:
            def live_only(**kwargs):
                try:
                    return client.chat.completions.create(**kwargs)
                except RateLimitError:
                    # Do not score the production fallback as a live model answer.
                    raise SystemExit(f"Groq rate limit after {len(results)} completed cases. "
                                     f"Partial scores: {summary(results)}") from None

            for case in questions(rows)[:args.limit]:
                result = evaluate(service, people[case["account"]], case,
                                  provider=live_only)
                results.append(result)
                if len(results) < args.limit:
                    time.sleep(3)
    print(json.dumps({"mode":"live-synthetic","metrics":summary(results)}, indent=2))
    return 0 if all(r["passed"] for r in results) else 1


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        raise SystemExit("Live evaluation stopped: " + type(error).__name__) from None

