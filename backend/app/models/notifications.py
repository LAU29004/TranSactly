from datetime import datetime
from uuid import uuid4

from sqlalchemy import JSON, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


class Preferences(Base):
    __tablename__ = "notification_preferences"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    mode: Mapped[str] = mapped_column(primary_key=True)
    options: Mapped[dict] = mapped_column(JSON)


class Device(Base):
    __tablename__ = "notification_devices"
    token: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    updated: Mapped[datetime]


class Event(Base):
    __tablename__ = "notification_events"
    __table_args__ = (UniqueConstraint("user_id", "mode", "key"),)
    id: Mapped[str] = mapped_column(primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    mode: Mapped[str]
    key: Mapped[str]
    kind: Mapped[str]
    title: Mapped[str]
    body: Mapped[str]
    destination: Mapped[str]
    budget: Mapped[str | None]
    created: Mapped[datetime]
    read: Mapped[bool] = mapped_column(default=False)
    pending: Mapped[bool] = mapped_column(default=True)
    delivered: Mapped[list] = mapped_column(JSON, default=list)


TABLES = [Preferences.__table__, Device.__table__, Event.__table__]
