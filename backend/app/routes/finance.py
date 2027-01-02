from datetime import date
from decimal import Decimal
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.finance import Budget, Workspace
from app.models.notifications import Event, Preferences
from app.models.transaction import Transaction
from app.models.user import User
from app.services.auth.dependencies import get_current_user
from app.services.finance import CATEGORIES, workspace_for, record, populate, today, plans, summary
from app.services.budget_mail import enabled
from app.config.settings import settings
from app.middleware.rate_limiter import limiter

router = APIRouter(prefix="/api/v1/finance", tags=["Finance"])
Mode = Literal["manual", "demo"]
Money = Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=2)]
Label = Annotated[str, Field(min_length=1, max_length=64, pattern=r"^[^\x00-\x1f\x7f]+$")]


def session():
    with SessionLocal() as db:
        yield db


DB = Annotated[Session, Depends(session)]
Owner = Annotated[User, Depends(get_current_user)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Change(Input):
    mode: Mode


class Entry(Input):
    merchant: Label
    amount: Money
    category: Label
    date: date
    type: Literal["debit", "credit"]

    @model_validator(mode="after")
    def valid(self):
        if not date(1900, 1, 1) <= self.date <= today():
            raise ValueError("Invalid transaction date")
        if self.category not in (["Income"] if self.type == "credit" else CATEGORIES):
            raise ValueError("Invalid category")
        return self


class Allocation(Input):
    category: Label
    limit: Money


class Plan(Input):
    name: Label
    startDate: date
    endDate: date
    categories: list[Allocation] = Field(min_length=1, max_length=40)
    alertThresholds: list[Literal[50, 80, 100]] = Field(default_factory=lambda: [50, 80, 100])
    emailAlerts: bool = False
    totalAmount: Decimal | None = None

    @model_validator(mode="after")
    def valid(self):
        if not date(1900, 1, 1) <= self.startDate <= self.endDate < date(9999, 12, 31):
            raise ValueError("Invalid budget dates")
        if len(set(c.category for c in self.categories)) != len(self.categories):
            raise ValueError("Duplicate category")
        return self

    def stored(self):
        return dict(self.model_dump(mode="json"),
                    totalAmount=float(sum(c.limit for c in self.categories)),
                    categories=[dict(category=c.category, limit=float(c.limit)) for c in self.categories])


def state(ws):
    return dict(mode=ws.mode, revision=ws.revision, categories=CATEGORIES,
                today=today().isoformat(), mailEnabled=settings.BUDGET_EMAIL_EXTERNAL or enabled())


def locked(db, uid, mode):
    ws = workspace_for(db, uid, lock=True)
    if ws.mode != mode:
        raise HTTPException(409, "Mode changed. Refresh before saving.")
    return ws


@router.get("")
def overview(db: DB, user: Owner):
    ws = workspace_for(db, user.id)
    result = state(ws)
    db.commit()
    return result


@router.put("/mode")
def switch(payload: Change, db: DB, user: Owner):
    ws = workspace_for(db, user.id, lock=True)
    if ws.mode != payload.mode:
        ws.mode = payload.mode
        ws.revision += 1
        populate(db, ws, today())
    result = state(ws)
    db.commit()
    return result


@router.post("/transactions", status_code=201)
@limiter.limit("60/minute")
def add_transaction(request: Request, payload: Entry, db: DB, user: Owner):
    ws = locked(db, user.id, "manual")
    tx = record(user.id, payload.date, payload.merchant, payload.amount, payload.category, "manual")
    db.add(tx)
    ws.revision += 1
    db.flush()
    result = dict(id=tx.id, **state(ws))
    db.commit()
    return result


@router.delete("/transactions/{tx_id}")
def remove_transaction(tx_id: int, db: DB, user: Owner):
    ws = locked(db, user.id, "manual")
    tx = db.scalar(select(Transaction).filter_by(id=tx_id, user_id=user.id, source="manual"))
    if not tx:
        raise HTTPException(404, "Manual entry not found")
    db.delete(tx)
    ws.revision += 1
    db.commit()
    return {"deleted": True}


@router.get("/entries")
def entries(db: DB, user: Owner):
    rows = db.scalars(select(Transaction).filter_by(user_id=user.id, source="manual")
                      .order_by(Transaction.transaction_date.desc(), Transaction.id.desc()))
    return [dict(id=r.id, merchant=r.merchant, amount=r.amount, type=r.type,
                 category=r.category, date=r.transaction_date.date()) for r in rows]


@router.get("/budgets")
def list_budgets(db: DB, user: Owner, mode: Mode):
    ws = db.get(Workspace, user.id)
    if not ws or ws.mode != mode:
        raise HTTPException(409, "Refresh your workspace")
    summaries = [summary(db, b, today()) for b in plans(db, user.id, ws.mode)]
    return dict(budgets=[r["budget"] for r in summaries], summaries=summaries,
                totalBudget=round(sum(r["budget"]["totalAmount"] for r in summaries), 2),
                totalSpent=round(sum(r["totalSpent"] for r in summaries), 2))


@router.post("/budgets", status_code=201)
@limiter.limit("30/minute")
def add_budget(request: Request, mode: Mode, payload: Plan, db: DB, user: Owner):
    ws = locked(db, user.id, mode)
    b = Budget(id=uuid4().hex, user_id=user.id, mode=ws.mode, plan=payload.stored())
    db.add(b)
    ws.revision += 1
    result = summary(db, b, today())["budget"]
    db.commit()
    return result


class BrowserPlan(Plan):
    id: str = Field(pattern=r"^b[0-9]{13}$")


@router.post("/budgets/import")
@limiter.limit("5/minute")
def import_budgets(request: Request, payload: Annotated[list[BrowserPlan], Field(min_length=1, max_length=100)],
                   db: DB, user: Owner):
    ws = locked(db, user.id, "manual")
    added = 0
    for item in payload:
        key = f"browser-{user.id}-{item.id}"
        if not db.get(Budget, key):
            plan = item.stored()
            plan.pop("id")
            plan["emailAlerts"] = False
            db.add(Budget(id=key, user_id=user.id, mode="manual", plan=plan))
            db.flush()
            added += 1
    ws.revision += int(added > 0)
    db.commit()
    return {"added": added}


@router.delete("/budgets/{budget_id}")
def remove_budget(budget_id: str, mode: Mode, db: DB, user: Owner):
    ws = locked(db, user.id, mode)
    b = db.scalar(select(Budget).filter_by(id=budget_id, user_id=user.id, mode=mode))
    if not b:
        raise HTTPException(404, "Budget not found")
    db.query(Event).filter_by(user_id=user.id, mode=mode, budget=b.id).delete()
    opts = db.get(Preferences, (user.id, mode), with_for_update=True)
    if opts:
        rules = dict(opts.options.get("rules", {}))
        rules.pop(b.id, None)
        opts.options = {**opts.options, "rules": rules}
    db.delete(b)
    ws.revision += 1
    db.commit()
    return {"deleted": True}


class Alerts(Input):
    emailAlerts: bool


@router.patch("/budgets/{budget_id}")
def reminders(budget_id: str, payload: Alerts, mode: Mode, db: DB, user: Owner):
    ws = locked(db, user.id, mode)
    b = db.scalar(select(Budget).filter_by(id=budget_id, user_id=user.id, mode=mode))
    if not b:
        raise HTTPException(404, "Budget not found")
    b.plan = dict(b.plan, emailAlerts=payload.emailAlerts)
    ws.revision += 1
    db.commit()
    return {"emailAlerts": payload.emailAlerts}
