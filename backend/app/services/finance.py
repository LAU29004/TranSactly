from datetime import date, datetime, time, timedelta
from random import Random
from fastapi import HTTPException
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from app.models.finance import Workspace, Budget
from app.models.transaction import Transaction
from app.models.user import User
from app.services.financial.periods import zone

CATEGORIES = ["Food", "Groceries", "Shopping", "Healthcare", "Education", "Entertainment",
              "Transport", "Travel", "Utilities", "Subscriptions", "Rent", "Fuel", "Bills"]
PALETTE = ["#906517", "#156c86", "#5b53ac", "#bd5361", "#167759", "#b66927"]


def today():
    return datetime.now(zone("Asia/Kolkata")).date()


def record(owner, day, merchant, amount, category, source):
    credit = category == "Income"
    return Transaction(user_id=owner, merchant=merchant, amount=float(amount), category=category,
                       source=source, intent="income" if credit else "expense",
                       type="credit" if credit else "debit", confidence=1,
                       transaction_date=datetime.combine(day, time.min))


def populate(db, workspace, day):
    if workspace.mode != "demo" or (workspace.demo_through and workspace.demo_through >= day):
        return
    start = max(day - timedelta(days=182), (workspace.demo_through or day - timedelta(days=183)) + timedelta(days=1))
    shops = [("Swiggy","Food"), ("Metro","Transport"), ("DMart","Groceries"),
             ("Amazon","Shopping"), ("Pharmacy","Healthcare"), ("Cafe","Food"),
             ("Petrol pump","Fuel"), ("Bookstore","Education")]
    for i in range((day - start).days + 1):
        d = start + timedelta(days=i)
        rng = Random(f"{workspace.user_id}:{d.isoformat()}")
        merchant, category = rng.choice(shops)
        rows = [(merchant, rng.randrange(95, 1340), category)]
        if d.day == 1:
            rows.append(("Salary", 70000 + workspace.user_id % 15 * 1000, "Income"))
        if d.day == 3:
            rows.append(("House rent", 17500, "Rent"))
        if d.day == 9:
            rows.append(("Netflix", 649, "Subscriptions"))
        if d.day == 15:
            rows.append(("Electricity", rng.randrange(1200, 2400), "Utilities"))
        for name, amount, cat in rows:
            db.add(record(workspace.user_id, d, name, amount, cat, "demo"))
    workspace.demo_through = day
    workspace.revision += 1
    db.flush()


def workspace_for(db, uid, *, lock=False):
    if lock:
        db.execute(select(User.id).where(User.id == uid).with_for_update())
    ws = db.get(Workspace, uid, with_for_update=lock)
    if not ws:
        legacy = db.scalar(select(Transaction.id).where(Transaction.user_id == uid)
                           .execution_options(all_ledgers=True).limit(1)) is not None
        ws = Workspace(user_id=uid, mode="manual" if legacy else "demo", legacy=legacy)
        db.add(ws)
        try:
            db.flush()
        except IntegrityError:
            db.rollback()
            ws = db.get(Workspace, uid, with_for_update=True)
            if not ws:
                raise
    if ws.mode == "demo" and ws.demo_through != today():
        if not lock:
            ws = db.get(Workspace, uid, with_for_update=True, populate_existing=True)
        populate(db, ws, today())
    return ws


def plans(db, uid, mode):
    return db.scalars(select(Budget).filter_by(user_id=uid, mode=mode)
                      .order_by(Budget.created.desc())).all()


def summary(db, b, day):
    p = b.plan
    start, end = date.fromisoformat(p["startDate"]), date.fromisoformat(p["endDate"])
    rows = db.execute(select(Transaction.category, func.sum(Transaction.amount)).where(
        Transaction.user_id == b.user_id, Transaction.type == "debit",
        Transaction.source == "demo" if b.mode == "demo" else Transaction.source != "demo",
        Transaction.transaction_date >= datetime.combine(start, time.min),
        Transaction.transaction_date < datetime.combine(end + timedelta(days=1), time.min)
    ).group_by(Transaction.category).execution_options(all_ledgers=True))
    spend = {cat: round(amount, 2) for cat, amount in rows}
    def pct(n, limit):
        return round(n * 100 / limit)
    cats = [dict(c, spent=spend.get(c["category"], 0),
                 percentUsed=pct(spend.get(c["category"], 0), c["limit"])) for c in p["categories"]]
    total = round(sum(c["spent"] for c in cats), 2)
    over = any(c["spent"] > c["limit"] for c in cats)
    status = "exceeded" if over else "completed" if day > end else "active"
    def pie(field):
        return [dict(label=c["category"], value=c[field], color=PALETTE[i % len(PALETTE)])
                for i, c in enumerate(cats) if c[field]]
    return dict(budget=dict(p, id=b.id, status=status), categories=cats, totalSpent=total,
                remaining=round(p["totalAmount"] - total, 2), daysLeft=max(0, (end-day).days),
                percentUsed=pct(total, p["totalAmount"]), plannedPie=pie("limit"), actualPie=pie("spent"))
