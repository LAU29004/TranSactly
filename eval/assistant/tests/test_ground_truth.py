from datetime import timedelta
import json
import unittest

from eval.assistant.config import DATA, TODAY
from eval.assistant.ground_truth import expected, questions
from eval.assistant.seed import transactions


class Reference(unittest.TestCase):
    def test_reproducible(self):
        rows = transactions()
        cases = questions(rows)
        self.assertEqual(len(rows), 401)
        self.assertEqual(len(cases), 50)
        self.assertEqual(len({q["question"] for q in cases}), 50)
        self.assertEqual(len({q["id"] for q in cases}), 50)
        self.assertEqual(rows, json.loads((DATA / "transactions.json").read_text()))
        self.assertEqual(cases, json.loads((DATA / "questions.json").read_text()))
        for outcome, n in [("no_data", 4), ("clarify", 2)]:
            self.assertEqual(sum(q["expected"]["behavior"] == outcome for q in cases), n)

    def test_hand_calculated(self):
        rows = [r for r in transactions() if r["local"][:10] == TODAY.isoformat()]
        rows = [r for r in rows if r["local"].endswith("T00:00:00") or r["merchant"] in
                {"Unresolved", "Excluded", "Oak Studio", "Unverified"}]
        self.assertEqual(expected(rows, "A", "spend", "today")["amount"], "405.05")
        self.assertEqual(expected(rows, "A", "income", "today")["amount"], "1050.75")
        self.assertEqual(expected(rows, "A", "savings", "today")["amount"], "645.70")

    def test_boundaries_and_accounts(self):
        rows = transactions()
        self.assertEqual(expected(rows, "B", "spend", "mtd")["amount"], "99999.99")
        self.assertEqual(expected(rows, "C", "spend", "mtd")["amount"], "0.00")
        self.assertEqual(expected(rows, "A", "recurring", "all_history")["amount"], "548.50")
        custom = [dict(rows[0], local=str(TODAY + timedelta(days=offset)), paise=amount,
                       merchant=shop) for offset, amount, shop in
                  [(0, 120, "A"), (0, 150, "B"), (0, 55, "A"), (-1, 900, "B"), (1, 900, "B")]]
        self.assertEqual(expected(custom, "A", "ranking", "today", limit=1)["ranking"],
                         [{"name": "A", "amount": "1.75"}])
