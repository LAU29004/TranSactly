from app.models.ai_chat_session import (
    AIChatSession,
)

from app.models.ai_chat_message import (
    AIChatMessage,
)


def create_session(
    db,
    user_id,
    title,
):
    session = AIChatSession(
        user_id=user_id,
        title=title,
    )

    db.add(session)
    db.commit()
    db.refresh(session)

    return session


def create_message(
    db,
    user_id,
    session_id,
    role,
    content,
):
    if not db.query(AIChatSession).filter_by(id=session_id, user_id=user_id).first():
        raise PermissionError("Invalid session")
    message = AIChatMessage(
        session_id=session_id,
        role=role,
        content=content,
    )

    db.add(message)
    db.commit()

    return message


def get_sessions(
    db,
    user_id,
):
    return (
        db.query(
            AIChatSession
        )
        .filter(
            AIChatSession.user_id
            == user_id
        )
        .order_by(
            AIChatSession.id.desc()
        )
        .all()
    )


def get_messages(
    db,
    user_id,
    session_id,
):
    return (
        db.query(
            AIChatMessage
        )
        .filter(
            AIChatMessage.session_id.in_(
                db.query(AIChatSession.id).filter_by(user_id=user_id)
            ),
            AIChatMessage.session_id
            == session_id
        )
        .order_by(
            AIChatMessage.id.asc()
        )
        .all()
    )