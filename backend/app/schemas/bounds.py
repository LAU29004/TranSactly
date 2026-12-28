from datetime import datetime, timedelta
from fastapi import HTTPException
from app.config.settings import settings


def validate_range(start_date: str | None = None, end_date: str | None = None):
    try:
        start, end = (datetime.fromisoformat(value) if value is not None else None
                      for value in (start_date, end_date))
        if start and end and not timedelta() <= end - start <= timedelta(days=settings.MAX_RANGE_DAYS):
            raise ValueError
    except (ValueError, TypeError, OverflowError):
        raise HTTPException(422, "Invalid or excessive date range") from None
