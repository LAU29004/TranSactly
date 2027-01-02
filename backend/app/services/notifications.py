"""Account-scoped inbox generation. Times are IST, like the budget mail job."""
from calendar import monthrange
from collections import defaultdict
from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy import select

from app.models.notifications import Event
from app.models.transaction import Transaction
from app.services.finance import plans, summary
from app.services.financial.engine import classify, SPENDING
from app.services.notification_rules import Rules, budget_events

IST = ZoneInfo("Asia/Kolkata")


def clock():
    return datetime.now(IST).replace(tzinfo=None)


def generate(db, uid, mode, prefs, now):
    day = now.date()
    first = day.replace(day=1)
    prev = first - timedelta(days=1)
    prior_start = prev.replace(day=1)
    week = day - timedelta(days=6)
    existing = set(db.scalars(select(Event.key).where(Event.user_id == uid, Event.mode == mode)))
    def add(kind, key, title, body, destination="Home", budget=None):
        key = f"{kind}:{key}"
        if not getattr(prefs, kind) or key in existing:
            return
        existing.add(key)
        db.add(Event(user_id=uid, mode=mode, key=key, kind=kind, title=title,
                     body=body, destination=destination, budget=budget, created=now))

    if prefs.budgets:
        for b in plans(db, uid, mode):
            rules = prefs.rules.get(b.id, Rules())
            if not rules.enabled or b.plan["endDate"] < (day-timedelta(days=1)).isoformat():
                continue
            for key, title, detail in budget_events(summary(db,b,day), rules, day):
                add("budgets", b.id+":"+key, title, detail, "Money", b.id)

    # Do not select SMS content. Restrict the candidate pool before aggregation.
    tx = db.execute(select(Transaction.id, Transaction.transaction_date, Transaction.type,
        Transaction.intent, Transaction.category, Transaction.source, Transaction.merchant,
        Transaction.amount).where(Transaction.user_id == uid,
        Transaction.source == "demo" if mode == "demo" else Transaction.source != "demo",
        Transaction.transaction_date >= datetime.combine(day-timedelta(days=120), time.min),
        Transaction.transaction_date < datetime.combine(day+timedelta(days=1), time.min))
        .order_by(Transaction.transaction_date, Transaction.id))
    totals = defaultdict(Decimal)
    categories = defaultdict(Decimal)
    patterns = defaultdict(list)
    prior = []
    seen = set()
    entered = False
    for t in tx:
        d, value = t.transaction_date.date(), Decimal(str(t.amount))
        if d == day:
            entered = True
        kind = classify(t.type, t.category, t.intent, t.source)
        if kind not in ("income", "expenses"):
            continue
        if d >= first:
            totals["now",kind] += value
        elif d >= prior_start:
            totals["last",kind] += value
            if d.day <= day.day:
                totals["compare",kind] += value
        if d >= week:
            totals["week",kind] += value
        if kind != "expenses":
            continue
        category = t.category.casefold()
        if category in SPENDING:
            if d >= first:
                categories["now",category] += value
            elif d >= prior_start and d.day <= day.day:
                categories["before",category] += value
        patterns[t.merchant.casefold()].append((d,value,t.id))
        if day-timedelta(days=30) <= d < day:
            prior.append(value)
        if d == day:
            signature = (t.merchant.casefold(), value)
            if signature in seen:
                add("unusual", f"duplicate:{day}", "Possible duplicate entry",
                    f"Two entries for INR {value:,.2f} at the same merchant today. Check before editing.", "Filter")
            seen.add(signature)
            if len(prior) >= 5 and value*len(prior) > 3*sum(prior):
                add("unusual", f"large:{day}", "Larger than usual expense",
                    f"INR {value:,.2f} is over three times your average expense in the past 30 days.", "Filter")

    if len(prior)>=7 and entered:
        daily = sum(value for rows in patterns.values() for d,value,_ in rows if d==day)
        if daily > 3*sum(prior)/30 and not any(f"unusual:{label}:{day}" in existing for label in ("large","duplicate")):
            add("unusual", f"day:{day}", "Spending check",
                f"Today's INR {daily:,.2f} is over three times your daily average across the previous 30 days.", "Filter")

    for rows in patterns.values():
        if len(rows) < 3:
            continue
        a,b,c = rows[-3:]
        if not all(25 <= (y[0]-x[0]).days <= 35 and x[1] == y[1] for x,y in ((a,b),(b,c))):
            continue
        date = c[0]
        following = date.replace(day=1)+timedelta(days=32)
        renewal = following.replace(day=min(date.day,monthrange(following.year,following.month)[1]))
        if renewal == day + timedelta(days=1):
            add("subscriptions", f"renew:{c[2]}", "Possible renewal tomorrow",
                f"A recurring INR {c[1]:,.2f} payment may be due tomorrow. Check your subscriptions.", "Chat")

    def report(period):
        return f"Recorded income INR {totals[period,'income']:,.2f} | Expenses INR {totals[period,'expenses']:,.2f}."
    if day.weekday() == 6 and now.hour >= 18:
        add("weekly", str(day), "Your week in review", report("week"))
    if day.day == 1:
        add("monthly", str(day), f"{prev:%B} summary", report("last"))
    current = totals["now","expenses"]
    before = totals["compare","expenses"]
    if day.day == 15 or (day.weekday() == 6 and now.hour >= 18):
        previous_sub = categories["before","subscriptions"]
        latest_sub = categories["now","subscriptions"]
        if day.day <= prev.day and latest_sub > previous_sub > 0:
            add("subscriptions", f"increase:{first}", "Subscription spending increased",
                f"INR {latest_sub-previous_sub:,.2f} more than the same days last month.", "Chat")
        if before and day.day <= prev.day and current != before:
            diff = abs(current-before)*100/before
            add("insights", str(day), "Your spending check-in",
                f"Spending is {diff:.1f}% {'higher' if current>before else 'lower'} than the same days last month. Ask the Assistant for a breakdown.", "Chat")
        elif current:
            add("insights", str(day), "Review your spending patterns",
                f"Expenses this month are INR {current:,.2f}. Explore your options with the Assistant.", "Chat")
    if mode == "manual" and not entered and now.hour >= prefs.reminderHour:
        add("daily", str(day), "Daily check-in", "No entries recorded today. Add any missing transactions.", "Money")
    if prefs.savingsTarget:
        goal = Decimal(str(prefs.savingsTarget))
        net = totals["now","income"] - current
        level = next((n for n in (100,75,50,25) if net*100 >= goal*n), None)
        if level:
            add("savings", f"{first}:{goal}:{level}", f"{level}% of monthly goal reached",
                f"Recorded surplus INR {net:,.2f}. Target INR {goal:,.2f}.", "Chat")
        elif day.day == 15:
            add("savings", f"{first}:mid", "Savings check-in",
                f"INR {goal-net:,.2f} needed to reach your monthly goal.", "Chat")
    db.flush()


