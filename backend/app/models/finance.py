"""Additive account state. Existing transactions and chat rows stay in Manual."""
from datetime import date, datetime
from zoneinfo import ZoneInfo
from sqlalchemy import ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


class Workspace(Base):
    __tablename__ = "finance_workspaces"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    mode: Mapped[str]
    revision: Mapped[int] = mapped_column(default=1)
    demo_through: Mapped[date | None]
    legacy: Mapped[bool]


class Budget(Base):
    __tablename__ = "finance_budgets"
    id: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    mode: Mapped[str]
    plan: Mapped[dict] = mapped_column(JSON)
    created: Mapped[datetime] = mapped_column(default=lambda: datetime.now(ZoneInfo("Asia/Kolkata")).replace(tzinfo=None))


class Notice(Base):
    __tablename__ = "finance_notices"
    budget_id: Mapped[str] = mapped_column(primary_key=True)
    event: Mapped[str] = mapped_column(primary_key=True)
    claimed: Mapped[datetime]
    sent: Mapped[bool] = mapped_column(default=False)


TABLES = [Workspace.__table__, Budget.__table__, Notice.__table__]
