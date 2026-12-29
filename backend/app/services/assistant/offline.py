"""Deterministic finance answers using the same account-scoped tools as live chat."""
from calendar import monthrange
from datetime import date, datetime
from decimal import Decimal
import re

from app.config.settings import settings
from app.services.finance_scope import storage_zone
from app.utils import telemetry
from app.services.financial.engine import Filters, SPENDING
from app.services.financial.periods import DAY
from .tool_schemas import Dates, Empty, Merchants, Spend, TZ
from .tools import add_savings, execute, financial_result

HELP = ("Which financial figure would you like? I can show spending by category, income, "
        "savings, top merchants, subscriptions or unusual spending.")
DATE_HELP = "Please specify a valid period, for example last month or two YYYY-MM-DD dates."
MONTH = r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"


def intent(text):
    q = text.lower()
    if re.search(r"\b(subscriptions?|recurring|renewals?)\b", q):
        return "subscriptions"
    if re.search(r"anomal|unusual|suspicious|fraud|spike", q):
        return "anomaly"
    if re.search(r"\b(merchants?|vendors?|stores?|shops?)\b", q):
        return "merchant"
    if re.search(r"\b(save[ds]?|savings?|overview|financial health|income (?:vs|minus|and) expenses)\b", q):
        return "savings"
    if re.search(r"\b(income|earned|earn|earnings|salary|credits?|paychecks?)\b", q):
        return "income"
    if re.search(r"\b(spend(?:ing)?|spent|expenses?|costs?|categor(?:y|ies)|money going|expenditure)\b", q):
        return "spending"
    return "unknown"


