from functools import lru_cache
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings
from typing import Optional
import os


class Settings(BaseSettings):
    REQUEST_LOG_FILE_ENABLED: bool = False
    # Set only after confirming the timezone of naive transaction timestamps.
    TRANSACTION_STORAGE_TIMEZONE: str | None = None
    MAX_CHAT_LENGTH: int = Field(4000, gt=0)
    MAX_SMS_BATCH: int = Field(100, gt=0)
    MAX_SMS_LENGTH: int = Field(4096, gt=0)
    MAX_PAGE_SIZE: int = Field(500, ge=20)
    MAX_PAGE: int = Field(100000, gt=0)
    MAX_RANGE_DAYS: int = Field(36600, gt=0)
    AI_TIMEOUT_SECONDS: float = Field(20, gt=0)

    BUDGET_EMAIL_ENABLED: bool | None = None
    BUDGET_EMAIL_EXTERNAL: bool = False
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = Field(default="", repr=False)
    SMTP_FROM: str = ""

    APP_NAME: str
    API_VERSION: str
    MODEL_NAME: str
    GROQ_ENABLED: bool = False
    GROQ_MODEL: str = "openai/gpt-oss-120b"

    @field_validator("GROQ_MODEL")
    @classmethod
    def migrate_retired_model(cls, value: str) -> str:
        # Existing deployments may still have the old model pinned in Render.
        if value.strip() in ("", "llama-3.3-70b-versatile"):
            return "openai/gpt-oss-120b"
        return value.strip()

    CONFIDENCE_THRESHOLD: float
    RATE_LIMIT: str
    ENVIRONMENT: str
    DATABASE_URL: str
    GROQ_API_KEY: str | None = Field(default=None, repr=False)
    JWT_SECRET: str
    JWT_ALGORITHM: str
    GOOGLE_CLIENT_ID: str

    ALLOWED_ORIGINS: list[str] = Field(
        default=[
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "https://centfluence-frontend.vercel.app",
            "https://centfluence-frontend.vercel.app/",
        ]
    )

    class Config:
        env_file = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), ".env")
        extra = "ignore"


@lru_cache
def get_settings():
    return Settings()


settings = get_settings()
