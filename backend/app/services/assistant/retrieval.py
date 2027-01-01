"""Read-only, per-request retrieval. No persistent copy of account transactions."""
from collections import Counter
from datetime import date
from decimal import Decimal, ROUND_DOWN
from math import sqrt
import re

from sqlalchemy import select

from app.config.settings import settings
from app.db.session import SessionLocal
from app.models.ai_chat import AIChatMessage, ChatThreadEntry
from app.services.finance_scope import mode, storage_zone
from app.services.financial.engine import FinancialEngine, Filters, money, safe, SPENDING
from app.services.financial.periods import zone
from .offline import bounds, intent, MONTH
from .tool_schemas import Dates, TZ
from .tools import StorageZoneRequired

# Sparse concept vectors for the supported finance domain, not a neural model.
TOPICS = {
    "dining": "food meals meal eating restaurant restaurants dining lunch dinner breakfast takeaway swiggy zomato cafe coffee",
    "groceries": "groceries grocery supermarket market provisions vegetables dmart",
    "commuting": "transport transportation commute commuting metro cab cabs uber ola bus train taxi transit",
    "travel": "travel traveling travelling trips trip flights flight airfare hotel hotels holiday vacation tourism",
    "fuel": "fuel gas petrol diesel pump refuel",
    "education": "education learning study school college tuition course courses books bookstore textbooks",
    "health": "health healthcare medical medicine medicines pharmacy doctor hospital clinic wellness",
    "entertainment": "entertainment cinema movies movie music gaming netflix streaming spotify",
    "utilities": "bills utilities electricity power water broadband internet recharge phone",
    "housing": "rent rental housing landlord accommodation",
    "shopping": "shopping clothing clothes fashion apparel electronics retail purchases",
    "subscriptions": "subscription subscriptions recurring membership renewals",
}
LEXICON = {word: key for key, words in TOPICS.items() for word in words.split()}
FOLLOW = re.compile(r"^(?:(?:and|what about|how about|same (?:for|in)|show me)\s+)?"
                    r"((?:(?:this|last|previous) (?:week|month|year|quarter))|today|yesterday|"
                    r"(?:last|past) \d+ days?|all time)\??$")
WINDOW = re.compile(r"\b(?:(?:this|last|previous) (?:week|month|year|quarter)|today|yesterday|"
                    r"(?:last|past) \d+ days?|all time|all history|overall|\d{4}-\d\d-\d\d)\b")
AMBIGUOUS = "Please specify the transaction, merchant or category and date range."


def words(text):
    return re.findall("[a-z]+", text.lower())


def vector(tokens):
    features = Counter(tokens)
    for token in tokens:
        if token in LEXICON:
            features["topic:" + LEXICON[token]] += 2
    return features


def similarity(a, b):
    norm = sqrt(sum(x*x for x in a.values()) * sum(x*x for x in b.values()))
    return sum(v*b[k] for k, v in a.items()) / norm if norm else 0


def previous(principal, thread, *, field="filters"):
    if not thread or mode.get() not in ("demo", "manual"):
        return None
    with SessionLocal() as db:
        data = db.scalar(select(ChatThreadEntry.insight).join(
            AIChatMessage, ChatThreadEntry.message_id == AIChatMessage.id
        ).where(AIChatMessage.user_id == principal.id,
                AIChatMessage.role == ("demo:assistant" if mode.get() == "demo" else "assistant"),
                ChatThreadEntry.thread_id == str(thread)).order_by(AIChatMessage.id.desc()).limit(1))
        return data.get(field) if isinstance(data, dict) else None


def context(question):
    kind = intent(question)
    metric = {"spending": "spending", "merchant": "top merchants", "income": "income",
              "savings": "savings rate" if "rate" in question else "savings",
              "anomaly": "unusual spending"}.get(kind)
    if not metric:
        return None
    cats = set(words(question)) & SPENDING
    if metric == "spending" and len(cats) == 1:
        metric = next(iter(cats)) + " spending"
    return {"metric": metric}


def resolve_followup(principal, question, thread):
    match = FOLLOW.fullmatch(question.lower().strip())
    if not match:
        return question
    saved = previous(principal, thread)
    if not saved:
        return None
    metric = saved.get("metric")
    if not isinstance(metric, str) or len(metric) > 120:
        return None
    return metric + " " + match[1]


