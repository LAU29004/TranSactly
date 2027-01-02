from fastapi import APIRouter, HTTPException
from pydantic import Field
from sqlalchemy import delete, select, update

from app.models.finance import Budget
from app.models.notifications import Device, Event, Preferences
from app.routes.finance import DB, Owner, locked
from app.services.notification_rules import Options, Strict
from app.services.notifications import clock, generate

router = APIRouter(prefix="/api/v1/notifications", tags=["Notifications"])


class Registration(Strict):
    token: str = Field(min_length=20, max_length=1024, pattern=r"^[a-zA-Z0-9_:.-]+$")
    enabled: bool


def scope(user):
    return (Event.user_id == user.id, Event.mode == user.ledger)


def preference(db, user):
    locked(db, user.id, user.ledger)
    row = db.get(Preferences, (user.id,user.ledger), with_for_update=True)
    if not row:
        row = Preferences(user_id=user.id, mode=user.ledger, options=Options().model_dump())
        db.add(row)
        db.flush()
    return row


@router.get("")
def inbox(db: DB, user: Owner):
    row = preference(db, user)
    prefs = Options.model_validate(row.options)
    budgets = {b.id:b.plan["name"] for b in db.scalars(select(Budget).where(
        Budget.user_id==user.id, Budget.mode==user.ledger))}
    prefs.rules = {k:v for k,v in prefs.rules.items() if k in budgets}
    generate(db, user.id, user.ledger, prefs, clock())
    events = [dict(id=e.id, title=e.title, body=e.body, destination=e.destination,
                   kind=e.kind, read=e.read, budget=e.budget, created=e.created.isoformat()+"+05:30")
              for e in db.scalars(select(Event).where(*scope(user)).order_by(
                  Event.created.desc(),Event.id.desc()).limit(100))]
    db.commit()
    return dict(options=prefs, events=events, budgets=budgets, mode=user.ledger)


@router.put("/preferences")
def save(options: Options, db: DB, user: Owner):
    row = preference(db, user)
    ids = set(db.scalars(select(Budget.id).where(Budget.user_id==user.id, Budget.mode==user.ledger)))
    if not set(options.rules).issubset(ids):
        raise HTTPException(409, "Budget unavailable. Refresh your settings.")
    previous = Options.model_validate(row.options)
    for k in set(previous.rules) | set(options.rules):
        if previous.rules.get(k) != options.rules.get(k):
            db.execute(update(Event).where(*scope(user),Event.budget==k).values(pending=False))
    disabled = [kind for kind in ("budgets","daily","weekly","monthly","unusual","insights","savings","subscriptions")
                if not getattr(options,kind)]
    if previous.savingsTarget != options.savingsTarget:
        disabled.append("savings")
    db.execute(update(Event).where(*scope(user),Event.kind.in_(disabled)).values(pending=False))
    row.options = options.model_dump()
    db.commit()
    return options


@router.put("/device")
def device(data: Registration, db: DB, user: Owner):
    preference(db,user)
    if data.enabled:
        existing = db.get(Device, data.token)
        if not existing or existing.user_id != user.id:
            from sqlalchemy import func
            count = db.scalar(select(func.count()).select_from(Device).filter_by(user_id=user.id))
            if count >= 10:
                raise HTTPException(409, "Too many active devices")
        db.merge(Device(token=data.token, user_id=user.id, updated=clock()))
    else:
        db.execute(delete(Device).where(Device.user_id==user.id,Device.token==data.token))
    db.commit()
    return {"enabled":data.enabled}


@router.put("/read/{event_id}")
def mark(event_id: str, db: DB, user: Owner):
    stmt = update(Event).where(*scope(user))
    if event_id != "all":
        stmt = stmt.where(Event.id == event_id)
    db.execute(stmt.values(read=True, pending=False))
    db.commit()
    return {"ok":True}
