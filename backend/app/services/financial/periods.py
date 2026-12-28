"""Half-open civil periods. No implicit timezone for legacy storage."""
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

UTC = timezone.utc
DAY = timedelta(days=1)


def zone(name):
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, TypeError, ValueError):
        raise ValueError("Unknown timezone") from None


@dataclass(frozen=True)
class Period:
    start: datetime | None
    end: datetime | None
    timezone: str

    def __post_init__(self):
        zone(self.timezone)
        if self.start is None and self.end is None:
            return
        if any(not isinstance(x, datetime) or x.utcoffset() is None for x in (self.start, self.end)):
            raise ValueError("Expected aware bounds")
        if self.start.astimezone(UTC) >= self.end.astimezone(UTC):
            raise ValueError("Empty or reversed period")


def resolve(name, *, tz="Asia/Kolkata", now=None, start=None, end=None, days=None):
    local = zone(tz)
    clock = datetime.now(UTC) if now is None else now
    if not isinstance(clock, datetime) or clock.utcoffset() is None:
        raise ValueError("Aware clock required")
    today = clock.astimezone(local).date()
    if name != "custom" and (start is not None or end is not None):
        raise ValueError("Unexpected bounds")
    if name != "rolling" and days is not None:
        raise ValueError("Unexpected duration")
    if name == "all":
        return Period(None, None, tz)
    if name == "custom":
        if type(start) is not date or type(end) is not date:
            raise ValueError("Supply start and exclusive end dates")
    elif name == "rolling":
        if type(days) is not int or not 1 <= days <= 36600:
            raise ValueError("Invalid rolling days")
        end = today + DAY
        start = end - days * DAY
    elif name in ("today", "yesterday"):
        start = today if name == "today" else today - DAY
        end = start + DAY
    elif name in ("current_week", "previous_week"):
        start = today - DAY * (today.weekday() + (7 if name == "previous_week" else 0))
        end = start + 7 * DAY
    elif name in ("current_month", "previous_month"):
        first = today.replace(day=1)
        start, end = (((first - DAY).replace(day=1), first) if name == "previous_month"
                      else (first, (first + 32 * DAY).replace(day=1)))
    elif name in ("current_year", "previous_year"):
        year = today.year - int(name == "previous_year")
        start, end = date(year, 1, 1), date(year + 1, 1, 1)
    else:
        raise ValueError("Unsupported period")
    return Period(*(datetime.combine(d, time.min, local).astimezone(UTC)
                    for d in (start, end)), tz)