def budget_answer(records, question, today):
    named = [r for r in records if r["budget"]["name"].casefold() in question.casefold()]
    lines = []
    for row in (named or records)[:12]:
        b = row["budget"]
        left = Decimal(str(row["remaining"]))
        label = re.sub(r"[\r\n\t]", " ", b["name"])[:80]
        line = (f"{label} · ₹{row['totalSpent']:,.2f} spent of ₹{b['totalAmount']:,.2f}, "
                f"₹{abs(left):,.2f} {'remaining' if left >= 0 else 'over budget'}. Ends {b['endDate']}.")
        days = (date.fromisoformat(b["endDate"]) - max(today, date.fromisoformat(b["startDate"]))).days + 1
        if days > 0 and left > 0 and re.search(r"\bdaily|per day|each day", question, re.I):
            allowance = (left / days).quantize(Decimal("0.01"), rounding=ROUND_DOWN)
            line += f" ₹{allowance:,.2f} per day over {days} days."
        lines.append(line)
    return "\n".join(lines) or "No budgets in this mode yet. Create one under Budgets."


def retrieve(principal, question, today):
    q = " ".join(question.casefold().strip(" ?.").split())
    if mode.get() not in ("manual", "demo"):
        return None
    if re.fullmatch(r"(?:what|which) (?:account )?mode (?:am i (?:in|using)|is active)", q):
        return f"Active mode: {mode.get()}.", {"source": "Account settings"}
    # Preserve aggregate intents and the existing validated tool contracts.
    search = re.search(r"\b(?:transactions?|payments?|purchases?|charges?|paid|related to|similar to)\b", q)
    specific = re.search(r"\b(?:spend|spent|spending|paid|payments?|purchases?|transactions?|expenses?|charges?)"
                         r"\s+(?:at|to|on|with|for|from)\s+([a-z][a-z0-9 .&_-]*)", q)
    amount = re.search(r"(?:₹|rs\.?\s*|inr\s*|(?:exactly|of|for|spend|spent|paid)\s+)(\d[\d,]*(?:\.\d{1,2})?)(?![\d.-])", q)
    if specific and re.match(rf"(?:{MONTH})\b", specific[1]):
        specific = None
    if not (search or specific or amount) or re.search(r"\b(?:recurring|subscriptions?|top merchants?|anomal\w*)\b", q):
        return None
    if not (specific or amount or re.search(r"\b(?:my|find|show|list) [a-z]+ (?:transactions|payments|purchases)\b", q) or re.search(
            r"\b(?:my|recent|last|latest|largest|biggest|highest|all|show|list|find|search|which|what) (?:transactions?|payments?|purchases?|charges?)\b|"
            r"\b(?:related to|similar to|involving|matching|paid)\b", q)
            or set(words(q)) & LEXICON.keys()):
        return None
    if re.search(r"\b(?:over|above|under|below|more than|less than|between)\b", q) and re.search(r"\d", q) and not re.search(r"\d{4}-\d\d-\d\d", q):
        return "Please use one exact amount or a date range.", {}
    target = WINDOW.split(specific[1])[0].strip() if specific else ""
    if re.search(r"\b(?:spend|spent|spending) on (?:my )?(?:" + "|".join(SPENDING) + r")\b", q) and not search and not amount:
        return None
    target = re.split(r"\s+(?:last|this|previous|during|in|since|on|for|all|past)\b", target)[0].strip()
    if target in ("my", "the", "last", "this", "all", "previous", "today", "yesterday"):
        target = ""
    if target in SPENDING and not search and not amount:
        return None
    if not specific and not amount and re.search(r"\b(?:at|with|to)\s+[^a-z\s]", q):
        return AMBIGUOUS, {}
    value = money(amount[1].replace(",", "")) if amount else None
    date_query = q if not amount else q[:amount.start()] + " " + q[amount.end():]
    if target and specific and "from " in specific[0]:
        date_query = date_query.replace("from " + target, " ", 1)
    window = bounds(date_query, today)
    period = {"scope":"all_history","timezone":TZ}
    kwargs = {}
    if window:
        start, end = window
        dates = Dates(start_date=start.isoformat(), end_date=end.isoformat())
        kwargs["period"] = dates.period()
        period = {"start_date":str(start),"end_date":str(end),"timezone":TZ}
    tz = storage_zone.get() or settings.TRANSACTION_STORAGE_TIMEZONE
    if window and not tz:
        raise StorageZoneRequired
    debit = bool(re.search(r"\b(?:spend|spent|spending|expenses?|paid|purchases?|charges?|payments?)\b", q))
    filt = Filters(**kwargs, minimum=value, maximum=value, direction="debit" if debit else None)
    tokens = words(q)
    query_terms = [t for t in tokens if t in LEXICON and t != "purchases"]
    related = re.search(r"\b(?:related to|similar to|about|involving|matching)\s+(.+)", q)
    if related:
        target = WINDOW.split(related[1])[0].strip()
        target = re.split(r"\s+(?:in|during|since|on)\s+", target)[0]
    elif not target and not query_terms:
        prefix = re.search(r"\b([a-z]+)\s+(?:transactions|payments|purchases)\b", q)
        if prefix and prefix[1] not in {"my","all","any","recent","latest","last","largest","biggest",
                                       "highest","find","show","list","search","which","what","the"}:
            target = prefix[1]
    if target and safe(target) != target:
        return AMBIGUOUS, {}
    query = vector(words(target) if target else query_terms)
    largest = bool(re.search(r"\b(?:largest|biggest|highest)\b", q))
    matches, total, count = [], Decimal(0), 0
    with SessionLocal() as db:
        engine = FinancialEngine(db, principal, legacy_zone=tz)
        # Refuse partial totals. No cache and no cross-account candidate pool.
        for offset in range(0, 5001, 250):
            batch = engine.search(filt, limit=250, offset=offset, order="largest" if largest else "recent")
            if offset == 5000 and batch:
                return "Please narrow the date range to fewer transactions.", {}
            for row in batch:
                if debit and row.kind != "expenses":
                    continue
                merchant = row.merchant.casefold()
                score = 1.0
                if target and not related:
                    if target != merchant and target != row.category.casefold():
                        continue
                elif query:
                    score = similarity(query, vector(words(merchant + " " + row.category)))
                    if not score:
                        continue
                total += row.amount
                count += 1
                matches.append((score, row))
                matches.sort(key=lambda pair: -pair[0])
                del matches[5:]
            if len(batch) < 250:
                break
    scope = f"{start} to {end}" if window else "All recorded dates"
    lines = [scope + (f" · {count} matching transactions" if count else " · No matching transactions.")]
    if count and debit:
        lines[0] += f" · Total spent ₹{total:,.2f}"
    for _, row in matches:
        stamp = row.timestamp
        day = stamp.astimezone(zone(TZ)).date() if stamp.tzinfo else stamp.date()
        lines.append(f"{day} · {row.merchant} · {row.category} · {row.direction} ₹{row.amount:,.2f}")
    if count > 5:
        lines.append(f"Showing 5 of {count} matches.")
    clean = "largest transactions" if largest else "recent transactions"
    if related or (query_terms and not target):
        clean = ("payments" if debit else "transactions") + " related to " + (target or " ".join(query_terms))
    elif target:
        clean = ("spending at " if debit else "transactions at ") + target
    if value is not None:
        clean += " ₹" + str(value)
    meta = {"period": period, "source": "Transactions", "matchCount": count}
    if clean and len(clean) <= 120:
        meta["filters"] = {"metric": clean}
    return "\n".join(lines), meta



