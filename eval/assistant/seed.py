"""Generate reproducible local civil times and integer paise, without the app."""
import json
import random
from datetime import date, timedelta
from .config import DATA, SEED, TODAY


def transactions():
    rng = random.Random(SEED)
    rows = []

    def add(day, name, category, paise, intent="generic", direction="debit",
            account="A", clock="12:00", source="confirmed"):
        rows.append(dict(account=account, local=f"{day}T{clock}:00", merchant=name,
                         category=category, paise=paise, intent=intent,
                         direction=direction, source=source))

    shops = [("Maple Cafe", "Food"), ("Plum Pantry", "Groceries"), ("Elm Mart", "Shopping"),
             ("Opal Cinema", "Entertainment"), ("Pine Rail", "Travel"), ("Dawn Bus", "Transport"),
             ("Mint Clinic", "Healthcare"), ("Cloud Power", "Bills")]
    start = date(2025, 1, 1)
    for i in range((TODAY - start).days + 1):
        day = start + timedelta(days=i)
        if i % 4 != 1:
            add(day, *shops[i % len(shops) if i < 8 else rng.randrange(len(shops))],
                rng.randint(3500, 280000))
        if day.day == 1:
            add(day, "Sun Payroll", "Income", 6000000 + i * 100, "salary", "credit")
            add(day, "Cloud Music", "Subscriptions", 19900, "subscription")
        if day.day == 9:
            add(day, "Paper Films", "Subscriptions", 34950, "subscription")
        if day.day == 12:
            add(day, "Other Cafe", "Food", 9999999, account="B")
    for day, clock, amount in [("2025-12-31", "23:59", 15725), ("2026-01-01", "00:00", 9999),
                               ("2026-02-28", "23:59", 10101), ("2026-03-01", "00:00", 20202),
                               ("2026-03-14", "23:59", 30404), ("2026-03-15", "00:00", 40505)]:
        add(day, "Maple Cafe", "Food", amount, clock=clock)
    for intent in ("refund", "transfer", "reversal"):
        add(TODAY, "Excluded", "Food", 890000, intent)
    add(TODAY, "Unresolved", "Other", 999000)
    add(TODAY, "Oak Studio", "Income", 105075, direction="credit")
    add(TODAY, "Unverified", "Income", 300000, direction="credit", source="inferred")
    return rows


def main():
    from .ground_truth import questions
    DATA.mkdir(exist_ok=True)
    rows = transactions()
    for name, records in (("transactions", rows), ("questions", questions(rows))):
        (DATA / f"{name}.json").write_text(json.dumps(records, indent=2) + "\n", encoding="utf8")
        print(f"{name}: {len(records)}")


if __name__ == "__main__":
    main()
