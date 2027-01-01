from app.services.finance_scope import mode
from app.models.ai_chat import (
    AIChatMessage, ChatThreadEntry,
)


def create_chat_message(
    db,
    user_id,
    role,
    content,
    *,
    commit=True,
):
    message = AIChatMessage(
        user_id=user_id,
        role="demo:" + role if mode.get() == "demo" else role,
        content=content,
    )

    db.add(message)
    if commit:
        db.commit()

    return message


def get_chat_history(
    db,
    user_id,
):
    return (
        db.query(
            AIChatMessage, ChatThreadEntry
        )
        .outerjoin(ChatThreadEntry, ChatThreadEntry.message_id == AIChatMessage.id)
        .filter(
            AIChatMessage.user_id
            == user_id
        )
        .order_by(
            AIChatMessage.id.asc()
        )
        .all()
    )
