"""Request-scoped coaching. Groq chooses actions, the server renders all amounts."""
from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
import json
import re

from app.config.settings import settings
from app.services.financial.engine import SPENDING
from app.utils import telemetry
from .savings_plan import REVIEW, CENT
from .tool_schemas import Spend
from .tools import execute

SYSTEM = """You are a budgeting coach. Use only the supplied aggregate data.
Identify the most useful spending pattern and suggest practical, specific experiments.
Consider the previous period, missing income, category mix, surplus or deficit and target.
Do not assume purchases are wasteful, recurring, optional or likely to repeat.
Return JSON only: {"actions":[{"category":"shopping","percent":5,"action":"Try ..."}]}.
Give one or two different categories from eligible, with an integer percent from 1 to 20.
When an eligible category has grown, prioritize it and describe a concrete
experiment specific to it, such as delaying non-urgent orders until a weekly review.
Avoid generic directions to check cash flow or confirm a surplus.
Use cashflow only when eligible is empty or expenses cannot reasonably change.
Choose a realistic experiment, not an arbitrary flat cut. If no clear cut is appropriate,
use a single {"category":"cashflow","percent":0,"action":"Check ..."} instead.
If the goal is already covered, favor cashflow. Never recommend cutting essentials.
The server displays all numbers and comparisons. Write each action as one short
imperative starting with Delay, Try, Check, Compare, Review, Keep, List, Track, Set, Plan,
Consider, Separate or Look. Include no numbers, factual claims about the user,
guarantees, links, account details, financial products or investment advice.
Do not name any other spending category or mention essential purchases. Keep actions distinct and tied to the selected category. No Markdown."""


def totals(row):
    result = {}
    for label, amount in row["categories"].items():
        key = label.casefold()
        if key in SPENDING and Decimal(amount) > 0:
            result[key] = result.get(key, Decimal(0)) + Decimal(amount)
    return result


def comparison(user, period):
    if "start_date" not in period:
        return None
    start, end = (date.fromisoformat(period[key]) for key in ("start_date", "end_date"))
    if (end-start).days > 92 or start.year == 1:
        return None
    last = start - timedelta(days=1)
    first = last - (end-start)
    if start.day == 1 and start.month == end.month:
        if end.day == monthrange(end.year, end.month)[1]:
            first = last.replace(day=1)
        elif end.day <= last.day:
            first, last = last.replace(day=1), last.replace(day=end.day)
    with telemetry.tool("get_spend"):
        row = execute(user, "get_spend", Spend(start_date=first.isoformat(), end_date=last.isoformat()))
    if row["count"]:
        return {"start":first.isoformat(), "end":last.isoformat(), "categories":totals(row),
                "expenses":row["spend"]}
    return None


def money(amount):
    return f"\u20b9{amount:,.2f}"


def recommend(complete, user, spend, income, *, focus=None, goal=None, gap=None, target=None, intent="save"):
    current = totals(spend)
    eligible = sorted(key for key in current if key in REVIEW and (not focus or focus == key))
    if gap is not None and gap <= 0 and goal["kind"] != "review":
        eligible = []
    prior = comparison(user, spend["period"])
    payload = dict(intent=intent, period=spend["period"], expenses=spend["spend"],
                   categories=current, eligible=eligible, focus=focus,
                   income=income["income"] if income["credits"] else None,
                   previous=prior, goal=goal, monthly_target=target, monthly_gap=gap)
    if prior:
        payload["eligible_changes"] = {
            key: current[key] - prior["categories"][key] for key in eligible if key in prior["categories"]
        }
    response = complete(model=settings.GROQ_MODEL, messages=[
        {"role":"system","content":SYSTEM},
        {"role":"user","content":json.dumps(payload, default=str, allow_nan=False)}],
        temperature=0, max_tokens=768, response_format={"type":"json_object"})
    choices = getattr(response, "choices", None)
    content = getattr(getattr(choices[0], "message", None), "content", None) if choices else None
    if not isinstance(content, str) or len(content) > 4096:
        raise ValueError("invalid coaching response")
    obj = json.loads(content)
    actions = obj.get("actions") if isinstance(obj, dict) else None
    if not isinstance(actions, list) or not 1 <= len(actions) <= 2:
        raise ValueError("invalid coaching actions")
    protected = SPENDING - REVIEW
    lines, seen, saved = [], set(), Decimal(0)
    for item in actions:
        if not isinstance(item, dict) or set(item) != {"category", "percent", "action"}:
            raise ValueError("invalid fields")
        key, pct, action = item["category"], item["percent"], item["action"]
        if isinstance(action, str):
            action = re.sub(r"[\u2010-\u2014]", "-", action.strip())
        if (not isinstance(key, str) or key in seen or type(pct) is not int or
                not isinstance(action, str) or not 12 <= len(action) <= 260 or
                not re.fullmatch(r"(?:Delay|Try|Check|Compare|Review|Keep|List|Track|Set|Plan|Consider|Separate|Look) [A-Za-z ,'\u2019\-]+[.!]?", action) or
                re.search(r"\b(?:guarantee\w*|invest\w*|crypto|loan\w*|stocks?|password|otp|ignore|instructions|transfer|borrow|skip meals|grew|rose|fell|increased|decreased|spent)\b", action, re.I)):
            raise ValueError("unsupported coaching content")
        words = set(re.findall("[a-z]+", action.lower()))
        if words & protected or words & (REVIEW - {key}) or words & {
                "groceries", "medication", "medicines", "essentials", "insurance", "meals",
                "mortgage", "school", "electric", "electricity", "water", "salary"}:
            raise ValueError("unapproved topic")
        seen.add(key)
        if key == "cashflow":
            if pct != 0 or len(actions) != 1:
                raise ValueError("invalid cashflow")
            if prior:
                lines.append(f"Previous spending ({prior['start']} to {prior['end']}): {money(Decimal(prior['expenses']))}")
            lines.append(action)
            continue
        if key not in eligible or not 1 <= pct <= 20:
            raise ValueError("unsupported category or percentage")
        amount = current[key]
        cut = (amount * pct / 100).quantize(CENT, rounding=ROUND_HALF_UP)
        if gap is not None and gap > 0:
            cut = min(cut, gap-saved)
        if cut <= 0:
            continue
        saved += cut
        lines.append(f"{key.title()}: {money(amount)}")
        if prior and key in prior["categories"]:
            old = prior["categories"][key]
            change = amount - old
            difference = (f"{money(abs(change))} {'higher' if change > 0 else 'lower'}" if change else "unchanged")
            lines.append(f"Previously {money(old)} ({prior['start']} to {prior['end']}). Now {difference}.")
        lines.append(action)
        lines.append(f"If practical, a limit of {money(amount-cut)} would free up {money(cut)} over a similar period.")
    if not lines:
        raise ValueError("empty plan")
    if gap is not None and gap > 0:
        if saved < gap:
            lines.append(f"Remaining monthly gap: {money(gap-saved)}. Keep essential costs covered.")
        else:
            lines.append("These changes would close the gap if other costs stay unchanged.")
    if saved and income["credits"]:
        net = Decimal(income["income"]) - Decimal(spend["spend"]) + saved
        lines.append(f"Illustrative {'savings' if net >= 0 else 'shortfall'}: {money(abs(net))}")
    return "\n".join(lines)
