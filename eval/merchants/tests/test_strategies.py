import json
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from eval.merchants.config import STRATEGIES, CATEGORIES
from eval.merchants.seed import generate
from eval.merchants.strategies import benchmark, canonical
from eval.merchants.runner import evaluate, sample_rows


class Methods(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s = cls.enterClassContext(benchmark())

    def predict(self, method, name):
        return self.s.predict(method, name, "debit", "generic")

    def test_rules_never_calls_classifier_or_memory(self):
        with patch.object(self.s.engine, "classify_text_via_groq", side_effect=AssertionError):
            self.assertEqual(self.predict("rules", "Demo Cafe")["prediction"], "Food")
            self.assertEqual(self.predict("rules", "Nova-Cabs")["calls"], 0)
            self.assertEqual(self.predict("rules", "Lumi Vale")["prediction"], "Transfer")

    def test_llm_bypasses_rules_and_has_no_review_data(self):
        with patch.object(self.s.engine, "categorize_transaction", side_effect=AssertionError), \
             patch.object(self.s.engine, "classify_by_keyword", side_effect=AssertionError):
            result = self.predict("llm_mock", "Nova-Cabs")
        self.assertEqual(result["calls"], 1)
        self.assertEqual(result["prediction"], "Travel")
        messages = self.s.primary.call_args.kwargs["messages"]
        self.assertEqual(json.loads(messages[-1]["content"]), {"label": "Nova-Cabs"})

    def test_hybrid_actual_engine_and_conditional_calls(self):
        with patch.object(self.s.engine, "categorize_transaction",
                          wraps=self.s.engine.categorize_transaction) as classify:
            self.assertEqual(self.predict("hybrid_mock", "Demo Cafe")["calls"], 0)
            self.assertEqual(self.predict("hybrid_mock", "Nova-Cabs")["calls"], 1)
            fallback = self.predict("hybrid_mock", "Nova-Ferry")
            self.assertEqual(fallback["calls"], 2)
            self.assertEqual(fallback["prediction"], "Travel")
            self.assertEqual(fallback["source"], "mock_secondary")
            self.assertEqual(classify.call_count, 3)

    def test_invalid_mock_response(self):
        from app.services.llm import groq_embedding_service
        invalid = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="InvalidFixture"))])
        with patch.object(groq_embedding_service, "complete", return_value=invalid):
            self.assertEqual(groq_embedding_service.classify_text_via_groq("Demo Cafe", ["Food"]), "Others")
        self.assertEqual(canonical("Subscriptions"), "Entertainment")
        self.assertEqual(canonical("Other"), "Others")

    def test_memory_isolation_and_network_guards(self):
        from app.models.merchant_memory import MerchantMemory
        from app.services.llm import groq_service
        self.assertFalse(groq_service.live_enabled())
        self.assertEqual(self.s.db.get_bind().dialect.name, "sqlite")
        self.assertFalse(self.s.db.get_bind().url.database)
        before = self.s.blocked
        for row in generate():
            for method in STRATEGIES:
                result = self.s.predict(method, row["merchant_name"], row["transaction_type"], row["intent"])
                self.assertIn(result["prediction"], CATEGORIES)
        self.assertGreater(self.s.blocked, before)
        self.assertEqual(self.s.db.query(MerchantMemory).count(), 0)
        self.assertFalse(self.s.guard)

    def test_predictions_independent_of_labels_and_order(self):
        rows = sample_rows()
        original = evaluate(rows, self.s, "demo")
        for row in rows:
            row.update(expected_category="Others", notes="ReviewerOnly")
        rerun = evaluate(rows[::-1], self.s, "demo")
        def decisions(data):
            return {(p["id"], p["method"]): (p["prediction"], p["calls"]) for p in data["predictions"]}
        self.assertEqual(decisions(original), decisions(rerun))
        self.assertNotIn("ReviewerOnly", str(self.s.primary.call_args_list))
