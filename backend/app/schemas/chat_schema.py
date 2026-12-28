from app.config.settings import settings
from pydantic import Field
from pydantic import BaseModel


class ChatRequest(
    BaseModel
):
    query: str = Field(min_length=1, max_length=settings.MAX_CHAT_LENGTH, pattern=r"\S")
