from calendar import monthrange
from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

Percent = Annotated[int, Field(ge=1, le=100)]
Hour = Annotated[int, Field(ge=0, le=23)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Rules(Strict):
    enabled: bool = True
    consumed: list[Percent] = Field(default_factory=lambda: [50, 80, 100], max_length=10)
    remaining: list[Annotated[int, Field(ge=0, le=99)]] = Field(default_factory=list, max_length=10)
    daysBefore: list[Annotated[int, Field(ge=0, le=3650)]] = Field(default_factory=lambda:[3], max_length=10)
    monthlyDay: int = Field(default=0, ge=0, le=31)
    completed: bool = True
    exceeded: bool = True


class Options(Strict):
    budgets: bool = True
    insights: bool = True
    aiHighlights: bool = False
    savings: bool = True
    subscriptions: bool = True
    unusual: bool = True
    weekly: bool = True
    monthly: bool = True
    daily: bool = False
    hideAmounts: bool = True
    quietStart: Hour = 22
    quietEnd: Hour = 8
    reminderHour: Hour = 19
    savingsTarget: float = Field(default=0, ge=0, le=99999999)
    rules: dict[str, Rules] = Field(default_factory=dict, max_length=250)


def quiet(options, hour):
    start, end = options.quietStart, options.quietEnd
    return start <= hour < end if start < end else (hour >= start or hour < end) if start > end else False


def budget_events(row, rules, day):
    plan = row["budget"]
    start, end = date.fromisoformat(plan["startDate"]), date.fromisoformat(plan["endDate"])
    if not rules.enabled or day < start:
        return
    used = Decimal(str(row["totalSpent"]))
    total = Decimal(str(plan["totalAmount"]))
    if total <= 0:
        return
    balance = total - used
    detail = f"{plan['name']} | INR {abs(balance):,.2f} {'remaining' if balance >= 0 else 'over budget'}."
    if day > end:
        if rules.completed and (day-end).days == 1:
            yield "done", "Budget period ended", detail
        return
    # Equivalent consumed and remaining thresholds share one event. A large
    # purchase crossing several thresholds gets one alert, at the highest.
    levels = {x: f"{x}% consumed" for x in rules.consumed}
    levels.update({100-x: f"{x}% or less remaining" for x in rules.remaining})
    crossed = [x for x in levels if used*100 >= total*x]
    if balance < 0 and rules.exceeded:
        yield "over", "Budget exceeded", detail
    elif crossed:
        level = max(crossed)
        yield f"level:{level}", "Budget alert | " + levels[level], detail
    days = (end-day).days
    if days in rules.daysBefore:
        yield f"end:{days}", ("Budget ends today" if not days else f"Budget ends in {days} day{'s' if days != 1 else ''}"), detail
    if rules.monthlyDay and day.day == min(rules.monthlyDay, monthrange(day.year, day.month)[1]):
        yield f"month:{day:%Y-%m}", "Monthly budget check-in", detail
