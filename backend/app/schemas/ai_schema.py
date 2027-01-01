from uuid import UUID
from app.config.settings import settings
from pydantic import Field
from pydantic import BaseModel
from datetime import date
from typing import Literal


class AIChatRequest(BaseModel):
    thread_id: UUID | None = None
    message: str = Field(min_length=1, max_length=settings.MAX_CHAT_LENGTH, pattern=r"\S")


class DateRange(BaseModel):
    start_date: date
    end_date: date
    timezone: Literal["Asia/Kolkata"]


class AllHistory(BaseModel):
    scope: Literal["all_history"]
    timezone: Literal["Asia/Kolkata"]


class AIChatResponse(BaseModel):
    model_config = {"extra": "allow"}  # Preserve the mobile insight cards.
    text: str
    insightType: str
    suggestions: list[str] = Field(default_factory=list)
    period: DateRange | AllHistory | None
    periods: list[DateRange | AllHistory] | None = None
