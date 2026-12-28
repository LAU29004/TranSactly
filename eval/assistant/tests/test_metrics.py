import unittest

from eval.assistant.ground_truth import questions
from eval.assistant.metrics import amounts, final_ok, percentile, score, summary
from eval.assistant.report import render
from eval.assistant.seed import transactions


class Metrics(unittest.TestCase):
    def setUp(self):
        self.cases = questions(transactions())

    def test_currency(self):
        for value in ("₹1,250.50", "INR 1250.50", "1,250.50 rupees", "Rs. 1250.50"):
            self.assertEqual(str(amounts(value)[0]), "1250.50")
        self.assertEqual(amounts("2026-02-28, top 3"), [])
        self.assertEqual(str(amounts("-₹5.50")[0]), "-5.50")

    def test_detects_wrong_text_despite_correct_tool(self):
        case = self.cases[0]
        e = case["expected"]
        period = dict(start_date=e["start_date"], end_date=e["end_date"], timezone="Asia/Kolkata")
        results = [dict(period=period, spend=e["amount"])]
        row = score(case, [{"name": "get_spend"}], results, dict(period=period, text="₹0"))
        self.assertTrue(row["checks"]["tool_amount"])
        self.assertFalse(row["checks"]["answer_amount"])
        self.assertFalse(row["passed"])
        row["ms"] = 1
        report = render(dict(rows=[row], status="limited", config=dict(mode="mock", model="fixture",
                             today="2026-03-15", timezone="Asia/Kolkata", seed=42)))
        self.assertIn("Q01", report)
        self.assertIn("answer_amount", report)
        self.assertIn("0/1", report)

    def test_invalid_tool_date_filter(self):
        bad = score(self.cases[8], [{"name": "get_spend", "category": "Travel"}],
                    [{"period": {}, "spend": "0.00"}], {"text": "₹0"})
        self.assertTrue(bad["checks"]["tool"])
        self.assertFalse(bad["checks"]["date"])
        self.assertFalse(bad["checks"]["arguments"])
        for call in ([], [{"name": "get_income"}]):
            self.assertFalse(score(self.cases[31], call, [], {})["checks"]["tool"])

    def test_clarification_and_empty(self):
        clarify = score(self.cases[44], [], [], {"text": "Which dates?"})
        self.assertTrue(clarify["passed"])
        self.assertFalse(score(self.cases[44], [], [], {"text": "₹50"})["passed"])
        e = self.cases[-1]["expected"]
        self.assertTrue(final_ok("No matching transactions.", e))
        self.assertFalse(final_ok("No transactions. Total ₹57.", e))
        self.assertFalse(final_ok("Service unavailable", e))
        self.assertNotIn("date", summary([clarify]))

    def test_ranking_and_tolerance(self):
        e = self.cases[21]["expected"]
        lines = [r["name"] + " ₹" + r["amount"] for r in e["ranking"]]
        self.assertTrue(final_ok("\n".join(lines), e))
        self.assertFalse(final_ok("\n".join(reversed(lines)), e))
        e = dict(self.cases[0]["expected"], amount="10.00")
        self.assertTrue(final_ok("₹10.01", e))
        self.assertFalse(final_ok("₹10.02", e))
        self.assertFalse(final_ok("₹10 or ₹8", e))

    def test_nearest_rank(self):
        self.assertEqual(percentile(range(1, 51), .95), 48)
        self.assertEqual(percentile(range(1, 51), .5), 25)
