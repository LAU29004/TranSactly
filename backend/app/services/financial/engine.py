"""Internal, read-only financial evidence. No HTTP request schema includes an owner."""
from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_EVEN, localcontext
from math import isfinite
import re
from typing import Literal

from sqlalchemy import inspect, select
from sqlalchemy.orm import Session
from app.models.transaction import Transaction as T
from app.models.user import User
from .periods import Period, resolve, zone, UTC

VERSION = "financial-v1-preview"
CENT = Decimal("0.01")
ZERO = Decimal("0.00")
LIMITS = ("Imported rows only", "Currency unknown; totals assume one unit",
          "Legacy float precision and duplicate coverage unverified",
          "Classification inferred; savings exclude unresolved movements")
Operation = Literal["income", "expenses", "transfers", "refunds", "reversals",
                    "unknown", "net_cash_flow", "savings", "savings_rate",
                    "count", "category", "merchant", "trend"]
SPENDING = frozenset("food groceries grocery shopping healthcare health medical education "
                     "entertainment fuel transport transportation travel bills utilities "
                     "subscriptions rent restaurant dining".split())


def money(value: Decimal | str | int) -> Decimal:
    if type(value) not in (Decimal, str, int):
        raise ValueError("Use decimal input")
    try:
        n = Decimal(value)
        if not n.is_finite() or n < 0 or n >= 10**18 or n != n.quantize(CENT):
            raise ValueError("Invalid monetary magnitude or precision")
        return n.quantize(CENT)
    except InvalidOperation:
        raise ValueError("Invalid money") from None


def classify(direction: str, category: str, intent: str, source: str) -> str:
    c, i = category.strip().lower(), intent.strip().lower()
    labels = {c, i}
    for label, kind in (("reversal","reversals"), ("refund","refunds"), ("transfer","transfers")):
        if label in labels:
            return kind
    if direction == "credit" and (i == "salary" or (c == "income" and source in ("confirmed", "demo", "manual"))):
        return "income"
    if direction == "debit" and c in SPENDING and i != "salary":
        return "expenses"
    return "unknown"


def safe(value):
    # Suppress numeric identifiers, email/UPI addresses and instruction-like payloads.
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z][A-Za-z .&_-]{0,63}", value):
        return "[withheld]"
    if re.search(r"\b(?:otp|pin|password|secret|token|account|bearer|ignore|instructions)\b", value, re.I):
        return "[withheld]"
    return value


@dataclass(frozen=True)
class Filters:
    period: Period = field(default_factory=lambda: resolve("all"))
    category: str | None = None
    merchant: str | None = None
    direction: Literal["credit", "debit"] | None = None
    minimum: Decimal | None = None
    maximum: Decimal | None = None

    def __post_init__(self):
        if not isinstance(self.period, Period) or self.direction not in (None, "credit", "debit"):
            raise ValueError("Unsupported filter")
        for text in (self.category, self.merchant):
            if text is not None and (safe(text) != text or not text.strip()):
                raise ValueError("Invalid label")
        for n in (self.minimum, self.maximum):
            if n is not None:
                if type(n) is not Decimal:
                    raise ValueError("Decimal required")
                money(n)
        if self.minimum is not None and self.maximum is not None and self.minimum > self.maximum:
            raise ValueError("Inverted amount range")


@dataclass(frozen=True)
class Evidence:
    transaction_id: int
    merchant: str
    category: str
    direction: str
    amount: Decimal
    currency: None
    timestamp: datetime
    source: str
    confidence: float | None
    kind: str
    uncertainty: tuple[str, ...]


@dataclass(frozen=True)
class Aggregate:
    operation: Operation
    filters: Filters
    result: Decimal | int | dict[str, Decimal] | None
    count: int
    references: tuple[int, ...]
    storage_timezone: str | None
    version: str = VERSION
    limitations: tuple[str, ...] = LIMITS


def owned(owner: int):
    """Shared by trusted legacy services after authentication."""
    if type(owner) is not int or owner <= 0:
        raise ValueError("Missing owner")
    return select(T).where(T.user_id == owner)


