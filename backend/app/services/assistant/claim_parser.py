"""Conservative extraction of financial figures and inclusive civil periods."""
from dataclasses import dataclass
from decimal import Decimal
import re

from .offline import MONTH, bounds


class Unverified(ValueError):
    def __init__(self, reason):
        self.reason = reason
        super().__init__(reason)


@dataclass(frozen=True)
class Figure:
    value: Decimal
    percent: bool
    places: int


# Consume the entire digit/grouping sequence before validating it.
GROUPED = re.compile(r"(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?")
CURRENCY = r"(?:₹|(?<![a-z])INR(?![a-z])|(?<![a-z])Rs(?![a-z])\.?|\brupees?\b)"
PERCENT = r"(?:%|\bper\s*cent\b)"
FIGURE = re.compile(
    rf"(?P<sign>[-+]?)((?P<prefix>{CURRENCY})\s*(?P<inner>[-+]?)\s*)?"
    r"(?P<num>\d+(?:[,.]\d+)*)"
    r"(?:\s*(?P<scale>lakhs?|lacs?|crores?)\b)?"
    rf"(?:\s*(?P<suffix>{CURRENCY}|{PERCENT}))?", re.I)
DAY_LABEL = rf"(?:\d{{4}}-\d{{2}}-\d{{2}}|\d{{1,2}} {MONTH} \d{{4}}|{MONTH} \d{{1,2}},? \d{{4}})"
PERIOD = re.compile(
    rf"\b(?:{DAY_LABEL}(?:\s*(?:to|through|and|[-–—])\s*{DAY_LABEL})?"
    rf"|{MONTH}(?: \d{{4}})?|(?:in|during|for|year) \d{{4}}"
    r"|(?:last|past) (?:\d+|seven|thirty) days?(?: including today)?"
    r"|(?:this|current|last|previous) (?:calendar )?(?:week|month|quarter|year)"
    r"|today|yesterday|(?:week|month|year)[ -]to[ -]date|all (?:available )?history|all time)\b", re.I)


def clauses(text):
    clean = text.lower().replace("−", "-").replace("**", "").replace(chr(96), "")
    clean = re.sub(rf"({MONTH} \d{{1,2}}), (\d{{4}})", r"\1 \2", clean)
    clean = re.sub(r"\brs\.", "rs", clean)
    clean = re.sub(r"(?m)^\s*(?:[-*•] |\d+[.)] (?=[a-z]))", "", clean)
    clean = re.sub(r"(?m)^([a-z][a-z .&_-]{0,63}):[ \t]*\n(?=[₹\d+-])", r"\1: ", clean)
    return [s.strip() for s in re.split(r"[\n;!?]+|\.(?=\s|$)|,\s+|\s+(?:and|while|but)\s+", clean)
            if s.strip()]


def extract_period(text, today):
    text = re.sub(r"\b(?:mtd|month to date)\b", "this month", text)
    text = re.sub(r"\b(?:ytd|year to date)\b", "this year", text)
    matches = list(PERIOD.finditer(text))
    if not matches:
        return text, None
    if len(matches) != 1:
        raise Unverified("PERIOD_MISMATCH")
    match = matches[0]
    label = match[0]
    if label.startswith("all "):
        key = ("all_history",)
    else:
        try:
            window = bounds(label.replace("-to-date", " to date"), today)
            if not window or window[0] > window[1]:
                raise Unverified("PERIOD_MISMATCH")
            key = tuple(d.isoformat() for d in window)
        except (ValueError, OverflowError):
            raise Unverified("PERIOD_MISMATCH") from None
    remaining = text[:match.start()] + " " + text[match.end():]
    if re.search(r"\b(?:last|yesterday|tomorrow|previous|next|past|ago)\b", remaining):
        raise Unverified("PERIOD_MISMATCH")
    return remaining, key


def extract_figures(text):
    figures = []

    def take(match):
        n = match["num"]
        pct = bool(match["suffix"] and re.fullmatch(PERCENT, match["suffix"], re.I))
        if (len(n) > 40 or not GROUPED.fullmatch(n) or (match["sign"] and match["inner"])
                or (pct and (match["prefix"] or match["scale"]))):
            raise Unverified("AMBIGUOUS_CLAIM")
        value = Decimal(n.replace(",", ""))
        places = max(0, -value.as_tuple().exponent)
        if match["scale"]:
            exponent = 7 if match["scale"].lower().startswith("crore") else 5
            value = value.scaleb(exponent)
            places -= exponent
        if "-" in (match["inner"], match["sign"]):
            value = -value
        figures.append(Figure(value, pct, places))
        return " "

    text = re.sub(r"(?<![\d.,₹])\b\d+\s+(?=(?:credits?|recurring payments?|transactions?|merchants?)\b)",
                  " ", text)
    remaining = FIGURE.sub(take, text)
    if re.search(rf"{CURRENCY}|{PERCENT}|[$€£]|\b(?:lakhs?|crores?)\b", remaining, re.I):
        raise Unverified("AMBIGUOUS_CLAIM")
    return remaining.strip(), figures
