"""The same models describe the Groq interface and validate untrusted calls."""
import json
import re
from datetime import date

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator
from app.utils import telemetry

from app.config.settings import settings
from app.services.financial.engine import SPENDING
from app.services.financial.periods import DAY, resolve

TZ = "Asia/Kolkata"


class Empty(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Dates(Empty):
    start_date: date
    end_date: date

    @field_validator("start_date", "end_date", mode="before")
    @classmethod
    def iso_date(cls, value):
        if not isinstance(value, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
            raise ValueError("Expected YYYY-MM-DD")
        return date.fromisoformat(value)

    @model_validator(mode="after")
    def check_range(self):
        if not 0 <= (self.end_date - self.start_date).days < settings.MAX_RANGE_DAYS:
            raise ValueError("Invalid date range")
        if self.start_date == date.min or self.end_date == date.max:
            raise ValueError("Date outside supported boundaries")
        return self

    def period(self):
        return resolve("custom", tz=TZ, start=self.start_date, end=self.end_date + DAY)


class Spend(Dates):
    category: str | None = Field(default=None, max_length=32,
                                 description="Omit for all spending. Options: " + ", ".join(sorted(SPENDING)))

    @field_validator("category")
    @classmethod
    def supported(cls, value):
        if value is None:
            return None
        if value.lower() not in SPENDING:
            raise ValueError("Unsupported category")
        return value.title()


class Merchants(Dates):
    limit: int = Field(ge=1, le=20)


SPECS = {
    "get_spend": (Spend, "Expenses and category breakdown for inclusive dates."),
    "get_income": (Dates, "Recognised income for inclusive dates."),
    "get_top_merchants": (Merchants, "Largest merchants by spend for inclusive dates."),
    "get_subscriptions": (Empty, "Detected recurring payments across all available history."),
}
TOOLS = [
    {"type": "function", "function": {
        "name": name, "description": description, "parameters": schema.model_json_schema(),
    }}
    for name, (schema, description) in SPECS.items()
]


def unique_fields(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError("Duplicate argument")
    return obj


@telemetry.timed("tool_validation")
def validate(name, raw):
    if not isinstance(name, str) or name not in SPECS:
        telemetry.invalid("UNKNOWN_TOOL")
        raise ValueError("Invalid call")
    if not isinstance(raw, str) or len(raw) > 1024:
        telemetry.invalid("INVALID_TOOL_ARGUMENTS")
        raise ValueError("Invalid call")
    try:
        return SPECS[name][0].model_validate(json.loads(raw, object_pairs_hook=unique_fields))
    except ValidationError as exc:
        codes = set()
        for issue in exc.errors(include_input=False, include_context=False):
            field = issue["loc"][0] if issue["loc"] else None
            code = {"limit": "INVALID_LIMIT", "category": "INVALID_CATEGORY",
                    "start_date": "INVALID_DATE_RANGE", "end_date": "INVALID_DATE_RANGE"
                    }.get(field, "INVALID_TOOL_ARGUMENTS")
            if issue["type"] == "extra_forbidden":
                code = "UNEXPECTED_ARGUMENT"
            elif not issue["loc"] and issue["type"] == "value_error":
                code = "INVALID_DATE_RANGE"
            codes.add(code)
        for code in sorted(codes):
            telemetry.invalid(code)
        raise
    except (ValueError, RecursionError):
        telemetry.invalid("INVALID_TOOL_ARGUMENTS")
        raise
