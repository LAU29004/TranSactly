from uuid import UUID
from app.config.settings import settings
from pydantic import Field
from pydantic import BaseModel


class ChatRequest(
    BaseModel
):
    thread_id: UUID | None = None
    query: str = Field(min_length=1, max_length=settings.MAX_CHAT_LENGTH, pattern=r"\S")