def bounds(q, today):
    """Return inclusive calendar dates, or None for explicit all-history requests."""
    if re.search(r"\ball (?:time|history)|ever since|overall\b", q):
        return None
    # In "12 February through 3 March 2026", the year applies to both dates.
    q = re.sub(rf"\b(\d{{1,2}} {MONTH}) (to|through|and) (\d{{1,2}} {MONTH}) (\d{{4}})\b",
               r"\1 \4 \2 \3 \4", q)
    dates = re.findall(rf"\b(?:\d{{4}}-\d{{2}}-\d{{2}}|\d{{1,2}} {MONTH} \d{{4}}|{MONTH} \d{{1,2}},? \d{{4}})\b", q)
    if dates:
        if len(dates) > 2:
            raise ValueError
        parsed = []
        for value in dates:
            for fmt in ("%Y-%m-%d", "%d %B %Y", "%d %b %Y", "%B %d %Y", "%b %d %Y"):
                try:
                    parsed.append(datetime.strptime(value.replace(",", ""), fmt).date())
                    break
                except ValueError:
                    continue
            else:
                raise ValueError
        return parsed[0], today if len(parsed) == 1 and "since" in q else parsed[-1]
    rolling = re.search(r"\b(?:last|past) (\d+|seven|thirty) days?\b", q)
    if rolling:
        n = rolling[1]
        count = int(n) if n.isdigit() else {"seven": 7, "thirty": 30}[n]
        return today - (count - 1) * DAY, today
    if re.search(r"\d+[/\-]\d+|\b(?:between|from|until|through)\b", q):
        raise ValueError
    month = re.search(rf"\b({MONTH})(?: (\d{{4}}))?\b", q)
    if month:
        m = datetime.strptime(month[1][:3], "%b").month
        y = int(month[2]) if month[2] else today.year - int(m > today.month)
        return date(y, m, 1), date(y, m, monthrange(y, m)[1])
    year = re.search(r"\b(\d{4})\b", q)
    if year:
        return date(int(year[1]), 1, 1), date(int(year[1]), 12, 31)
    if "yesterday" in q:
        return today - DAY, today - DAY
    if "today" in q:
        return today, today
    if re.search(r"\b(?:last|previous) (?:calendar )?(?:week|month|quarter|year)\b", q):
        if "week" in q:
            end = today - (today.weekday() + 1) * DAY
            return end - 6 * DAY, end
        months = 12 if "year" in q else 3 if "quarter" in q else 1
        end = today.replace(day=1, month=1 + (today.month - 1) // months * months) - DAY
        return end.replace(day=1, month=end.month - months + 1), end
    if re.search(r"\b(?:past|previous|last|since|between|from|next|ago|until|through)\b|\d+[/\-]\d+", q):
        raise ValueError
    if "year" in q:
        return today.replace(month=1, day=1), today
    if "week" in q:
        return today - today.weekday() * DAY, today
    if "quarter" in q:
        return today.replace(month=1 + (today.month - 1) // 3 * 3, day=1), today
    if "month" not in q and not (storage_zone.get() or settings.TRANSACTION_STORAGE_TIMEZONE):
        return None
    return today.replace(day=1), today


def local_answer(principal, question, results, today):
    q = question.lower()
    kind = intent(q)
    if kind == "unknown":
        return HELP
    if kind == "subscriptions":
        with telemetry.tool("get_subscriptions"):
            row = execute(principal, "get_subscriptions", Empty())
        results.append(row)
        names = ", ".join(s["name"] for s in row["subscriptions"])
        return (f"Across all available history, {row['count']} recurring payments total "
                f"₹{row['monthlyTotal']:.2f} per month." + (f" {names}." if names else ""))

    try:
        window = bounds(q, today)
        match = re.search(r"\btop\s+(-?\d+)", q)
        limit = int(match[1]) if match else 5
        if not 1 <= limit <= 20:
            telemetry.invalid("INVALID_LIMIT")
            return "Please choose between 1 and 20 merchants."
        if window:
            start, end = window
            dates = dict(start_date=start.isoformat(), end_date=end.isoformat())
            with telemetry.timed("tool_validation"):
                Dates(**dates)
            label = f"{start} to {end}"
        else:
            label = "All available history"
    except (ValueError, OverflowError):
        telemetry.invalid("INVALID_DATE_RANGE")
        return DATE_HELP

    def run(name, schema, **params):
        if window:
            with telemetry.timed("tool_validation"):
                args = schema(**dates, **params)
        with telemetry.tool(name):
            if window:
                row = execute(principal, name, args, check_anomaly=kind == "anomaly")
            else:
                row = financial_result(principal, name, Filters(category=params.get("category")),
                                       {"period": {"scope": "all_history", "timezone": TZ}},
                                       limit, kind == "anomaly")
        add_savings(row, results)
        results.append(row)
        return row

    if kind == "merchant":
        rows = run("get_top_merchants", Merchants, limit=limit)["merchants"]
        return label + "\n" + ("\n".join(f"{r['name']}: ₹{r['amount']}" for r in rows)
                               or "No matching expenses.")
    if kind in ("income", "savings"):
        income = run("get_income", Dates)
        if kind == "income":
            return f"{label} · Income: ₹{income['income']} across {income['credits']} credits."
        row = run("get_spend", Spend)
        text = f"{label} · Savings: ₹{row['savings']}"
        if "rate" in q and Decimal(income["income"]):
            text += f" ({Decimal(row['savings']) * 100 / Decimal(income['income']):.1f}% of income)"
        return text
    matches = set(re.findall(r"[a-z]+", q)) & SPENDING
    if len(matches) > 1:
        telemetry.invalid("INVALID_CATEGORY")
        return "Please specify one spending category at a time."
    category = next(iter(matches)).title() if matches else None
    row = run("get_spend", Spend, category=category)
    if kind == "anomaly":
        alert = row.get("anomaly")
        if alert:
            return f"{label} · {alert['merchant']} at ₹{alert['amount']:.2f} exceeded three times your average expense."
        return f"{label} · No expense exceeded three times your average."
    text = f"{label} · Total {category or 'spending'}: ₹{row['spend']}."
    if not category and row["categories"]:
        groups = sorted(row["categories"].items(), key=lambda pair: -Decimal(pair[1]))
        text += "\n" + "\n".join(f"{k}: ₹{v}" for k, v in groups)
        if "reduce" in q or "cut" in q:
            text += f"\nStart with {groups[0][0]}, your largest category. Review its recurring costs first."
    return text
