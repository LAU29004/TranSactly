from datetime import datetime , timezone

from sqlalchemy import (
    JSON,
    Integer,
    String,
    Text,
    ForeignKey,
    DateTime,
)

from sqlalchemy.orm import (
    mapped_column,
)

from app.db.base import Base


class AIChatMessage(Base):

    __tablename__ = "ai_chat_messages"

    id = mapped_column(
        Integer,
        primary_key=True,
    )

    user_id = mapped_column(
        Integer,
        ForeignKey("users.id"),
        index=True,
    )

    role = mapped_column(
        String
    )

    content = mapped_column(
        Text
    )

    created_at = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
    )

# Existing messages stay readable without altering the live message table.
class ChatThreadEntry(Base):
    __tablename__ = "chat_thread_entries"
    message_id = mapped_column(ForeignKey("ai_chat_messages.id", ondelete="CASCADE"), primary_key=True)
    thread_id = mapped_column(String(36), nullable=False, index=True)
    insight = mapped_column(JSON, nullable=True)
