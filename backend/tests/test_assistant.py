"""Synthetic fixtures only. Run via unittest discovery from backend/."""
import json
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import patch

import test_security as fixtures  # configure isolated settings before importing the app
from groq import APIConnectionError
from groq.types.chat.chat_completion_message_tool_call import ChatCompletionMessageToolCall
import httpx

from app.services.assistant import assistant_service as service
from app.services.assistant.tool_schemas import validate
from app.services.financial.periods import zone

DAY = {"start_date": "2024-02-29", "end_date": "2024-02-29"}
ROUTES = (("chat-insights", "query"), ("ai/chat", "message"))
setUpModule = fixtures.setUpModule
tearDownModule = fixtures.tearDownModule


def reply(*actions, text=None):
    calls = [ChatCompletionMessageToolCall(
        id=f"call_{i}", type="function", function={
            "name": name, "arguments": args if isinstance(args, str) else json.dumps(args)})
        for i, (name, args) in enumerate(actions)]
    msg = SimpleNamespace(content=text, tool_calls=calls)
    return SimpleNamespace(choices=[SimpleNamespace(message=msg)])


class Assistant(fixtures.AssistantFixture):
    def setUp(self):
        super().setUp()
        self.requests = []
        self.rounds = []
        with fixtures.SessionLocal() as db:
            for owner, day, hour, minute, amount, label, category, intent in [
                (1, 28, 18, 29, 500, "Before", "Food", "generic"),
                (1, 28, 18, 30, 20, "Bistro", "Food", "generic"),
                (1, 29, 18, 29, 50, "Market", "Groceries", "generic"),
                (1, 29, 18, 30, 600, "After", "Food", "generic"),
                (1, 29, 12, 0, 100, "Payroll", "Income", "salary"),
                (1, 29, 11, 0, 800, "Ignored", "Transfer", "transfer"),
                (2, 29, 12, 0, 900, "OtherShop", "Food", "generic"),
            ]:
                db.add(fixtures.Transaction(user_id=owner, transaction_date=datetime(2024, 2, day, hour, minute),
                       amount=amount, merchant=label, category=category, intent=intent, confidence=1,
                       source="confirmed", type="credit" if intent == "salary" else "debit"))
            db.commit()

    def complete(self, **kwargs):
        self.requests.append(kwargs)
        return self.rounds.pop(0) if self.rounds else reply(text="Fixture answer")

    def ask(self, *actions, uid=1, route=ROUTES[0]):
        self.rounds = [reply(*actions)]
        path, key = route
        return self.request(path, uid, body={key: "Report", "user_id": 2}).json()

    def outputs(self):
        return [json.loads(m["content"]) for m in self.requests[-1]["messages"] if m["role"] == "tool"]

    def test_kolkata_boundaries_and_contracts(self):
        for route in ROUTES:
            data = self.ask(("get_spend", DAY), route=route)
            self.assertEqual(data["period"], DAY | {"timezone": "Asia/Kolkata"})
            self.assertEqual(data["insightType"], "spending")
            self.assertEqual(data["text"], "Fixture answer")
            self.assertIsInstance(data["suggestions"], list)
            self.assertEqual([b["amount"] for b in data["bars"]], [50, 20])
            self.assertEqual(self.outputs()[0]["spend"], "70.00")
            self.assertNotIn("OtherShop", str(self.requests))
        history = self.request("chat-history").json()["messages"]
        self.assertEqual([m["role"] for m in history], ["user", "assistant"] * 2)

    def test_category_income_savings_and_empty(self):
        self.ask(("get_spend", DAY | {"category": "food"}))
        self.assertEqual(self.outputs()[0]["spend"], "20.00")
        data = self.ask(("get_income", DAY))
        self.assertEqual(data["income"], {"total": 100, "credits": 1})
        data = self.ask(("get_spend", DAY), ("get_income", DAY))
        self.assertEqual(self.outputs()[-1]["savings"], "30.00")
        self.assertEqual(data["savings"]["amount"], 30)
        self.assertEqual(self.ask(("get_spend", DAY), uid=3)["bars"], [])
        self.assertEqual(self.outputs()[0]["count"], 0)

    def test_owner_and_ranking(self):
        for route in ROUTES:
            for uid, merchant in [(1, "Market"), (2, "OtherShop")]:
                data = self.ask(("get_top_merchants", DAY | {"limit": 1}), uid=uid, route=route)
                self.assertEqual([m["name"] for m in data["merchants"]], [merchant])
            response = self.client.post(fixtures.API + route[0], json={route[1]: "Hello"})
            self.assertEqual(response.status_code, 401)

    def test_subscriptions_and_multiple_periods(self):
        for route, kind in zip(ROUTES, ["subscriptions", "subscription"]):
            data = self.ask(("get_subscriptions", {}), route=route)
            self.assertEqual(data["period"]["scope"], "all_history")
            self.assertEqual(data["insightType"], kind)
        data = self.ask(("get_income", DAY), ("get_spend", DAY | {"start_date": "2024-02-01"}))
        self.assertIsNone(data["period"])
        self.assertEqual(len(data["periods"]), 2)
        self.assertNotIn("savings", self.outputs()[-1])

    def test_invalid_calls_never_execute(self):
        invalid = [
            ("other", {}), ("get_income", "{"), ("get_income", []),
            ("get_income", DAY | {"user_id": 2}), ("get_spend", DAY | {"extra": None}),
            ("get_subscriptions", {"user_id": 2}), ("get_spend", DAY | {"category": "xyz"}),
            ("get_income", DAY | {"start_date": "2024-03-01"}),
            ("get_spend", DAY | {"end_date": "2024-02-30"}),
            ("get_income", DAY | {"start_date": 123}), ("get_income", {}),
            ("get_subscriptions", '{"x":1,"x":2}'),
        ] + [("get_top_merchants", DAY | {"limit": n}) for n in (-1, 0, 21, True, "5", 1.5)]
        with patch.object(service, "execute") as execute:
            for action in invalid:
                with self.subTest(action=action):
                    self.assertEqual(self.ask(action)["text"], service.CLARIFY)
                    self.assertIn("error", self.outputs()[0])
            execute.assert_not_called()

    def test_round_limit_and_recovery(self):
        call = reply(("get_income", DAY))
        self.rounds = [call] * 4
        with patch.object(service, "execute", wraps=service.execute) as execute:
            result = self.request("chat-insights", body={"query": "income"}).json()
            self.assertEqual(execute.call_count, 3)
            self.assertEqual(result["text"], service.CLARIFY)
            self.assertNotIn("tools", self.requests[-1])
        self.rounds = [reply(("get_income", {})), call]
        self.assertEqual(self.request("chat-insights", body={"query": "income"}).json()["income"]["total"], 100)

    def test_today_prompt_and_no_tool(self):
        with patch.object(service, "datetime", wraps=datetime) as clock:
            clock.now.side_effect = lambda tz: datetime(2024, 12, 31, 19, tzinfo=timezone.utc).astimezone(tz)
            result = self.request("ai/chat", body={"message": "Hello"}).json()
        self.assertIsNone(result["period"])
        first = self.requests[0]
        self.assertIn("2025-01-01", first["messages"][0]["content"])
        self.assertIn("Asia/Kolkata", first["messages"][0]["content"])
        self.assertEqual(len(first["tools"]), 4)
        self.assertNotIn("user_id", str(first["tools"]))

    def test_provider_error_and_storage_guard(self):
        with patch.object(service, "complete",
                          side_effect=APIConnectionError(request=httpx.Request("POST", "https://test.invalid"))):
            self.assertEqual(self.request("ai/chat", body={"message": "income"}).json()["text"], service.UNAVAILABLE)
        with patch.object(fixtures.settings, "TRANSACTION_STORAGE_TIMEZONE", None):
            data = self.ask(("get_income", DAY))
            self.assertIn("timezone", data["text"])
            self.assertIsNone(data["period"])

    def test_calendar_period_lengths(self):
        for start, end, days in [("2024-02-01", "2024-02-29", 29), ("2024-01-01", "2024-12-31", 366),
                                 ("2023-12-31", "2024-01-01", 2)]:
            period = validate("get_income", json.dumps({"start_date": start, "end_date": end})).period()
            self.assertEqual((period.end - period.start).days, days)
            self.assertEqual(period.start.astimezone(zone("Asia/Kolkata")).hour, 0)

    def test_excess_calls_empty_or_truncated_completion(self):
        with patch.object(service, "execute") as execute:
            result = self.ask(*[("get_income", DAY)] * 5)
            self.assertEqual(result["text"], service.CLARIFY)
            truncated = reply(("get_income", DAY))
            truncated.choices[0].finish_reason = "length"
            for response in (truncated, SimpleNamespace(choices=[]), reply(text=" ")):
                self.rounds = [response]
                data = self.request("chat-insights", body={"query": "income"}).json()
                self.assertEqual(data["text"], service.UNAVAILABLE)
                self.assertIsNone(data["period"])
            execute.assert_not_called()

    def test_anomaly_card_is_owner_scoped(self):
        with fixtures.SessionLocal() as db:
            for amount in (1, 2, 3, 400):
                db.add(fixtures.Transaction(user_id=1, transaction_date=datetime(2024, 2, 29, 2),
                       amount=amount, merchant="Fixture", category="Food", intent="generic",
                       confidence=1, source="confirmed", type="debit"))
            db.commit()
        self.rounds = [reply(("get_spend", DAY))]
        data = self.request("chat-insights", body={"query": "Unusual spending?"}).json()
        self.assertEqual(data["insightType"], "anomaly")
        self.assertEqual(data["anomaly"]["amount"], 400)
        self.assertNotIn("OtherShop", str(self.requests))
