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
    r"|(?:save on|cut back on|reduce|lower) (?:my )?(?:groceries|grocery bills?|food costs?)"
    r"|(?:analy[sz]e|review|understand|explain) (?:my )?(?:spending|expenses|finances)"
    r"|spending (?:patterns?|habits)|(?:financial|budgeting|saving) (?:advice|coaching)|where (?:can|could) i save"
    r"|spend less|where can i cut back|what (?:expenses |costs )?can i cut)\b"
)
REVIEW = {"dining", "restaurant", "entertainment", "shopping", "subscriptions"}
CENT = Decimal("0.01")


def savings_plan(principal, question, today, coach=None):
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
    if "grocery" in categories:
        categories.discard("grocery")
        categories.add("groceries")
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
    no_current_expenses = not spend["count"]
    # A few essentials early in the month are not evidence of avoidable spending.
    def has_reviewable(row):
        return any(k.casefold() in REVIEW and Decimal(v) > 0 for k, v in row["categories"].items())

    if window and not explicit and (no_current_expenses or (not focus and not has_reviewable(spend))):
        # When a new month has just begun, prefer a real prior period over an empty example.
        a, b = bounds("last month", today)
        prior = dict(start_date=a.isoformat(), end_date=b.isoformat())
        with telemetry.tool("get_spend"):
            previous = execute(principal, "get_spend", Spend(**prior))
        if previous["count"] and (no_current_expenses or has_reviewable(previous)):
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
        lines.append("No expenses recorded this month yet. This example uses last month." if no_current_expenses else
                     "I found no clear spending to trim this month. This example uses last month only.")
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
    if coach:
        intent = "patterns" if re.search(r"pattern|habit|review|analy[sz]e", q) else "save"
        advice = coach(spend, income, focus=focus, intent=intent)
        if advice:
            return "\n".join(lines + [advice]), meta
    amounts = {}
    for key, value in spend["categories"].items():
        label = key.casefold()
        if label == "grocery":
            label = "groceries"
        if label in SPENDING and Decimal(value) > 0:
            amounts[label] = amounts.get(label, Decimal(0)) + Decimal(value)
    candidates = sorted((k for k in amounts if k in REVIEW and (not focus or focus == k)),
                        key=lambda k: (-amounts[k], k))[:2]
    if not candidates:
        if focus and focus not in amounts:
            lines.append(f"No {focus} expenses found for this period.")
        elif focus == "groceries" or (not focus and "groceries" in amounts):
            lines.append(f"I've kept \u20b9{amounts['groceries']:,.2f} for groceries in full. Food is an essential expense.")
            if focus:
                lines.append("If you want to lower the bill, compare unit prices for the same staples and plan meals around what you already have.")
        elif focus:
            lines.append(f"I've kept your {focus} spending unchanged. The category alone can't tell me what you can do without.")
        elif not amounts:
            lines.append("The purchases aren't categorized clearly enough to suggest a cut.")
        if not focus:
            lines.append("I don't see a clear expense to cut in these records.")
            if net is not None and net > 0:
                lines.append(f"Of the \u20b9{net:,.2f} left so far, how much is already committed to upcoming bills?")
            elif net is not None and net < 0:
                lines.append("Check whether all income is recorded before adjusting your savings target.")
            else:
                lines.append("Try 'Show my subscriptions' to check for unused services, or ask about a longer period.")
        return "\n".join(lines), meta
    lines.append("If these purchases include extras you can skip, here's what spending 10% less would look like:")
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
    lines.append({
        "subscriptions": "Check which renewals you still use before changing any service.",
        "shopping": "Separate household necessities from purchases you could postpone before choosing a limit.",
        "entertainment": "Check for unused passes or overlapping memberships before setting a limit.",
    }.get(candidates[0], "Consider only dining purchases you could comfortably skip. Keep your regular meals covered."))
    return "\n".join(lines), meta
