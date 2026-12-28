from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from eval.assistant.config import TODAY
from eval.assistant.ground_truth import questions
from eval.assistant.metrics import final_ok
from eval.assistant.report import save
from eval.assistant.runner import checkpoint, evaluate, main
from eval.assistant.sandbox import Frozen, isolated
from eval.assistant.seed import transactions


class OfflineRunner(unittest.TestCase):
    def test_network_mode_rejected(self):
        with patch("sys.argv", ["runner", "--mode", "live"]), patch("sys.stderr"), self.assertRaises(SystemExit) as exc:
            main()
        self.assertEqual(exc.exception.code, 2)

    def test_checkpoint(self):
        with TemporaryDirectory() as folder:
            base = Path(folder) / "mock_run"
            config = dict(mode="mock")
            path, data = checkpoint(base, config, False)
            data["rows"].append({"id": "Q01"})
            save(path, data)
            self.assertEqual(checkpoint(base, config, True)[1], data)
            with self.assertRaises(ValueError):
                checkpoint(base, dict(mode="incompatible"), True)

    def test_full_fixture_offline(self):
        rows = transactions()
        cases = questions(rows)
        with isolated(rows) as (service, people):
            from app.services.llm import groq_service
            self.assertFalse(groq_service.live_enabled())
            with self.assertNoLogs("centfluence AI", level="WARNING"), \
                 patch.object(groq_service, "_client", side_effect=AssertionError("SDK disabled")) as sdk, \
                 patch("httpx.HTTPTransport.handle_request", side_effect=AssertionError("external call")) as http:
                for case in cases:
                    with self.subTest(offline=case["id"]):
                        response = service.answer(people[case["account"]], case["question"], mobile=True)
                        expected = case["expected"]
                        period = response["period"] or {}
                        for field in ("start_date", "end_date"):
                            self.assertEqual(period.get(field), expected[field])
                        if expected["tools"]:
                            self.assertTrue(final_ok(response["text"], expected))
                        else:
                            self.assertIn("?", response["text"])
                sdk.assert_not_called()
                http.assert_not_called()
            self.assertEqual(Frozen.now(service.zone("Asia/Kolkata")).date(), TODAY)
            with self.assertNoLogs("centfluence AI", level="WARNING"), \
                 patch("httpx.HTTPTransport.handle_request", side_effect=AssertionError("external call")):
                results = [evaluate(service, people[q["account"]], q) for q in cases]
                self.assertEqual([r["id"] for r in results if not r["passed"]], [])
