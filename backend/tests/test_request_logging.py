"""No live connections. Capture the exact structured JSON sent to the log handler."""
import asyncio
from io import StringIO
import json
import logging
from types import SimpleNamespace
from unittest.mock import patch
from uuid import UUID
from sqlalchemy.exc import SQLAlchemyError

import test_security as fx
from test_assistant import reply
from app.middleware.request_logging import RequestLogging
from app.services.assistant import assistant_service
from app.utils import telemetry
from app.utils.logger import request_logger

setUpModule = fx.setUpModule
tearDownModule = fx.tearDownModule
DATES = dict(start_date="2000-01-01", end_date="2099-12-31")
PRIVATE = "SyntheticPrivateMarker"


class Logging(fx.AssistantFixture):
    def setUp(self):
        super().setUp()
        self.stream = StringIO()
        self.enterContext(patch.object(request_logger(), "handlers", [logging.StreamHandler(self.stream)]))
        self.responses = []

    def complete(self, **kwargs):
        if self.responses:
            result = self.responses.pop(0)
            if isinstance(result, Exception):
                raise result
            return result
        return super().complete(**kwargs)

    def events(self):
        raw = self.stream.getvalue()
        for marker in (PRIVATE, "AmberShop", "BlueShop", "PRIVATE_SMS", "Bearer", "₹", "example.invalid"):
            self.assertNotIn(marker, raw)
        return [json.loads(row) for row in raw.splitlines()]

    def test_offline_ids_tools_and_fallback(self):
        with patch.object(fx.settings, "GROQ_ENABLED", False):
            for q in ("savings", "top merchants", "subscriptions"):
                response = self.request("ai/chat", body={"message": q})
                r = self.events()[-1]
                self.assertEqual(response.headers["x-request-id"], r["request_id"])
                self.assertEqual(UUID(r["request_id"]).version, 4)
                self.assertEqual(r["route"], "/api/v1/ai/chat")
                self.assertEqual(r["mode"], "offline")
                self.assertEqual(r["llm"]["calls"], 0)
                self.assertEqual(r["llm"]["total_tokens"], 0)
                self.assertTrue(all(ms >= 0 for ms in r["latency_ms"].values()))
                self.assertTrue({"authentication", "assistant", "tool_execution", "reply_verification",
                                 "response_formatting", "history_persistence"} <= r["latency_ms"].keys())
        rows = self.events()
        self.assertEqual(len(rows), 3)
        self.assertEqual(len({e["request_id"] for e in rows}), 3)
        self.assertEqual([t["name"] for e in rows for t in e["tools"]],
                         ["get_income", "get_spend", "get_top_merchants", "get_subscriptions"])
        self.assertEqual(rows[-1]["fallback_reason"], "NO_MATCHING_DATA")

    def test_model_usage_and_private_fields(self):
        self.responses = [reply(("get_spend", DATES)), reply(("get_income", DATES)),
                          reply(text=PRIVATE + " ₹9876543.21")]
        for n, result in enumerate(self.responses, 1):
            result.usage = SimpleNamespace(prompt_tokens=n * 10, completion_tokens=n)
        self.request("chat-insights?debug=" + PRIVATE, body={"query": PRIVATE, "extra": PRIVATE})
        r, = self.events()
        self.assertNotIn("9876543.21", self.stream.getvalue())
        self.assertTrue(r["fallback_used"])
        self.assertIn(r["fallback_reason"], telemetry.REASONS)
        usage = r["llm"]
        self.assertEqual((usage["calls"], usage["input_tokens"], usage["output_tokens"],
                          usage["total_tokens"]), (3, 60, 6, 66))
        self.assertTrue(usage["usage_available"])
        self.assertEqual(len(usage["steps"]), 3)
        self.assertEqual(len(r["tools"]), 2)
        self.assertIn("model_inference", r["latency_ms"])

    def test_invalid_call_no_name_or_argument_leak(self):
        self.responses = [reply((PRIVATE, {"private": PRIVATE}), ("get_top_merchants", DATES | {"limit": 99}),
                                ("get_income", DATES | {PRIVATE: PRIVATE})), reply(text=PRIVATE)]
        self.request("ai/chat", body={"message": PRIVATE})
        r, = self.events()
        self.assertEqual(r["outcome"], "validation_failed")
        self.assertEqual({x["code"] for x in r["validation_failures"]},
                         {"UNKNOWN_TOOL", "INVALID_LIMIT", "UNEXPECTED_ARGUMENT"})
        self.assertFalse(r["tools"])
        self.assertFalse(r["llm"]["usage_available"])
        self.assertEqual(r["llm"]["missing_usage"], 2)

    def test_early_rejections_and_path_template(self):
        self.request("ai/chat", body={"message": PRIVATE * 500}, status=422)
        self.request("analyze-sms", body={"messages": [{"sanitized_sms": PRIVATE * 500,
                                                        "date": "2025-01-01"}]}, status=422)
        self.request("chat-history/999888777", method="DELETE", status=204)
        response = self.client.get("/" + PRIVATE, headers={"X-Request-ID": PRIVATE})
        self.assertNotEqual(response.headers["x-request-id"], PRIVATE)
        self.client.post("/api/v1/ai/chat", headers={"Authorization": "Bearer " + PRIVATE},
                         json={"message": PRIVATE})
        rows = self.events()
        self.assertEqual(len(rows), 5)
        self.assertEqual(rows[0]["validation_failures"][0]["code"], "INPUT_TOO_LONG")
        self.assertEqual(rows[1]["llm"]["calls"], 0)
        self.assertEqual(rows[2]["route"], "/api/v1/chat-history/{message_id}")
        self.assertEqual(rows[3]["route"], "unmatched")
        self.assertEqual(rows[4]["errors"], ["AUTH_FAILED"])
        self.assertNotIn("999888777", self.stream.getvalue())

    def test_provider_and_unexpected_errors(self):
        self.responses = [TimeoutError(PRIVATE)]
        self.request("ai/chat", body={"message": PRIVATE})
        with patch.object(assistant_service, "execute", side_effect=RuntimeError(PRIVATE)):
            response = self.request("ai/chat", body={"message": PRIVATE}, status=500)
        timeout, failed = self.events()
        self.assertIn("MODEL_TIMEOUT", timeout["errors"])
        self.assertEqual(timeout["llm"]["steps"][0]["status"], "error")
        self.assertEqual(failed["request_id"], response.headers["x-request-id"])
        self.assertEqual(failed["tools"][0]["status"], "error")
        self.assertIn("TOOL_EXECUTION_FAILED", failed["errors"])
        self.assertNotIn(PRIVATE, response.text)

    def test_database_failure_and_library_logs(self):
        # Check the ordinary application stream too, including propagated child logs.
        root_stream = StringIO()
        with patch.object(logging.getLogger(), "handlers", [logging.StreamHandler(root_stream)]), \
             patch.object(assistant_service, "create_chat_message", side_effect=SQLAlchemyError(PRIVATE)):
            self.request("ai/chat?trace=" + PRIVATE, body={"message": PRIVATE}, status=500)
            logging.getLogger("groq._base_client").warning(PRIVATE)
            logging.getLogger("uvicorn.access").info(PRIVATE)
        self.assertNotIn(PRIVATE, root_stream.getvalue())
        row, = self.events()
        self.assertEqual(row["errors"], ["DATABASE_ERROR"])
        self.assertIn("history_persistence", row["latency_ms"])

    def test_parallel_contexts_and_rate_limit(self):
        async def endpoint(scope, receive, send):
            with telemetry.tool(scope["test_tool"]):
                await asyncio.sleep(0)
            await send({"type": "http.response.start", "status": scope["test_status"], "headers": []})
            await send({"type": "http.response.body", "body": b""})

        async def run():
            middleware = RequestLogging(endpoint)
            async def discard(message):
                pass
            await asyncio.gather(*(middleware(
                {"type": "http", "method": "GET", "test_tool": name, "test_status": status},
                None, discard) for name, status in [("get_income", 200), ("get_spend", 429)]))
            self.assertIsNone(telemetry.current.get())

        asyncio.run(run())
        rows = sorted(self.events(), key=lambda e: e["status_code"])
        self.assertEqual(len(rows), 2)
        self.assertNotEqual(rows[0]["request_id"], rows[1]["request_id"])
        self.assertEqual([[t["name"] for t in e["tools"]] for e in rows], [["get_income"], ["get_spend"]])
        self.assertEqual(rows[1]["errors"], ["RATE_LIMITED"])