class FinancialEngine:
    def __init__(self, db: Session, principal: User, *, legacy_zone: str | None = None):
        # Only pass the server-side object from get_current_user.
        if not isinstance(principal, User) or inspect(principal).identity != (principal.id,):
            raise PermissionError("Verified persisted principal required")
        self._owner = principal.id
        self._db = db
        self._zone = zone(legacy_zone) if legacy_zone is not None else None

    def _statement(self, f):
        if type(f) is not Filters:
            raise ValueError("Typed filters required")
        stmt = owned(self._owner)
        for col, value in ((T.category,f.category), (T.merchant,f.merchant), (T.type,f.direction)):
            if value is not None:
                stmt = stmt.where(col == value)
        if f.period.start is not None:
            if self._zone is None:
                raise ValueError("Historical storage zone must be verified")
            lo, hi = (dt.astimezone(self._zone).replace(tzinfo=None)
                      for dt in (f.period.start, f.period.end))
            stmt = stmt.where(T.transaction_date >= lo, T.transaction_date < hi)
        if f.minimum is not None:
            stmt = stmt.where(T.amount >= f.minimum)
        if f.maximum is not None:
            stmt = stmt.where(T.amount <= f.maximum)
        return stmt.with_only_columns(T.id, T.merchant, T.category, T.type, T.amount,
                                      T.transaction_date, T.source, T.confidence, T.intent)

    def _evidence(self, r):
        dt = r.transaction_date
        flags = ["currency_unknown", "legacy_float"]
        if dt.tzinfo is None:
            if self._zone is None:
                flags.append("timezone_unknown")
            else:
                dt = dt.replace(tzinfo=self._zone)
                if (dt.utcoffset() != dt.replace(fold=1).utcoffset()
                        or dt.astimezone(UTC).astimezone(self._zone) != dt):
                    raise ValueError("Ambiguous legacy timestamp")
        if r.source != "confirmed":
            flags.append("inferred")
        kind = classify(r.type, r.category, r.intent, r.source)
        if kind == "unknown":
            flags.append("unresolved")
        confidence = r.confidence
        if confidence is None or not isfinite(confidence) or not 0 <= confidence <= 1:
            confidence = None
        if confidence is None or confidence < 0.75:
            flags.append("low_or_missing_confidence")
        merchant = safe(r.merchant)
        if r.source == "person_rule" or kind == "transfers":
            merchant = "[withheld]"
        return Evidence(r.id, merchant, safe(r.category),
                        r.type if r.type in ("debit", "credit") else "unknown",
                        money(str(r.amount)), None, dt, safe(r.source), confidence, kind, tuple(flags))

    def search(self, filters=Filters(), *, order="recent", limit=20, offset=0):
        if (order not in ("recent","largest") or type(limit) is not int or not 1 <= limit <= 500
                or type(offset) is not int or not 0 <= offset <= 1000000):
            raise ValueError("Invalid page")
        stmt = self._statement(filters)
        if order == "largest":
            stmt = stmt.order_by(T.amount.desc())
        stmt = stmt.order_by(T.transaction_date.desc(), T.id.desc()).offset(offset).limit(limit)
        return tuple(self._evidence(r) for r in self._db.execute(stmt))

    def aggregate(self, operation: Operation, filters=Filters()) -> Aggregate:
        from typing import get_args
        if operation not in get_args(Operation):
            raise ValueError("Invalid operation")
        groups = {}
        refs = []
        count = 0
        total = income = ZERO
        with localcontext() as ctx:
            ctx.prec = 40
            stmt = self._statement(filters).order_by(T.id).execution_options(yield_per=256)
            for row in self._db.execute(stmt):
                e = self._evidence(row)
                if operation in ("category","merchant","trend"):
                    if e.kind != "expenses":
                        continue
                    if operation == "trend":
                        if e.timestamp.tzinfo is None:
                            raise ValueError("Historical storage zone required")
                        key = e.timestamp.astimezone(zone(filters.period.timezone)).strftime("%Y-%m")
                    else:
                        key = e.category if operation == "category" else e.merchant
                    groups[key] = groups.get(key, ZERO) + e.amount
                elif operation == "net_cash_flow":
                    if e.direction == "unknown":
                        raise ValueError("Unknown flow direction")
                    total += e.amount if e.direction == "credit" else -e.amount
                elif operation in ("savings","savings_rate"):
                    if e.kind not in ("income", "expenses"):
                        continue
                    if e.kind == "income":
                        income += e.amount
                        total += e.amount
                    else:
                        total -= e.amount
                elif operation != "count":
                    if e.kind != operation:
                        continue
                    total += e.amount
                count += 1
                if len(refs) < 50:
                    refs.append(e.transaction_id)
            result = total
            if operation == "count":
                result = count
            elif operation in ("category","merchant","trend"):
                result = dict(sorted(groups.items()))
            elif operation == "savings_rate":
                result = (total * 100 / income).quantize(CENT, rounding=ROUND_HALF_EVEN) if income else None
        notes = LIMITS + (("First 50 references only",) if count > len(refs) else ())
        return Aggregate(operation, filters, result, count, tuple(refs),
                         self._zone.key if self._zone else None, limitations=notes)

    def compare(self, operation: Operation, current: Filters, previous: Filters):
        return self.aggregate(operation, current), self.aggregate(operation, previous)
