from datetime import timezone
from app.db.session import (
    SessionLocal,
)

from app.repositories.chat_history_repository import (
    get_chat_history,
)


def get_user_chat_history(
    user_id,
):
    db = SessionLocal()

    try:

        messages = get_chat_history(
            db,
            user_id,
        )

        return {

            "messages": [

                {

                    "id":
                    m.id,

                    "role":
                    m.role.removeprefix("demo:"),

                    "content":
                    m.content,

                    "created_at":
                    m.created_at.replace(tzinfo=timezone.utc),
                    "thread_id": entry.thread_id if entry else "legacy",
                    "insight": entry.insight if entry else None,
                }

                for m, entry in messages
            ]
        }

    finally:

        db.close()