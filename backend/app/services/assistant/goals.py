"""Monthly cash-flow scenarios. Only normalized target parameters enter thread memory."""
from calendar import monthrange
from datetime import timedelta
from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP
import re

from app.services.finance_scope import mode
from app.utils import telemetry
from .offline import MONTH
from .savings_plan import CENT, REVIEW
from .retrieval import previous
from .tool_schemas import Dates, Spend
from .tools import execute

ASK = "What amount would you like to save? Try 'Save \u20b910,000 next month' or 'Save 20% of my income'."
NUMBER = re.compile(r"(?<![\d.,])(\d[\d,]*(?:\.\d{1,2})?)\s*(lakhs?|thousand|k\b|%|percent\b)?")
GROUPED = re.compile(r"(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?")
PLAN = re.compile(
    r"\b(?:save|saving|savings|put aside|set aside|build up|emergency fund|savings? goal|savings? target"
    r"|cut (?:my )?(?:expenses|spending)|reduce (?:my )?(?:expenses|spending))\b")
COACH = re.compile(
    r"\b(?:how much (?:can|could|should) i (?:save|spend)|stop overspending|live within my means"
    r"|(?:plan|make|create|suggest) (?:me )?(?:a |my )?(?:monthly )?budget (?:for )?next month"
    r"|(?:save more|increase (?:my )?savings|cut (?:my )?expenses|reduce (?:my )?spending) next month)\b")
HORIZON = re.compile(r"\b(?:over|within|in|across|for) (?:the )?(?:next )?(\d+|two|three|six|twelve) months?\b")
WORDS = {"two":2, "three":3, "six":6, "twelve":12}


def cash(value):
    return f"\u20b9{value:,.2f}"


def read_month(user, start, end):
    dates = dict(start_date=start.isoformat(), end_date=end.isoformat())
    with telemetry.tool("get_income"):
        income = execute(user, "get_income", Dates(**dates))
    with telemetry.tool("get_spend"):
        spend = execute(user, "get_spend", Spend(**dates))
    return income, spend


def parse(q, saved):
    duration = HORIZON.search(q)
    months = saved.get("months", 1)
    if "next month" in q and not duration:
        months = 1
    if duration:
        raw = duration[1]
        months = WORDS.get(raw) or int(raw)
        q = HORIZON.sub(" ", q, count=1)
    if not 1 <= months <= 60 or re.search(
            rf"\b(?:{MONTH}|months|weeks?|days?|years?|today|tomorrow|this month|by next month|until|quarter)\b", q):
        return "Please use next month or a total over 1 to 60 months starting next month."
    if re.search(r"[$\u20ac\u00a3-]|\b(?:usd|dollars?|crores?|eur|gbp)\b", q):
        return ASK
    matches = list(NUMBER.finditer(q))
    if not matches:
        if saved:
            if saved["kind"] != "target":
                return ASK
            return {**saved, "months": months}
        if COACH.search(q):
            return {"kind":"review", "value":"0", "months":1}
        return ASK
    if len(matches) != 1 or not GROUPED.fullmatch(matches[0][1]):
        return ASK
    match = matches[0]
    if re.match(r"[.,]\d|[a-z]", q[match.end():]) and not match[0].endswith(" "):
        return ASK
    amount = Decimal(match[1].replace(",", ""))
    unit = match[2] or ""
    if unit in ("k", "thousand"):
        amount *= 1000
    if unit.startswith("lakh"):
        amount *= 100000
    percent = unit in ("%", "percent")
    if amount <= 0 or amount > (100 if percent else 99999999):
        return ASK
    cutting = bool(re.search(r"\b(?:cut|reduce|lower)\b", q))
    extra = bool(re.search(r"\b(?:extra|additional|more than|increase .* by)\b", q))
    if months > 1 and (percent or cutting or extra or re.search(r"\b(?:per month|each month|monthly|every month)\b", q)):
        return "Please give one total for the whole period, or a percentage for next month."
    if percent and extra:
        return "What percentage of total income would you like to save next month?"
    kind = ("cut_rate" if percent else "cut") if cutting else (
        "rate" if percent else "extra" if extra else "target")
    return {"kind":kind, "value":str(amount), "months":months}


