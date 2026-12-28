import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from app.utils.telemetry import Metrics
from scripts.summarize_logs import main, summarize, percentile


def fixture(status=200, path="/api/v1/ai/chat", ms=5):
    m = Metrics()
    m.mode = "offline"
    row = m.finish("POST", path, status)
    row["latency_ms"]["total"] = ms
    return row


class LogSummary(unittest.TestCase):
    def test_totals(self):
        a = fixture()
        a["mode"] = "model"
        a["llm"].update(calls=2, input_tokens=10, output_tokens=4, total_tokens=14, steps=[
            {"latency_ms": 1, "status": "success", "input_tokens": 5, "output_tokens": 2},
            {"latency_ms": 2, "status": "success", "input_tokens": 5, "output_tokens": 2}])
        b = fixture(500, ms=40)
        b["tools"].append(dict(name="get_spend", latency_ms=4, status="error"))
        c = fixture(422)
        d = fixture()
        d.update(fallback_used=True, fallback_reason="CATEGORY_MISMATCH", outcome="fallback")
        report = summarize(map(json.dumps, [a, b, c, d]))
        for phrase in ["| Requests | 4 |", "| Success rate | 25.0% |", "| Validation events | 1 |",
                       "| All fallbacks | 1 |", "get_spend | 1 | 1 | 4.000", "CATEGORY_MISMATCH: 1",
                       "request / INVALID_REQUEST: 1", "INTERNAL_ERROR: 1", "Known total tokens: 14",
                       "| total | 4 | 13.750 | 5.000 | 40.000 | 40.000 |"]:
            self.assertIn(phrase, report)

    def test_percentiles_and_filters(self):
        self.assertEqual(percentile(range(1, 101), 95), 95)
        self.assertEqual(percentile([1, 2, 3, 4], 50), 2)
        now = datetime.now(timezone.utc)
        old = fixture()
        old["timestamp"] = (now - timedelta(days=2)).isoformat()
        lines = map(json.dumps, [fixture(), old, fixture(path="/api/v1/chat-insights")])
        report = summarize(lines, route="/api/v1/ai/chat", since=now - timedelta(hours=1))
        self.assertIn("| Requests | 1 |", report)
        self.assertNotIn("/api/v1/chat-insights", report)

    def test_malformed_and_untrusted_log_fields(self):
        private = "FixturePrivateValue"
        bad = [private, "{", "null", "[]", "42"]
        for key, value in [("errors", [private]), ("route", private), ("fallback_reason", private),
                           ("tools", [{"name": private}]), ("latency_ms", {"total": float("inf")}),
                           ("validation_failures", [{"code": private, "stage": "request"}])]:
            bad.append(json.dumps(fixture() | {key: value}))
        report = summarize(bad + [json.dumps(fixture() | {"untrusted": private})])
        self.assertIn(f"skipped | {len(bad)} |", report)
        self.assertNotIn(private, report)
        self.assertIn("| Requests | 1 |", report)
        self.assertIn("Success rate | n/a", summarize([]))

    def test_cli(self):
        with TemporaryDirectory() as folder:
            source = Path(folder) / "fixture.jsonl"
            report = Path(folder) / "summary.md"
            source.write_text(json.dumps(fixture()) + "\n", encoding="utf8")
            with patch("sys.argv", ["summary", str(source), "--output", str(report),
                                    "--last-hours", "1", "--route", "/api/v1/ai/chat"]):
                main()
            self.assertIn("Requests | 1", report.read_text(encoding="utf8"))
