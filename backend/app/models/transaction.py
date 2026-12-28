from sqlalchemy import (
    String,
    Float,
    Integer,
    DateTime,
    ForeignKey,
)
from sqlalchemy.orm import (
    Mapped,
    mapped_column,
)
from app.db.base import (
    Base,
)
from datetime import datetime, timezone
from typing import Optional


class Transaction(Base):
    __tablename__ = "transactions"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
    )

    # Historical column: preserved as nullable for schema compatibility during migration.
    # New records will never populate this field to guarantee zero raw/sanitized SMS persistence.
    message: Mapped[Optional[str]] = mapped_column(
        String,
        nullable=True,
        default=None,
    )

    merchant: Mapped[str] = mapped_column(
        String,
        index=True,
    )

    intent: Mapped[str] = mapped_column(
        String,
    )

    amount: Mapped[float] = mapped_column(
        Float,
    )

    type: Mapped[str] = mapped_column(
        String,
    )

    category: Mapped[str] = mapped_column(
        String,
        index=True,
    )

    confidence: Mapped[float] = mapped_column(
        Float,
    )

    source: Mapped[str] = mapped_column(
        String,
    )

    transaction_date: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
