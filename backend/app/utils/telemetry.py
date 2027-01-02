"""Request-local, allowlisted operational metadata. No request/response objects retained."""
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import datetime, timezone
from time import perf_counter
from uuid import uuid4

ROUTES = {"/", "/docs", "/docs/oauth2-redirect", "/redoc", "/openapi.json", "unmatched"} | {
    "/api/v1/" + path for path in (
        "ai/chat chat-insights chat-history chat-history/{message_id} auth/google auth/refresh "
        "health model-health user/me subscriptions dashboard dashboard/kpi dashboard/transactions "
        "analytics analytics/merchants analytics/ai-classification export-transactions home "
        "insights transactions analyze-sms").split()}
METHODS = set("GET POST PUT PATCH DELETE OPTIONS HEAD OTHER".split())
TOOLS = {"get_income", "get_spend", "get_top_merchants", "get_subscriptions"}
STEPS = set("authentication assistant offline_processing tool_validation tool_execution "
            "model_inference reply_verification response_formatting history_persistence total".split())
VALIDATION = set("INPUT_TOO_LONG EMPTY_INPUT INVALID_REQUEST INVALID_TOOL_ARGUMENTS UNKNOWN_TOOL "
                 "INVALID_DATE_RANGE INVALID_CATEGORY INVALID_LIMIT UNEXPECTED_ARGUMENT TOOL_ROUND_LIMIT".split())
ERRORS = set("AUTH_FAILED ACCESS_DENIED RATE_LIMITED MODEL_TIMEOUT MODEL_UNAVAILABLE "
             "INVALID_MODEL_RESPONSE TOOL_EXECUTION_FAILED DATABASE_ERROR STORAGE_TIMEZONE_REQUIRED "
             "INTERNAL_ERROR INVALID_FINANCIAL_DATA HTTP_ERROR".split())
REASONS = set("COACHING_UNAVAILABLE GROQ_RATE_LIMIT AMOUNT_MISMATCH UNSUPPORTED_AMOUNT PERCENTAGE_MISMATCH UNSUPPORTED_PERCENTAGE "
              "CATEGORY_MISMATCH MERCHANT_MISMATCH PERIOD_MISMATCH RANKING_MISMATCH NO_TOOL_EVIDENCE "
              "AMBIGUOUS_CLAIM VERIFIER_ERROR NO_MATCHING_DATA".split())
OUTCOMES = {"success", "validation_failed", "error", "fallback"}
current = ContextVar("centfluence_request_metrics", default=None)


def elapsed(start):
    return round((perf_counter() - start) * 1000, 3)


class Metrics:
    def __init__(self):
        self.request_id = str(uuid4())
        self.started = perf_counter()
        self.mode = "none"
        self.latency = {}
        self.tools = []
        self.failures = []
        self.errors = []
        self.fallback = None
        self.llm = dict(calls=0, input_tokens=0, output_tokens=0, total_tokens=0,
                        usage_available=True, missing_usage=0, steps=[])

    def finish(self, method, route, status):
        self.latency["total"] = elapsed(self.started)
        if status >= 400 and not self.errors and status != 422:
            self.errors.append({401: "AUTH_FAILED", 403: "ACCESS_DENIED", 429: "RATE_LIMITED"}.get(
                status, "INTERNAL_ERROR" if status >= 500 else "HTTP_ERROR"))
        if status == 422 and not self.failures:
            self.failures.append(dict(stage="request", code="INVALID_REQUEST"))
        outcome = ("error" if self.errors else "validation_failed" if self.failures else
                   "fallback" if self.fallback else "success")
        return dict(event="request_completed", timestamp=datetime.now(timezone.utc).isoformat(),
                    request_id=self.request_id, method=method if method in METHODS else "OTHER",
                    route=route if route in ROUTES else "unmatched", status_code=status,
                    mode=self.mode, outcome=outcome, latency_ms=self.latency, tools=self.tools,
                    llm=self.llm, validation_failures=self.failures, errors=self.errors,
                    fallback_used=bool(self.fallback), fallback_reason=self.fallback)


def mode(value):
    m = current.get()
    if m and value in ("offline", "model"):
        m.mode = value


def error(code):
    m = current.get()
    if m and code == "MODEL_UNAVAILABLE" and "MODEL_TIMEOUT" in m.errors:
        return
    if m and code in ERRORS and code not in m.errors:
        m.errors.append(code)


def invalid(code, stage="tool"):
    m = current.get()
    if m and code in VALIDATION and stage in ("request", "tool"):
        entry = dict(stage=stage, code=code)
        if stage != "request" or entry not in m.failures:
            m.failures.append(entry)


def fallback(reason):
    m = current.get()
    if m:
        m.fallback = reason if reason in REASONS else "VERIFIER_ERROR"


@contextmanager
def timed(step):
    m = current.get()
    if not m or step not in STEPS:
        yield
        return
    start = perf_counter()
    try:
        yield
    finally:
        m.latency[step] = round(m.latency.get(step, 0) + elapsed(start), 3)


@contextmanager
def tool(name):
    m = current.get()
    if not m or name not in TOOLS:
        yield
        return
    start = perf_counter()
    status = "success"
    try:
        with timed("tool_execution"):
            yield
    except Exception:
        status = "error"
        error("TOOL_EXECUTION_FAILED")
        raise
    finally:
        m.tools.append(dict(name=name, status=status, latency_ms=elapsed(start)))


@contextmanager
def inference():
    # Capture only counters. The model response itself is never stored here.
    m = current.get()
    if not m:
        yield lambda usage: None
        return
    m.mode = "model"
    counts = m.llm
    counts["calls"] += 1
    start = perf_counter()
    step = {"status": "error"}

    def usage_received(usage):
        inputs = getattr(usage, "prompt_tokens", None)
        outputs = getattr(usage, "completion_tokens", None)
        if all(type(n) is int and 0 <= n <= 10**9 for n in (inputs, outputs)):
            counts["input_tokens"] += inputs
            counts["output_tokens"] += outputs
            counts["total_tokens"] += inputs + outputs
            step.update(input_tokens=inputs, output_tokens=outputs)

    try:
        with timed("model_inference"):
            yield usage_received
        step["status"] = "success"
    finally:
        if "input_tokens" not in step:
            counts["missing_usage"] += 1
            counts["usage_available"] = False
        step["latency_ms"] = elapsed(start)
        counts["steps"].append(step)
