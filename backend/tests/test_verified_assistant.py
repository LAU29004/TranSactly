"""Mock all model calls and use the existing synthetic test database."""
from unittest.mock import patch
import test_security as fixtures
from test_assistant import ROUTES, reply

setUpModule = fixtures.setUpModule
tearDownModule = fixtures.tearDownModule
DATES = {"start_date": "2000-01-01", "end_date": "2099-12-31"}


class VerifiedAssistant(fixtures.AssistantFixture):
    def complete(self, **kwargs):
        self.payloads.append(kwargs["messages"])
        return self.responses.pop(0)

    def ask(self, text, *, route=ROUTES[0], uid=1, calls=None):
        self.responses = []
        if calls is None:
            calls = [("get_spend", DATES)]
        if calls:
            self.responses.append(reply(*calls))
        self.responses.append(reply(text=text))
        path, key = route
        self.payloads.clear()
        result = self.request(path, uid, body={key: "Show fixture spending", "user_id": 2}).json()
        self.assertEqual(len(self.payloads), 2 if calls else 1)
        return result

    def test_verified_and_corrected_replies_on_both_routes(self):
        for route in ROUTES:
            valid = "Food spending was ₹17.00 (100%)."
            self.assertEqual(self.ask(valid, route=route)["text"], valid)
            for wrong, code in [
                ("You spent ₹1,23,456.78.", "AMOUNT_MISMATCH"),
                ("Travel: ₹17.", "CATEGORY_MISMATCH"),
                ("Food represented 10% of spending.", "PERCENTAGE_MISMATCH"),
                ("In January 2025 you spent ₹17.", "PERIOD_MISMATCH"),
            ]:
                with self.assertLogs("centfluence AI", level="WARNING") as logs:
                    data = self.ask(wrong, route=route)
                self.assertEqual(logs.records[-1].reason, code)
                self.assertEqual(logs.records[-1].tool_count, 1)
                self.assertNotIn("₹", str(logs.output))
                self.assertNotIn("fixture spending", str(logs.output))
                self.assertNotIn("Food", str(logs.output))
                self.assertIn("₹17.00", data["text"])
                self.assertEqual(data["bars"][0]["amount"], 17)
                self.assertEqual(data["period"]["start_date"], DATES["start_date"])
                history = self.request("chat-history").json()["messages"]
                self.assertEqual(history[-1]["content"], data["text"])
                self.assertNotIn(wrong, [m["content"] for m in history])

    def test_no_cross_request_or_cross_account_evidence(self):
        self.assertEqual(self.ask("Spending ₹853", uid=2)["text"], "Spending ₹853")
        with self.assertLogs("centfluence AI", level="WARNING"):
            self.assertNotIn("853", self.ask("Spending ₹853")["text"])
        with self.assertLogs("centfluence AI", level="WARNING") as logs:
            data = self.ask("Spending ₹17", calls=[])
        self.assertNotIn("17", data["text"])
        self.assertEqual(logs.records[-1].reason, "NO_TOOL_EVIDENCE")
        self.assertIsNone(data["period"])

    def test_zero_savings_and_merchant_fallbacks(self):
        with self.assertLogs("centfluence AI", level="WARNING"):
            empty = self.ask("Spending ₹999", uid=3)
            savings = self.ask("Savings rate 30%", calls=[("get_income", DATES), ("get_spend", DATES)])
            merchant = self.ask("BlueShop: ₹17", calls=[("get_top_merchants", DATES | {"limit": 1})])
        self.assertIn("₹0.00", empty["text"])
        self.assertIn("₹-17.00", savings["text"])
        self.assertEqual(savings["text"], savings["savingsTip"])
        self.assertNotIn("30%", str(savings))
        self.assertIn("AmberShop", merchant["text"])
        self.assertNotIn("BlueShop", str(merchant))

    def test_local_path_is_verified(self):
        def fake_local(principal, question, results, today):
            results.append(dict(period=DATES | {"timezone": "Asia/Kolkata"}, spend="10", categories={"Food": "10"}))
            return "Total spending ₹55"
        with patch.object(fixtures.settings, "GROQ_ENABLED", False), \
             patch("app.services.assistant.assistant_service.local_answer", side_effect=fake_local), \
             self.assertLogs("centfluence AI", level="WARNING"):
            data = self.request("ai/chat", body={"message": "spending"}).json()
        self.assertIn("₹10.00", data["text"])
        self.assertNotIn("55", data["text"])
        self.assertFalse(self.payloads)
