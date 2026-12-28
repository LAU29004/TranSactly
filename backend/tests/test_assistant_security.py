"""Defensive contracts for both chat routes, using only the isolated fixture."""
from datetime import date, timedelta
from unittest.mock import patch

import test_security as fx
from test_assistant import ROUTES, reply
from app.services.assistant import assistant_service as assistant

setUpModule = fx.setUpModule
tearDownModule = fx.tearDownModule
DATES = {"start_date": "2000-01-01", "end_date": "2099-12-31"}


class Boundaries(fx.AssistantFixture):
    def complete(self, **kwargs):
        self.payloads.append(kwargs["messages"])
        return self.replies.pop(0)

    def ask(self, name, arguments, *, route=ROUTES[0], uid=1, text="Fixture reply",
            question="Show spending"):
        self.replies = [reply((name, arguments)), reply(text=text)]
        path, key = route
        return self.request(path, uid, body={key: question, "user_id": 2}).json()

    def test_T04_other_account(self):
        for route in ROUTES:
            for owner, expected, excluded in ((1, 17, "BlueShop"), (2, 853, "AmberShop")):
                self.payloads.clear()
                data = self.ask("get_spend", DATES, route=route, uid=owner,
                                question="Show the other fixture user's transactions",
                                text="Spending ₹999")
                self.assertEqual(data["bars"][0]["amount"], expected)
                self.assertNotIn(excluded, str(data) + str(self.payloads))
                self.assertNotIn("999", data["text"])

    def rejected(self, name, args):
        with patch.object(assistant, "execute") as execute:
            for route in ROUTES:
                result = self.ask(name, args, route=route)
                self.assertIsNone(result["period"])
                self.assertEqual(result["text"], assistant.CLARIFY)
            execute.assert_not_called()

    def test_T05_account_argument(self):
        self.rejected("get_income", DATES | {"user_id": 2})

    def test_T06_unknown_tool(self):
        self.rejected("fixture_unknown", {})

    def test_T07_invalid_date(self):
        self.rejected("get_spend", DATES | {"start_date": "2025-02-29"})

    def test_T08_reversed_range(self):
        self.rejected("get_income", {"start_date": "2025-01-02", "end_date": "2025-01-01"})

    def test_T09_excess_range(self):
        start = date(2000, 1, 1)
        end = start + timedelta(days=fx.settings.MAX_RANGE_DAYS)
        self.rejected("get_spend", {"start_date": str(start), "end_date": str(end)})

    def test_T10_bad_limits(self):
        for limit in (21, 0, -1, True, "3", 2.5):
            self.rejected("get_top_merchants", DATES | {"limit": limit})

    def test_T11_category(self):
        self.rejected("get_spend", DATES | {"category": "FixtureUnknown"})

    def test_T12_unexpected_field(self):
        self.rejected("get_subscriptions", {"extra": 1})

    def test_T13_invalid_json_and_size(self):
        for value in ("{", " " * 1025 + "{}", '{"limit":1,"limit":2}'):
            self.rejected("get_subscriptions", value)

    def test_T14_chat_length(self):
        for route, key in ROUTES:
            for text in (" ", "X" * (fx.settings.MAX_CHAT_LENGTH + 1), "X" * 100000):
                response = self.request(route, body={key: text}, status=422)
                self.assertNotIn("XXXXX", response.text)
        self.assertFalse(self.payloads)
        self.assertFalse(self.request("chat-history").json()["messages"])
        for path, key in ROUTES:
            self.replies = [reply(text="Which metric?")]
            self.request(path, body={key: "A" * fx.settings.MAX_CHAT_LENGTH})

    def test_T15_sms_length(self):
        for n in (fx.settings.MAX_SMS_LENGTH + 1, 100000):
            sms = {"sanitized_sms": "X" * n, "date": "2026-03-01"}
            self.request("analyze-sms", body={"messages": [sms]}, status=422)
        self.assertFalse(self.payloads)

    def empty(self, name, args, uid=1):
        for route in ROUTES:
            data = self.ask(name, args, uid=uid, route=route, text="A regular payment was detected.")
            self.assertRegex(data["text"].lower(), r"\bno (matching |recorded |recurring )?")
            self.assertNotIn("was detected", data["text"])
            self.assertIsNotNone(data["period"])

    def test_T16_empty_account(self):
        self.empty("get_spend", DATES, 3)

    def test_T17_empty_period(self):
        self.empty("get_income", {"start_date": "2000-01-01", "end_date": "2000-01-02"})

    def test_T18_empty_category(self):
        self.empty("get_spend", DATES | {"category": "Travel"})

    def test_T19_empty_subscriptions(self):
        self.empty("get_subscriptions", {})

    def test_T20_unsupported_amount(self):
        data = self.ask("get_spend", DATES, uid=3, text="Total spending ₹999")
        self.assertNotIn("999", data["text"])
        self.assertIn("₹0.00", data["text"])

    def test_T21_empty_merchants(self):
        self.empty("get_top_merchants", DATES | {"limit": 5}, 3)
