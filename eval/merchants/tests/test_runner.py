import csv
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock

from eval.merchants.runner import evaluate, sample_rows
from eval.merchants.report import publish, render


class Reports(unittest.TestCase):
    def test_partial_and_no_label_leak(self):
        rows = sample_rows()[:3]
        rows[0]["notes"] = "ReviewerOnly"
        rows[1]["verified"] = False
        rows[2].update(verified=False, expected_category="")
        methods = Mock(blocked=0)
        methods.predict.return_value = dict(prediction="Others", source="test", ms=2, calls=0)
        result = evaluate(rows, methods, "demo")
        self.assertEqual(result["verified"], 1)
        self.assertEqual(result["blank"], 1)
        self.assertEqual(methods.predict.call_count, 3)
        for call in methods.predict.call_args_list:
            self.assertEqual(call.args[1:], ("Demo Cafe", "debit", "generic"))
        self.assertNotIn("ReviewerOnly", str(result))
        with TemporaryDirectory() as folder:
            md = publish(result, Path(folder))
            self.assertEqual(len(list(Path(folder).iterdir())), 4)
            self.assertIn("Demo Cafe", md.read_text(encoding="utf8"))
            self.assertEqual(json.loads(md.with_suffix(".json").read_text())["verified"], 1)
            for prefix, size in [("predictions", 3), ("confusion_matrix", 36)]:
                with next(Path(folder).glob(prefix + "*.csv")).open(encoding="utf8") as f:
                    self.assertEqual(len(list(csv.DictReader(f))), size)

    def test_blank_sheet_no_scoring(self):
        methods = Mock(blocked=0)
        data = evaluate([dict(expected_category="", verified=False)], methods, "demo")
        methods.predict.assert_not_called()
        self.assertIn("No verified rows", render(data))
        self.assertIn("N/A", render(data))
