from datetime import datetime, timezone, timedelta
from unittest.mock import patch
from uuid import uuid4
import test_security as fx
from test_assistant import ROUTES, reply
import json
import httpx
from groq import RateLimitError
from app.services.assistant import assistant_service as service

setUpModule = fx.setUpModule
tearDownModule = fx.tearDownModule


class Goals(fx.AssistantFixture):
    def setUp(self):
        super().setUp()
        self.thread = str(uuid4())
        self.enterContext(patch.object(service, "live_enabled", return_value=False))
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

    def test_groq_selects_personalized_action_with_real_comparison(self):
        with fx.SessionLocal() as db:
            prior = datetime.now(timezone.utc).replace(day=1) - timedelta(days=40)
            db.add(fx.Transaction(user_id=1, transaction_date=prior, merchant="PrivateCinema",
                amount=1000, category="Entertainment", intent="generic",
                source="confirmed", type="debit", confidence=1))
            db.commit()
        action = "Try rotating streaming services instead of keeping overlapping memberships."
        output = reply(text=json.dumps({"actions":[dict(category="entertainment", percent=15, action=action)]}))
        with patch.object(service, "live_enabled", return_value=True), \
             patch.object(service, "complete", return_value=output) as provider:
            for route, question in enumerate(("Save 10000 next month", "How can I increase savings?")):
                text = self.ask(question, route=route)
                self.assertIn(action, text)
                self.assertIn("Previously \u20b91,000.00", text)
                self.assertIn("free up \u20b9450.00", text)
                self.assertIn("Illustrative savings: \u20b98,450.00", text)
                if route == 0:
                    self.assertIn("Remaining monthly gap: \u20b91,550.00", text)
                payload = provider.call_args.kwargs["messages"][1]["content"]
                self.assertIn("entertainment", json.loads(payload)["eligible"])
                for private in ("Fixture", "PrivateCinema", "PRIVATE_SMS", "AmberShop", "BlueShop", self.thread):
                    self.assertNotIn(private, payload)
            self.assertEqual(provider.call_count, 2)

    def test_coaching_rejects_bad_plans(self):
        with patch.object(service, "live_enabled", return_value=True):
            for category, pct, action in [
                ("rent", 20, "Try a cheaper rental."),
                ("subscriptions", 10, "Check for old memberships."),
                ("shopping", 95, "Try a shopping list."),
                ("shopping", 10, "Try saving 9999 rupees."),
                ("shopping", 10, "Try cutting groceries."),
            ]:
                content = json.dumps({"actions":[dict(category=category, percent=pct, action=action)]})
                with patch.object(service, "complete", return_value=reply(text=content)) as provider:
                    text = self.ask("Save 10000 next month")
                    provider.assert_called_once()
                    self.assertNotIn(action, text)
                    self.assertIn("Shopping: \u20b98,000.00 to \u20b96,400.00", text)

    def test_coach_quota_shared_with_chat(self):
        response = httpx.Response(429, headers={"retry-after":"30"},
                                  request=httpx.Request("POST","https://example.invalid"))
        quota = RateLimitError("quota", response=response, body=None)
        content = '{"actions":[{"category":"cashflow","percent":0,"action":"Check upcoming commitments before setting money aside."}]}'
        with patch.object(service, "live_enabled", return_value=True), \
             patch.object(service, "_retry_at", 0), patch.object(service, "monotonic", return_value=10) as clock, \
             patch.object(service, "complete", side_effect=[quota, reply(text=content)]) as provider:
            self.assertIn("close the gap", self.ask("Save 10000 next month"))
            self.assertIn("BlueShop", self.ask("Top merchants all time", owner=2, route=1))
            self.assertIn("10% less", self.ask("How can I increase savings?"))
            self.assertEqual(provider.call_count, 1)
            clock.return_value = 45
            self.assertIn("Check upcoming commitments", self.ask("Review my spending habits", owner=2))
            payload = json.loads(provider.call_args.kwargs["messages"][1]["content"])
            self.assertIsNone(payload["income"])
            self.assertNotIn("shopping", payload["categories"])
            self.assertEqual(provider.call_count, 2)

    def test_live_response_with_nonbreaking_hyphen_and_aligned_dates(self):
        from datetime import date
        from app.services.assistant.coaching import recommend
        mock = reply(text='{"actions":[{"category":"shopping","percent":5,"action":"Try delay non\\u2011urgent shopping orders until a weekly review"}]}')
        spend = {"spend":"23000", "categories":{"Shopping":"7000","Groceries":"2000"},
                 "period":{"start_date":"2026-03-01","end_date":"2026-03-15"}}
        previous = {"spend":"3500", "count":1, "categories":{"Shopping":"3500"}}
        with patch("app.services.assistant.coaching.execute", return_value=previous) as read:
            result = recommend(lambda **kw: mock, None, spend, {"credits":1,"income":"30000"})
            self.assertEqual(read.call_args.args[2].start_date, date(2026,2,1))
            self.assertEqual(read.call_args.args[2].end_date, date(2026,2,15))
            self.assertIn("3,500.00 higher", result)
            self.assertIn("non-urgent", result)
            self.assertIn("7,350.00", result)
