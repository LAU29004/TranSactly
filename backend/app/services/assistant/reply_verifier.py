"""Check the proposed reply against request-local evidence before storage or display."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_EVEN, localcontext
import re

from app.services.financial.engine import SPENDING
from app.utils.logger import logger
from app.utils import telemetry
from .claim_parser import Unverified, clauses, extract_figures, extract_period
from .reply_templates import template, empty_result
from .offline import HELP, DATE_HELP

SPEND = ("spend", "")
INCOME = ("income", "")
SAVINGS = ("savings", "")
MONTHLY = ("monthly", "")
YEARLY = ("yearly", "")
RANK = re.compile(r"\b(top|largest|highest|biggest|most|lowest|smallest|least)\b")
CHANGE = re.compile(r"\b(increas\w*|decreas\w*|rose|fell|grew|up|down|change\w*)\b")


def evidence(results):
    """Keep separate amounts for each period and metric, even if values coincide."""
    periods = defaultdict(dict)
    for row in results:
        p = row["period"]
        key = ("all_history",) if p.get("scope") == "all_history" else (p["start_date"], p["end_date"])
        facts = periods[key]

        def put(label, raw):
            value = Decimal(str(raw))
            if not value.is_finite() or facts.setdefault(label, value) != value:
                raise Unverified("AMBIGUOUS_CLAIM")

        if "spend" in row:
            category = row.get("category")
            put(("category", category.lower()) if category else SPEND, row["spend"])
            for name, amount in row.get("categories", {}).items():
                put(("category", name.lower()), amount)
        for field, label in [("income", INCOME), ("savings", SAVINGS),
                             ("monthlyTotal", MONTHLY), ("yearlyTotal", YEARLY)]:
            if field in row:
                put(label, row[field])
        for m in row.get("merchants", []):
            put(("merchant", m["name"].lower()), m["amount"])
        for s in row.get("subscriptions", []):
            put(("subscription", s["name"].lower()), s["monthlyCost"])
        if row.get("anomaly"):
            alert = row["anomaly"]
            put(("anomaly", alert["merchant"].lower()), alert["amount"])
    return periods


def identify(label, facts, has_numbers):
    # Resolve named entities before generic spending vocabulary.
    named = [key for key in facts if key[1] and re.search(
        rf"(?<!\w){re.escape(key[1])}(?!\w)", label)]
    if len(named) > 1:
        raise Unverified("AMBIGUOUS_CLAIM")
    words = set(re.findall(r"[a-z]+", label))
    if named:
        key = named[0]
        words -= set(re.findall(r"[a-z]+", key[1]))
    elif words & {"savings", "saving", "saved", "save"}:
        key = SAVINGS
    elif words & {"income", "earned", "earnings", "salary"}:
        key = INCOME
    elif words & {"expenses", "expense", "spend", "spent", "spending", "expenditure"}:
        key = SPEND
    elif words & {"subscriptions", "subscription", "recurring", "monthly", "annual", "yearly"}:
        key = YEARLY if words & {"annual", "annually", "yearly", "year"} else MONTHLY
    else:
        key = None

    if words & (SPENDING - {"subscriptions"}):
        raise Unverified("CATEGORY_MISMATCH")
    if not has_numbers and not RANK.search(label):
        if key not in facts and words & {"category", "merchant"}:
            raise Unverified("CATEGORY_MISMATCH")
        return key

    if named and words & {"income", "savings", "earned", "saved"}:
        raise Unverified("AMBIGUOUS_CLAIM")
    if named and (("category" in words and key[0] != "category") or
                  ("merchant" in words and key[0] == "category")):
        raise Unverified("CATEGORY_MISMATCH")
    if named and key[0] == "subscription" and words & {"annual", "annually", "yearly", "year"}:
        raise Unverified("UNSUPPORTED_AMOUNT")
    # An unfamiliar noun beside a figure might be an invented category or merchant.
    allowed = set(("a an the my you your i we was were is are in on for from to through during over "
                   "at of by as per had came out this it has have been across all available history "
                   "total totals totaled totalled amount amounted amounts accounted represents represented representing "
                   "spent spend spending expenses expense expenditure saved save saving savings income salary "
                   "earned earnings credits recurring payments subscriptions subscription monthly annual annually "
                   "yearly year month cost costs merchant merchants category categories rate share breakdown "
                   "approximately about roughly around rounded average exceeded three times unusual "
                   "top highest largest biggest most smallest lowest least increased decreased rose fell grew "
                   "change changed up down compared with previous period net").split())
    if words - allowed:
        if any(k[0] in ("merchant", "subscription") for k in facts):
            raise Unverified("MERCHANT_MISMATCH")
        raise Unverified("CATEGORY_MISMATCH")
    if key is None:
        # A bare total is safe only if there is a single unambiguous metric.
        primary = [k for k in facts if not k[1]]
        if len(primary) == 1:
            key = primary[0]
        elif len(facts) == 1:
            key = next(iter(facts))
        else:
            raise Unverified("AMBIGUOUS_CLAIM")
    if key not in facts:
        raise Unverified("UNSUPPORTED_AMOUNT")
    return key


def percentage(key, current, periods, label):
    facts = periods[current]
    value = facts[key]
    if CHANGE.search(label):
        previous = [p for p in periods if len(p) == 2 and len(current) == 2
                    and p[1] < current[0] and key in periods[p]]
        if len(previous) != 1 or not periods[previous[0]][key]:
            raise Unverified("UNSUPPORTED_PERCENTAGE")
        base = periods[previous[0]][key]
        change = (value - base) * 100 / base
        if re.search(r"\b(decreased?|fell|down)\b", label):
            if change > 0:
                raise Unverified("PERCENTAGE_MISMATCH")
            return -change
        if change < 0 and re.search(r"\b(increased?|rose|grew|up)\b", label):
            raise Unverified("PERCENTAGE_MISMATCH")
        return change
    if key == SAVINGS and re.search(r"\b(?:spend|spending|expenses)\b", label):
        raise Unverified("UNSUPPORTED_PERCENTAGE")
    denominator = {SAVINGS: INCOME}.get(key)
    if key[0] in ("merchant", "category"):
        denominator = SPEND
    if not facts.get(denominator):
        raise Unverified("UNSUPPORTED_PERCENTAGE")
    return value * 100 / facts[denominator]


def check_clause(label, figures, current, periods):
    facts = periods[current]
    key = identify(label, facts, bool(figures))
    rank = RANK.search(label)
    if rank:
        if not key or not key[1]:
            raise Unverified("RANKING_MISMATCH")
        peers = [amount for k, amount in facts.items() if k[0] == key[0]]
        low = rank[0] in ("smallest", "lowest", "least")
        if (low and key[0] == "merchant") or facts[key] != (min if low else max)(peers):
            raise Unverified("RANKING_MISMATCH")
    if not figures:
        return
    if CHANGE.search(label) and not any(f.percent for f in figures):
        raise Unverified("AMBIGUOUS_CLAIM")
    if len({f.percent for f in figures}) != len(figures):
        raise Unverified("AMBIGUOUS_CLAIM")
    for figure in figures:
        expected = percentage(key, current, periods, label) if figure.percent else facts[key]
        if figure.percent or re.search(r"\b(about|approximately|roughly|rounded)\b", label):
            expected = expected.quantize(Decimal(1).scaleb(-figure.places), rounding=ROUND_HALF_EVEN)
        if figure.value != expected:
            if figure.percent:
                raise Unverified("PERCENTAGE_MISMATCH")
            if key[0] == "category":
                raise Unverified("CATEGORY_MISMATCH")
            if key[0] in ("merchant", "subscription"):
                raise Unverified("MERCHANT_MISMATCH")
            raise Unverified("AMOUNT_MISMATCH")


def verify(text, results, today):
    if text in (HELP, DATE_HELP, "Please choose between 1 and 20 merchants."):
        return
    periods = evidence(results)
    current = next(iter(periods)) if len(periods) == 1 else None
    for part in clauses(text):
        label, period = extract_period(part, today)
        label, figures = extract_figures(label)
        if period:
            if period not in periods:
                raise Unverified("PERIOD_MISMATCH")
            current = period
        if not periods:
            if figures or RANK.search(label):
                raise Unverified("NO_TOOL_EVIDENCE")
            continue
        if current is None:
            if figures or RANK.search(label):
                raise Unverified("PERIOD_MISMATCH")
            continue
        check_clause(label, figures, current, periods)


def verified_reply(text, results, today):
    try:
        with localcontext() as ctx:
            ctx.prec = 64
            verify(text, results, today)
        # A zero-row result cannot substantiate a qualitative claim either.
        if any(empty_result(row) for row in results):
            telemetry.fallback("NO_MATCHING_DATA")
            return template(results)
        return text
    except Unverified as exc:
        reason = exc.reason
    except Exception:
        # Never log the exception: validation errors can contain personal data.
        reason = "VERIFIER_ERROR"
    reason = reason if reason in telemetry.REASONS else "VERIFIER_ERROR"
    telemetry.fallback(reason)
    logger.warning("assistant_reply_verification fallback reason=%s tool_count=%d", reason, len(results),
                   extra={"event": "assistant_reply_verification", "reason": reason,
                          "status": "fallback", "tool_count": len(results)})
    try:
        return template(results)
    except Exception:
        # Malformed evidence must never cause the unverified reply to escape.
        return template([])
