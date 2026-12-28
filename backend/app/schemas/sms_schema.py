from app.config.settings import settings
from datetime import datetime
from pydantic import BaseModel, Field, validator
from typing import List, Optional
import re


class SMSItem(BaseModel):
    sanitized_sms: str = Field(min_length=1, max_length=settings.MAX_SMS_LENGTH, pattern=r"\S")
    date: str = Field(max_length=64)

    @validator("date")
    def valid_date(cls, value):
        datetime.fromisoformat(value)
        return value

    @validator("sanitized_sms", pre=True)
    def handle_field_alias(cls, value):
        if not value:
            raise ValueError("sanitized_sms must not be empty")
        return value

    @validator("sanitized_sms")
    def validate_sanitized_content(cls, v: str) -> str:
        trimmed = v.strip()
        if not trimmed:
            raise ValueError("Sanitized SMS cannot be empty")

        # Independent server-side validation against unsanitized leaks
        # Reject active OTPs with numeric codes
        if re.search(r"\b(?:otp|one\s*time\s*password)\s*(?:is)?\s*:?\s*\d+", trimmed, re.IGNORECASE):
            raise ValueError("Security violation: Raw OTP pattern detected in incoming SMS payload")

        # Reject long consecutive unmasked numeric strings (9-18 digits) unless part of amount
        long_nums = re.findall(r"\b\d{9,18}\b", trimmed)
        for num in long_nums:
            pos = trimmed.find(num)
            prefix = trimmed[max(0, pos - 10):pos]
            if not re.search(r"(?:rs\.?|inr|₹)\s*$", prefix, re.IGNORECASE):
                raise ValueError("Security violation: Unsanitized account or reference number detected")

        # Reject active unmasked credit card 16-digit patterns
        if re.search(r"\b(?:\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4})\b", trimmed):
            raise ValueError("Security violation: Unmasked card number detected in incoming payload")

        return trimmed


class SMSRequest(BaseModel):
    messages: List[SMSItem] = Field(min_length=1, max_length=settings.MAX_SMS_BATCH)
