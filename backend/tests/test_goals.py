from datetime import datetime, timezone, timedelta
from unittest.mock import patch
from uuid import uuid4
import test_security as fx
from test_assistant import ROUTES
from app.services.assistant import assistant_service as service

setUpModule = fx.setUpModule
tearDownModule = fx.tearDownModule


class Goals(fx.AssistantFixture):
    def setUp(self):
        super().setUp()
        self.thread = str(uuid4())
        self.enterContext(patch.object(service, "complete", side_effect=AssertionError("must be local")))
        last = datetime.now(timezone.utc).replace(day=1) - timedelta(days=8)
        with fx.SessionLocal() as db:
            for category, amount in [("Income", 50000), ("Rent", 30000), ("Shopping", 8000),
                                     ("Entertainment", 3000), ("Medical", 1000)]:
                credit = category == "Income"
                db.add(fx.Transaction(user_id=1, transaction_date=last, merchant="Fixture",
                    amount=amount, category=category, intent="salary" if credit else "generic",
                    source="confirmed", type="credit" if credit else "debit", confidence=1))
            db.commit()

    def ask(self, question, owner=1, route=0, thread=None):
        path, field = ROUTES[route]
        return self.request(path, owner, body={field:question, "thread_id":thread or self.thread}).json()["text"]

    def test_exact_target(self):
        for route in (0, 1):
            text = self.ask("How can I save \u20b910,000 next month?", route=route)
            for part in ["Surplus: \u20b98,000.00", "spending limit: \u20b940,000.00",
                         "needed: \u20b92,000.00", "Shopping: \u20b98,000.00 to \u20b96,400.00",
                         "Entertainment: \u20b93,000.00 to \u20b92,600.00", "close the gap"]:
                self.assertIn(part, text)
            self.assertNotIn("Rent:", text)
            self.assertNotIn("Medical:", text)

    def test_alternatives(self):
        for q, result in [
            ("Can I save 5k next month?", "3,000.00 to spare"),
            ("Save INR 15000 next month", "Still needed each month: \u20b94,800.00"),
            ("Save 1,00,000 next month", "exceeds income"),
            ("Save 20% of my income", "target: \u20b910,000.00"),
            ("Save Rs. 10,000 over 3 months", "3,333.34 per month"),
            ("How much can I save next month?", "set aside \u20b98,000.00"),
            ("How do I stop overspending?", "potential monthly savings"),
            ("Reduce spending by 10%", "37,800.00"),
            ("Save an extra 1000 next month", "target: \u20b99,000.00"),
            ("Save -1000 next month", "What amount"),
            ("Save 110% next month", "What amount"),
            ("Save 10,00 next month", "What amount"),
            ("Save 2000 or 3000 next month", "What amount"),
        ]:
            with self.subTest(q=q):
                self.assertIn(result, self.ask(q))

    def test_thread_and_fresh_evidence(self):
        self.ask("Save 10000 next month")
        self.assertIn("3,333.34 per month", self.ask("What about over 3 months?", route=1))
        self.assertIn("What amount", self.ask("Over 3 months?", owner=2))
        self.assertIn("What amount", self.ask("Over 3 months?", thread=str(uuid4())))
        with fx.SessionLocal() as db:
            db.query(fx.Transaction).filter_by(user_id=1, category="Income").delete()
            db.commit()
        self.assertIn("need recorded income", self.ask("What about 5000?"))

    def test_separate_ledgers(self):
        self.request("finance", 3)
        self.assertIn("Demo data", self.ask("Save 10000 next month", 3))
        self.request("finance/mode", 3, body={"mode":"manual"}, method="PUT")
        self.assertIn("What amount", self.ask("Over 3 months?", 3))
        self.assertIn("need recorded income and expenses", self.ask("Save 10000 next month", 3, 1))

    def test_historical_savings_still_reported(self):
        with patch.object(service, "live_enabled", return_value=False):
            result = self.ask("How much did I save last month?")
            self.assertIn("8000.00", result)
            self.assertNotIn("target", result)
