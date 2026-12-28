from datetime import datetime , timezone

from sqlalchemy import (
    Integer,
    String,
    ForeignKey,
    DateTime,
)

from sqlalchemy.orm import (
    mapped_column,
)

from sqlalchemy.orm import DeclarativeBase


class LegacyBase(DeclarativeBase):
    """Unregistered session schema, separate from live metadata."""



class AIChatSession(LegacyBase):
    __tablename__ = "ai_chat_sessions"

    id = mapped_column(
        Integer,
        primary_key=True,
    )

    user_id = mapped_column(
        Integer,
        ForeignKey("users.id"),
        index=True,
    )

    title = mapped_column(
        String,
        default="New Chat",
    )

    created_at = mapped_column(
        DateTime,
        default=datetime.now(timezone.utc),
    )