def goal_answer(user, question, today, thread, coach=None):
    if mode.get() not in ("manual", "demo"):
        return None
    q = " ".join(question.lower().strip(" ?.").split())
    saved = {}
    if (not PLAN.search(q) and
            (re.fullmatch(r"(?:what about |how about |and )?(?:over|in|within|across) (?:the )?(?:next )?(?:\d+|two|three|six|twelve) months?", q)
             or re.fullmatch(r"(?:what about|how about|instead|and) (?:\u20b9|rs\.?|inr)?\s*\d[\d,.]*(?:k|%| lakh)?(?: next month)?", q))):
        saved = previous(user, thread, field="goal") or {}
        if not saved:
            return ASK, {}
    elif not (COACH.search(q) or PLAN.search(q) and (
            re.search(r"\d|next month|\b(?:goal|target)\b", q))):
        return None
    if re.search(r"\b(?:did|was|were|saved|last|previous|yesterday|history|ago)\b", q):
        return None
    if re.search(r"\b(?:19|20)\d\d[-/]\d|\b(?:in|during|since|from|for) (?:19|20)\d\d\b", q):
        return None
    if re.search(r"\b(?:invest|stocks?|loans?|interest|debt|tax|fund returns?)\b", q):
        return "I can estimate savings from income and expenses. What cash amount should I model?", {}
    target = parse(q, saved)
    if isinstance(target, str):
        return target, {}
    months, kind, value = target["months"], target["kind"], Decimal(target["value"])
    first = today.replace(day=1)
    end = first - timedelta(days=1)
    start = end.replace(day=1)
    income, spend = read_month(user, start, end)
    partial = False
    if not income["credits"] or not spend["count"]:
        current = read_month(user, first, today)
        if (current[0]["credits"] and current[1]["count"]) or not (income["credits"] or spend["count"]):
            income, spend = current
            start, end, partial = first, today, True
    meta = {"source":"Transactions", "period":spend["period"], "goal":target}
    lines = [f"{start} to {end}"]
    if not income["credits"] or not spend["count"]:
        missing = "income and expenses" if not (income["credits"] or spend["count"]) else (
            "income" if not income["credits"] else "expenses")
        lines.append(f"I need recorded {missing} in the same month to estimate a plan. "
                     "Add the missing entries for last month or this month and ask again.")
        return "\n".join(lines), meta
    earned, spent = Decimal(income["income"]), Decimal(spend["spend"])
    net = earned - spent
    upcoming = first + timedelta(days=monthrange(first.year, first.month)[1])
    if partial:
        lines.append("Only partial current-month figures are available. This illustration repeats them without extrapolation.")
    lines.append(f"Recorded income: {cash(earned)}\nExpenses: {cash(spent)}")
    lines.append(f"{'Surplus' if net >= 0 else 'Shortfall'}: {cash(abs(net))}")
    monthly = (value / months).quantize(CENT, rounding=ROUND_CEILING)
    if kind in ("rate", "cut_rate"):
        monthly = ((earned if kind == "rate" else spent) * value / 100).quantize(CENT, rounding=ROUND_HALF_UP)
    if kind in ("cut", "cut_rate"):
        if monthly > spent:
            return "\n".join(lines + ["That cut exceeds all recorded expenses. Try a smaller amount."]), meta
        monthly += net
    elif kind == "extra":
        monthly += max(net, Decimal(0))
    elif kind == "review":
        monthly = max(net, Decimal(0))
    cap = earned - monthly
    gap = monthly - net
    lines.append(f"Starting {upcoming:%B %Y}, assuming income and expenses repeat:")
    if months > 1:
        lines.append(f"{cash(value)} over {months} months requires {cash((value/months).quantize(CENT, rounding=ROUND_CEILING))} per month, rounded up.")
    if kind == "review":
        lines.append(f"At the same pace, you could set aside {cash(monthly)} next month." if net > 0
                     else f"Break even first. The gap is {cash(abs(net))}.")
    else:
        lines.append(f"Monthly savings target: {cash(monthly)}" if monthly >= 0 else
                     f"Even after that cut, the monthly shortfall would be {cash(-monthly)}.")
    if cap < 0:
        lines.append(f"The target exceeds income by {cash(-cap)} even before expenses. Try a longer timeline or lower target.")
        return "\n".join(lines), meta
    lines.append(f"Monthly spending limit: {cash(cap)}")
    if coach:
        advice = coach(spend, income, goal=target, gap=gap, target=monthly, intent="plan")
        if advice:
            if gap > 0:
                lines.append(f"Monthly improvement needed: {cash(gap)}")
            elif kind != "review":
                lines.append(f"Recorded cash flow covers the goal with {cash(-gap)} to spare.")
            return "\n".join(lines + [advice]), meta
    if gap <= 0 and kind != "review":
        lines.append(f"Recorded cash flow covers the goal with {cash(-gap)} to spare. "
                     "Set aside the target when income arrives and check spending halfway through the month.")
        return "\n".join(lines), meta
    if gap > 0:
        lines.append(f"Monthly improvement needed: {cash(gap)}")
    flexible = sorted([(key.casefold(), Decimal(amount)) for key, amount in spend["categories"].items()
                       if key.casefold() in REVIEW and Decimal(amount) > 0], key=lambda item: -item[1])
    remaining = gap
    for label, amount in flexible:
        cut = (amount * Decimal("0.20")).quantize(CENT, rounding=ROUND_HALF_UP)
        if gap > 0:
            cut = min(remaining, cut)
        if cut <= 0:
            continue
        if remaining == gap:
            lines.append("Example limits if these purchases are optional (up to 20% less):")
        lines.append(f"{label.title()}: {cash(amount)} to {cash(amount-cut)} (free up {cash(cut)})")
        remaining -= cut
    if remaining > 0:
        lines.append(f"Still needed each month: {cash(remaining)}. Consider more income, a smaller goal or more time. Keep essential bills covered.")
    elif gap > 0:
        lines.append("These example cuts close the gap if other costs stay unchanged. Review progress halfway through the month.")
    elif remaining < 0:
        lines.append(f"With these changes, potential monthly savings would be {cash(net-remaining)}.")
    else:
        lines.append("I found no clear expense to trim. Keep essential costs covered and check upcoming bills before raising the target.")
    return "\n".join(lines), meta
