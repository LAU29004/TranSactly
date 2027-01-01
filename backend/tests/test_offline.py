"""No external services or real accounts."""
from unittest import TestCase
from unittest.mock import patch

import test_security as fixtures
from app.services.llm import groq_service, groq_llm_service, groq_embedding_service
from app.services.chat import groq_chat, intent_detector
from app.services.intelligence.decision_engine import categorize_transaction
from groq import GroqError


setUpModule = fixtures.setUpModule
tearDownModule = fixtures.tearDownModule


class GroqMigration(TestCase):
    def test_existing_render_override_and_default(self):
        model = "openai/gpt-oss-120b"
        settings_type = type(fixtures.settings)
        self.assertEqual(settings_type.model_fields["GROQ_MODEL"].default, model)
        self.assertEqual(settings_type(_env_file=None, GROQ_MODEL="llama-3.3-70b-versatile").GROQ_MODEL, model)

    def test_short_classification_and_assistant_budgets(self):
        with patch.object(fixtures.settings, "GROQ_ENABLED", True), patch.object(groq_service, "_client") as client:
            create = client.return_value.chat.completions.create
            groq_service.complete(model="openai/gpt-oss-120b", max_tokens=5)
            self.assertEqual(create.call_args.kwargs["reasoning_effort"], "low")
            self.assertEqual(create.call_args.kwargs["max_tokens"], 256)
            groq_service.complete(model="openai/gpt-oss-120b", max_tokens=768)
            self.assertEqual(create.call_args.kwargs["max_tokens"], 768)
            self.assertNotIn("reasoning_effort", create.call_args.kwargs)


class Offline(fixtures.AssistantFixture):
    def setUp(self):
        super().setUp()
        self.enterContext(patch.object(fixtures.settings, "GROQ_ENABLED", False))
        self.sdk = self.enterContext(patch.object(groq_service, "_client",
                                                 side_effect=AssertionError("Groq disabled")))

    def tearDown(self):
        self.sdk.assert_not_called()
        self.assertFalse(self.payloads)

    def test_default_off_with_or_without_configuration(self):
        fields = type(fixtures.settings).model_fields
        self.assertIs(fields["GROQ_ENABLED"].default, False)
        self.assertIsNone(fields["GROQ_API_KEY"].default)
        with self.assertRaises(GroqError):
            groq_service.complete()
        with patch.object(fixtures.settings, "GROQ_API_KEY", None), \
             patch.object(fixtures.settings, "GROQ_ENABLED", True):
            self.assertFalse(groq_service.live_enabled())
            with self.assertRaises(GroqError):
                groq_service.complete()

    def test_routes_and_history(self):
        for path, key in (("chat-insights", "query"), ("ai/chat", "message")):
            result = self.request(path, body={key: "Show spending today", "user_id": 2}).json()
            self.assertEqual(result["bars"][0]["amount"], 17)
            self.assertEqual(result["period"]["timezone"], "Asia/Kolkata")
            self.assertNotIn("BlueShop", result["text"])
            merchant = self.request(path, body={key: "Top merchants"}).json()
            self.assertEqual(merchant["merchants"][0]["name"], "AmberShop")
        self.assertEqual(len(self.request("chat-history").json()["messages"]), 8)
        self.assertFalse(self.request("chat-history", 2).json()["messages"])

    def test_unverified_zone_and_unsupported_questions(self):
        with patch.object(fixtures.settings, "TRANSACTION_STORAGE_TIMEZONE", None):
            data = self.request("ai/chat", body={"message": "Top merchants"}).json()
            self.assertEqual(data["period"]["scope"], "all_history")
            self.assertIn("AmberShop", data["text"])
            data = self.request("ai/chat", body={"message": "Income yesterday"}).json()
            self.assertIsNone(data["period"])
            self.assertIn("timezone", data["text"])
        result = self.request("ai/chat", body={"message": "What about it?"}).json()
        self.assertIsNone(result["period"])
        self.assertIn("?", result["text"])

    def test_local_merchant_rules_and_fallbacks(self):
        with fixtures.SessionLocal() as db:
            for name, intent, expected in [("Amber Cafe", "generic", "Food"),
                                           ("Unknown", "travel", "Travel"),
                                           ("Unknown", "generic", "Others")]:
                result = categorize_transaction(db, 1, "fixture", name, intent, "debit")
                self.assertEqual(result["category"], expected)
        self.assertEqual(groq_llm_service.classify_merchant("Amber Cafe")["category"], "Food")
        self.assertEqual(groq_embedding_service.classify_text_via_groq("Amber Cafe", ["Food"]), "Food")
        self.assertEqual(intent_detector.detect_financial_intent("Show top merchants"), "merchant")
        self.assertEqual(groq_llm_service.detect_financial_intent("income"), "income")
        self.assertTrue(groq_chat.is_finance_query("my savings"))
        self.assertTrue(groq_chat.answer_financial_question("help", "")["text"])
        self.assertTrue(groq_llm_service.ask_financial_advisor("help", {}))
