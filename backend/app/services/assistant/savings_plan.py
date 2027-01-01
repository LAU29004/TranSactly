"""Read-only savings scenarios built from the active ledger, without a model call."""
from decimal import Decimal, ROUND_HALF_UP
import re

from app.services.finance_scope import mode
from app.services.financial.engine import Filters, SPENDING
from app.utils import telemetry
from .offline import bounds, DATE_HELP, MONTH
from .tool_schemas import Dates, Spend, TZ
from .tools import execute, financial_result

GUIDANCE = re.compile(
    r"\b(?:(?:increase|improve|boost|grow|raise|maximi[sz]e|build)\s+(?:(?:my|our|monthly|personal|the)\s+)*savings?"
    r"|sav(?:e|ing) (?:more|extra|better)|(?:how|ways|tips|help|want|need)\b.{0,36}\bsave(?: money)?"
    r"|(?:saving|savings|money saving) (?:plan|tips|advice|strategy|ideas)"
    r"|(?:reduce|cut(?: down)?|lower|decrease|trim) (?:my |our )?(?:monthly )?(?:spending|expenses|costs)"
    r"|spend less|where can i cut back)\b"
)
REVIEW = {"dining", "restaurant", "entertainment", "shopping", "subscriptions"}
CENT = Decimal("0.01")


def savings_plan(principal, question, today):
    q = " ".join(question.casefold().split())
    if mode.get() not in ("manual", "demo") or not GUIDANCE.search(q):
        return None
    if re.search(r"\bhow (?:much|many)\b|\b(?:did|have) (?:i|we) save\b", q) and not re.search(
            r"\b(?:save more|increase|improve|boost)\b", q):
        return None
    if re.search(r"\b(?:investment|invest|stocks?|loans?|interest rates?|tax|debt)\b", q):
        return "I can model changes to recorded expenses. Which spending category should I review?", {}
    if re.search(r"(?:\u20b9|\binr\b|\brs\.? |%|\bsave \d)", q):
        return "I can illustrate a spending change from your records. For a specific target, please ask for your current savings and category totals first.", {}
    categories = set(re.findall("[a-z]+", q)) & SPENDING
    if len(categories) > 1:
        return "Which one spending category would you like to review first?", {}
    focus = next(iter(categories), None)
    explicit = re.search(rf"\b(?:{MONTH}|today|yesterday|week|month|quarter|year|days?|overall|all time|all history|\d+)\b", q)
    try:
        window = bounds(q, today)
        if window:
            start, end = window
            if end > today:
                return "Please choose a completed period or this month so far.", {}
            dates = dict(start_date=start.isoformat(), end_date=end.isoformat())
            args = (Dates(**dates), Spend(**dates))
    except (ValueError, OverflowError):
        return DATE_HELP, {}

    def read(name, index):
        with telemetry.tool(name):
            if window:
                return execute(principal, name, args[index])
            return financial_result(principal, name, Filters(),
                                    {"period": {"scope": "all_history", "timezone": TZ}}, 5, False)

    spend = read("get_spend", 1)
    using_previous = False
    if window and not explicit and not spend["count"]:
        # When a new month has just begun, prefer a real prior period over an empty example.
        a, b = bounds("last month", today)
        prior = dict(start_date=a.isoformat(), end_date=b.isoformat())
        with telemetry.tool("get_spend"):
            previous = execute(principal, "get_spend", Spend(**prior))
        if previous["count"]:
            start, end = a, b
            args = (Dates(**prior), Spend(**prior))
            spend = previous
            using_previous = True
    metric = "save more" + (" on " + focus if focus else "")
    meta = {"source": "Transactions", "period": spend["period"]}
    if not using_previous:
        meta["filters"] = {"metric": metric}
    lines = [f"{start} to {end}" if window else "All recorded dates"]
    if using_previous:
        lines.append("No expenses recorded this month yet. This example uses last month.")
    if not spend["count"]:
        lines.append("No expenses recorded for this period. Add expenses or try another period so I can show where you could save.")
        return "\n".join(lines), meta
    income = read("get_income", 0)
    spent = Decimal(spend["spend"])
    net = None
    if income["credits"]:
        earned = Decimal(income["income"])
        net = earned - spent
        lines.append(f"Income: \u20b9{earned:,.2f}\nSpending: \u20b9{spent:,.2f}")
        lines.append(f"{'Savings' if net >= 0 else 'Shortfall'}: \u20b9{abs(net):,.2f}")
    else:
        lines.append(f"Spending: \u20b9{spent:,.2f}")
        lines.append("No income recorded. Add your income to calculate savings.")
    amounts = {k.casefold(): Decimal(v) for k,v in spend["categories"].items()
               if k.casefold() in SPENDING and Decimal(v) > 0}
    candidates = sorted((k for k in amounts if k in REVIEW and (not focus or focus == k)),
                        key=lambda k: (-amounts[k], k))[:2]
    if not candidates:
        if focus and focus not in amounts:
            lines.append(f"No {focus} expenses found for this period.")
        elif amounts:
            label = focus or max(amounts, key=amounts.get)
            lines.append(f"Review {label} (\u20b9{amounts[label]:,.2f}) for optional purchases. "
                         "Keep essential costs separate before setting a lower limit.")
        else:
            lines.append("Categorize your purchases so I can identify spending to review.")
        return "\n".join(lines), meta
    lines.append("What if you spent 10% less on these categories over a similar period?")
    delta = Decimal(0)
    for label in candidates:
        amount = amounts[label]
        cut = (amount / 10).quantize(CENT, rounding=ROUND_HALF_UP)
        delta += cut
        lines.append(f"{label.title()}: \u20b9{amount:,.2f} to \u20b9{amount-cut:,.2f} (save \u20b9{cut:,.2f})")
    if net is not None:
        projected = net + delta
        lines.append(f"With other amounts unchanged, your estimated "
                     f"{'savings' if projected >= 0 else 'shortfall'} would be \u20b9{abs(projected):,.2f}.")
    else:
        lines.append(f"Potential spending reduction: \u20b9{delta:,.2f}")
    lines.append("Review recurring charges and keep only the services you use." if candidates[0] == "subscriptions"
                 else f"Review your {candidates[0]} purchases and set a category limit for the next period.")
    return "\n".join(lines), meta
