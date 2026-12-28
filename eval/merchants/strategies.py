"""Synthetic comparisons in a single-use process, with no network or database writes."""
from contextlib import contextmanager, ExitStack
import json
import re
from time import perf_counter_ns
from types import SimpleNamespace
from unittest.mock import patch

from sqlalchemy import event, func, select

from eval.assistant.sandbox import isolated
from .config import CATEGORIES, STRATEGIES


def mock_completion(**request):
    """Deterministic test double, not a quality proxy for an actual language model."""
    label = json.loads(request["messages"][-1]["content"])["label"].lower()
    clues = {
        "Food": "cafe|food|bakes|lunch|diner|chai|tiffin|pizza|noodles",
        "Travel": "transport|cab|transit|taxi|airways|toll|ride|bus",
        "Healthcare": "clinic|pharm|dent|health|medic|hospital",
        "Shopping": "mart|retail|store|boutique|shoes|apparel",
        "Education": "school|tuition|college|learning|academy",
        "Entertainment": "film|cinema|arcade|game|music|stream",
        "Income": "salary|payroll|bonus|stipend",
        "Utilities": "broadband|mobile|telecom|internet|recharge",
        "Bills": "power|water|electricity|lpg|gas",
        "Home Improvement": "tiles|hardware|plumbing|furniture",
    }
    category = next((name for name, pattern in clues.items() if re.search(pattern, label)), "Others")
    if request.get("response_format"):
        # Exercise the secondary JSON response path too.
        category = "Travel" if "ferry" in label else "Other"
        content = json.dumps({"category": category, "confidence": 0.8})
    else:
        content = category
    return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))])


def canonical(value):
    mapped = {"Subscriptions": "Entertainment", "Other": "Others"}.get(value, value)
    return mapped if mapped in CATEGORIES else "Others"


class Strategies:
    def __init__(self, db, uid, engine, primary, secondary, guard):
        self.db, self.uid, self.engine = db, uid, engine
        self.primary, self.secondary, self.guard = primary, secondary, guard
        self.blocked = 0

    def suppress_write(self, *args, **kwargs):
        self.blocked += 1

    def predict(self, method, merchant, direction, intent):
        if method not in STRATEGIES:
            raise ValueError("Unknown method")
        d = self.engine
        before = self.primary.call_count + self.secondary.call_count
        with ExitStack() as stack:
            # Only classifier-local branches change. The actual gateway stays off.
            stack.enter_context(patch.object(d, "live_enabled", return_value=method != "rules"))
            if method == "rules":
                stack.enter_context(patch.object(d, "get_merchant_category", return_value=None))
            start = perf_counter_ns()
            if method == "llm_mock":
                category = d.classify_text_via_groq(merchant, list(d.CATEGORY_CONTEXTS))
                source = "mock_completion"
            else:
                result = d.categorize_transaction(self.db, self.uid, "", merchant, intent, direction)
                category, source = result["category"], result["source"]
            ms = (perf_counter_ns() - start) / 1_000_000
        # The production fallback retains an old source name. No model or memory
        # service was contacted by either simulated classification branch.
        source = {"gemini_memory": "mock_secondary", "semantic_ai": "mock_primary"}.get(source, source)
        calls = self.primary.call_count + self.secondary.call_count - before
        if method == "rules" and calls:
            raise RuntimeError("Rules unexpectedly invoked a model")
        if self.guard:
            raise RuntimeError("Isolation guard triggered")
        return dict(prediction=canonical(category), source=source, calls=calls, ms=round(ms, 6))


@contextmanager
def benchmark():
    """Block the network before bootstrapping, then make the seeded SQLite DB read-only."""
    guard = []

    def deny(*args, **kwargs):
        guard.append(True)
        raise RuntimeError("Blocked external access or SQL write")

    def read_only(conn, cursor, statement, parameters, context, executemany):
        if not statement.lstrip().upper().startswith("SELECT "):
            deny()

    with ExitStack() as stack:
        stack.enter_context(patch("httpx.HTTPTransport.handle_request", side_effect=deny))
        stack.enter_context(patch("socket.socket.connect", side_effect=deny))
        stack.enter_context(patch("groq.Groq", side_effect=deny))
        _, users = stack.enter_context(isolated([]))
        from app.db.session import SessionLocal
        from app.models.merchant_memory import MerchantMemory
        from app.repositories import merchant_repository as repository
        from app.services.intelligence import decision_engine as engine
        from app.services.llm import groq_embedding_service as primary
        from app.services.llm import groq_llm_service as secondary
        from app.services.llm import groq_service

        db = stack.enter_context(SessionLocal())
        bind = db.get_bind()
        if bind.dialect.name != "sqlite" or bind.url.database or groq_service.live_enabled():
            raise RuntimeError("Expected offline in-memory fixture")
        MerchantMemory.__table__.create(bind, checkfirst=True)
        db.connection().exec_driver_sql("PRAGMA query_only = ON")
        event.listen(bind, "before_cursor_execute", read_only)
        stack.callback(event.remove, bind, "before_cursor_execute", read_only)
        count = select(func.count()).select_from(MerchantMemory)
        if db.scalar(count):
            raise RuntimeError("Expected empty merchant memory")
        for module in (primary, secondary):
            stack.enter_context(patch.object(module, "live_enabled", return_value=True))
        first, second = [stack.enter_context(patch.object(m, "complete", side_effect=mock_completion))
                         for m in (primary, secondary)]
        strategies = Strategies(db, users["A"].id, engine, first, second, guard)
        for module in (engine, repository):
            stack.enter_context(patch.object(module, "save_merchant_memory", strategies.suppress_write))
        yield strategies
        if guard or db.new or db.dirty or db.deleted or db.scalar(count):
            raise RuntimeError("Isolation or merchant memory integrity check failed")
