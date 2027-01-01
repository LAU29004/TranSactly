"""Synthetic end-to-end retrieval regression. No network or production database."""
from unittest.mock import patch
from uuid import uuid4

from .sandbox import isolated

CASES = [
    ("Food", "Bistro", "meals"), ("Transport", "City Metro", "commuting"),
    ("Entertainment", "Cinema", "movies"), ("Groceries", "Daily Market", "supermarket"),
    ("Travel", "Skyline", "vacation"), ("Fuel", "Road Stop", "petrol"),
    ("Education", "Bookstore", "learning"), ("Healthcare", "Clinic", "medicine"),
    ("Bills", "Electricity", "utilities"), ("Rent", "Flat", "housing"),
    ("Shopping", "Fashion", "clothing"), ("Subscriptions", "Monthly", "membership"),
]


def fixtures():
    for account, base in (("A", 100), ("B", 500)):
        for source, extra in (("manual", 0), ("demo", 200)):
            for day, delta in (("2026-03-11", 0), ("2026-02-10", 50)):
                for i, (category, merchant, _) in enumerate(CASES):
                    yield dict(local=day+"T12:00:00", account=account, merchant=merchant,
                               paise=(base+extra+delta+i)*100, category=category, source=source,
                               direction="debit", intent="generic")


def main():
    failures = []
    questions = set()
    runs = hits = semantic = 0
    with isolated(list(fixtures())) as (service, users), patch.object(
            service, "complete", side_effect=AssertionError("unexpected network call")):
        from app.services.finance_scope import mode
        for account, base in (("A", 100), ("B", 500)):
            for ledger, extra in (("manual", 0), ("demo", 200)):
                token = mode.set(ledger)
                try:
                    comparison = service.answer(users[account], "Compare my spending this month vs last month",
                                                mobile=False, thread_id=uuid4())
                    assert "-600.00 INR" in comparison["text"]
                    assert f"{12*(base+extra)+66:,.2f}" in comparison["text"]
                    for i, (_, merchant, topic) in enumerate(CASES):
                        thread = uuid4()
                        value = base+extra+i
                        for step, (question, expected) in enumerate([
                                (f"Find payments related to {topic} this month", value),
                                ("What about last month?", value+50),
                                (f"Show transactions of ₹{value} this month", value),
                                (f"How much did I spend at {merchant} this month?", value),
                                ("And previous month?", value+50),
                                (f"Find transactions of \u20b9{value+50} last month", value+50),
                                (f"Show payments of INR {value} yesterday", None),
                                (f"Find payments of INR {value+50} this month", None),
                                (f"Show payments at {merchant} this month", value),
                                (f"Show transactions at {merchant} yesterday", None)]):
                            answer = service.answer(users[account], question, mobile=bool(step%2), thread_id=thread)
                            questions.add(question)
                            runs += 1
                            ok = answer.get("matchCount") == int(expected is not None)
                            if expected is not None:
                                ok &= merchant in answer["text"] and f"₹{expected}.00" in answer["text"]
                            else:
                                ok &= "No matching transactions" in answer["text"]
                            if step == 0:
                                semantic += 1
                                hits += int(ok)
                            if not ok:
                                failures.append((account, ledger, i, step))
                finally:
                    mode.reset(token)
    assert len(questions) >= 200
    print(f"{len(questions)} distinct questions")
    print(f"Hybrid checks {runs-len(failures)}/{runs}, topic matches {hits}/{semantic}")
    if failures:
        print("Failed case coordinates:", failures[:12])
        raise SystemExit(1)


if __name__ == "__main__":
    main()