def comparison(principal, question, today):
    """Return like-for-like totals from two explicit monthly windows."""
    q = question.casefold()
    if not re.search(r"\b(?:compare|vs|versus|compared)\b", q):
        return None
    if "this month" not in q or not re.search(r"(?:last|previous) month", q):
        return None
    if "rate" in q:
        return AMBIGUOUS, {}
    metric = intent(q)
    if metric not in ("income", "spending", "savings") or re.search(r"\b(?:at|merchant|vendor)\b", q):
        return None
    cats = set(words(q)) & SPENDING
    if len(cats) > 1 or (cats and metric != "spending"):
        return AMBIGUOUS, {}
    category = next(iter(cats)).title() if cats else None
    tz = storage_zone.get() or settings.TRANSACTION_STORAGE_TIMEZONE
    if not tz:
        raise StorageZoneRequired
    values, lines = [], []
    label = category or metric.capitalize()
    with SessionLocal() as db:
        engine = FinancialEngine(db, principal, legacy_zone=tz)
        for name in ("last month", "this month"):
            a, b = bounds(name, today)
            period = Dates(start_date=a.isoformat(), end_date=b.isoformat()).period()
            data = engine.aggregate("expenses" if metric == "spending" else metric,
                                    Filters(period=period, category=category))
            if not data.count:
                return f"No matching {label.lower()} records for {a} to {b}.", {"source":"Transactions"}
            values.append(data.result)
            lines.append(f"{a} to {b} · {label}: ₹{data.result:,.2f}")
    change = values[1] - values[0]
    lines.append(f"Change (month to date vs full prior month): {change:+,.2f} INR")
    return "\n".join(lines), {"source":"Transactions"}