def personalize(db, event, now, choose):
    """A model can select a verified observation, never write a lock-screen message."""
    first = now.date().replace(day=1)
    last = first - timedelta(days=1)
    if now.day > last.day:
        return
    amounts = defaultdict(Decimal)
    rows = db.execute(select(Transaction.transaction_date,Transaction.category,Transaction.amount,
        Transaction.intent,Transaction.source).where(Transaction.user_id==event.user_id,
        Transaction.source=="demo" if event.mode=="demo" else Transaction.source!="demo",
        Transaction.type=="debit",Transaction.transaction_date>=datetime.combine(last.replace(day=1),time.min),
        Transaction.transaction_date<datetime.combine(now.date()+timedelta(days=1),time.min)))
    for d,cat,amount,intent,source in rows:
        key=cat.casefold()
        if d.day<=now.day and key in SPENDING and classify("debit",cat,intent,source)=="expenses":
            amounts[key,d.date()>=first]+=Decimal(str(amount))
    candidates = []
    for key in sorted(SPENDING):
        before,after = amounts[key,False],amounts[key,True]
        if before>0 and before!=after:
            candidates.append(dict(category=key,previous=str(before),current=str(after)))
    if not candidates:
        return
    choice = choose(candidates)
    if type(choice) is not int or not 0<=choice<len(candidates):
        return
    fact=candidates[choice]
    delta=Decimal(fact["current"])-Decimal(fact["previous"])
    event.title="Assistant spending insight"
    event.body=(f"{fact['category'].title()} spending is INR {abs(delta):,.2f} "
                f"{'higher' if delta>0 else 'lower'} than the same days last month. Tap to review with your Assistant.")
    db.commit()
