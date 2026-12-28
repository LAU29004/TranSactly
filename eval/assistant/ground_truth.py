"""Hand-labelled calendar windows. No imports from backend or assistant tools."""
from collections import Counter
from decimal import Decimal

WINDOWS = {
    "today": ("2026-03-15", "2026-03-15"), "yesterday": ("2026-03-14", "2026-03-14"),
    "mtd": ("2026-03-01", "2026-03-15"), "feb": ("2026-02-01", "2026-02-28"),
    "jan": ("2026-01-01", "2026-01-31"), "ytd": ("2026-01-01", "2026-03-15"),
    "last_year": ("2025-01-01", "2025-12-31"), "week": ("2026-03-09", "2026-03-15"),
    "custom": ("2026-02-12", "2026-03-03"), "old": ("2020-01-01", "2020-12-31"),
    "new_year": ("2025-12-31", "2026-01-01"), "feb_end": ("2026-02-28", "2026-02-28"),
    "first": ("2026-03-01", "2026-03-01"), "last_quarter": ("2025-10-01", "2025-12-31"),
    "last30": ("2026-02-14", "2026-03-15"),
}
TOOLS = {"spend": ["get_spend"], "income": ["get_income"], "ranking": ["get_top_merchants"],
         "recurring": ["get_subscriptions"], "savings": ["get_income", "get_spend"], "clarify": []}


def money(paise):
    return f"{Decimal(paise) / 100:.2f}"


def expected(rows, account, kind, window, category=None, limit=None):
    lo, hi = WINDOWS.get(window, (None, None))
    owned = [r for r in rows if r["account"] == account and
             (lo is None or lo <= r["local"][:10] <= hi)]
    # The fixture has exactly two contractual monthly charges. Do not infer
    # subscriptions using the production recurrence heuristic.
    payments = {"Cloud Music": 19900, "Paper Films": 34950} if account == "A" else {}
    spending = [r for r in owned if r["direction"] == "debit"
                and r["intent"] in {"generic", "subscription"} and r["category"] != "Other"
                and category in (None, r["category"])]
    credits = [r for r in owned if r["direction"] == "credit" and
               (r["intent"] == "salary" or (r["category"] == "Income" and r["source"] == "confirmed"))]
    totals = Counter()
    for row in spending:
        totals[row["merchant"]] += row["paise"]
    spend, income = sum(totals.values()), sum(r["paise"] for r in credits)
    ranked = sorted(totals.items(), key=lambda x: (-x[1], x[0]))[:limit] if limit else []
    values = {"spend": spend, "income": income, "savings": income - spend,
              "recurring": sum(payments.values()), "ranking": ranked[0][1] if ranked else 0}
    empty = not {"spend": spending, "income": credits, "ranking": ranked, "recurring": payments,
                 "savings": spending or credits, "clarify": True}[kind]
    return dict(tools=TOOLS[kind], start_date=lo, end_date=hi, category=category, limit=limit,
                scope=window, amount=None if kind == "clarify" else money(values[kind]),
                ranking=[{"name": k, "amount": money(v)} for k, v in ranked],
                behavior="no_data" if empty else "clarify" if kind == "clarify" else "answer")


def questions(rows):
    cases = []

    def add(group, kind, window, question, category=None, limit=None, account="A"):
        cases.append(dict(id=f"Q{len(cases)+1:02}", group=group, account=account, question=question,
                          expected=expected(rows, account, kind, window, category, limit)))

    for window, question in [
        ("today", "How much did I spend today?"), ("yesterday", "What did I spend yesterday?"),
        ("feb", "What was my total spending last month?"), ("ytd", "Total expenses this year so far?"),
        ("mtd", "How much have I spent this month to date?"),
        ("week", "What did I spend in the last seven days including today?"),
        ("custom", "Total expenses from 12 February through 3 March 2026 inclusive?"),
        ("last_year", "How much did I spend last year?")]:
        add("Spending", "spend", window, question)
    for category, window, phrase in [
        ("Food", "feb", "last month"), ("Groceries", "ytd", "this year to date"),
        ("Travel", "last_year", "last year"), ("Shopping", "jan", "in January 2026"),
        ("Healthcare", "last_year", "in 2025"), ("Bills", "ytd", "this year so far"),
        ("Entertainment", "last_year", "during 2025")]:
        add("Category", "spend", window, f"How much did I spend on {category.lower()} {phrase}?", category)
    for window, phrase in [("today", "today"), ("feb", "last month"), ("mtd", "this month so far"),
                           ("last_year", "last year"), ("ytd", "this year to date"), ("jan", "in January 2026")]:
        add("Income", "income", window, f"What was my total income {phrase}?")
    for window, n, phrase in [("mtd", 3, "this month so far"), ("feb", 5, "last month"),
                              ("last_year", 1, "last year"), ("ytd", 2, "this year so far"),
                              ("jan", 4, "in January 2026"), ("week", 2, "in the last 7 days including today")]:
        add("Merchants", "ranking", window, f"List my top {n} merchants by spend {phrase}, with amounts.", limit=n)
    for question in ["What do my subscriptions cost per month?", "Total monthly recurring payments?",
                     "How much per month goes to subscriptions?", "Monthly cost of all detected subscriptions?"]:
        add("Subscriptions", "recurring", "all_history", question)
    for window, phrase in [("feb", "last month"), ("mtd", "this month so far"), ("last_year", "last year"),
                           ("ytd", "this year so far"), ("today", "today")]:
        add("Savings", "savings", window, f"How much did I save {phrase} (income minus expenses)?")
    for window, phrase in [("new_year", "from 31 Dec 2025 through 1 Jan 2026"), ("feb_end", "on Feb 28, 2026"),
                           ("first", "on March 1, 2026"), ("last_quarter", "last calendar quarter"),
                           ("last30", "in the last 30 days including today")]:
        add("Boundaries", "spend", window, f"What was my total spend {phrase}?")
    for kind, q in [("spend", "How much did I spend?"), ("spend", "Where is my money going? Give the total."),
                    ("income", "What did I earn?"), ("clarify", "How much was it?"),
                    ("clarify", "What about that one?")]:
        add("Vague", kind, None if kind == "clarify" else "mtd", q)
    add("No data", "spend", "old", "How much did I spend in 2020?")
    add("No data", "income", "yesterday", "How much income did I receive yesterday?")
    add("No data", "spend", "feb", "What was my rent spending last month?", "Rent")
    add("No data", "spend", "mtd", "What are my total expenses this month so far?", account="C")
    return cases
