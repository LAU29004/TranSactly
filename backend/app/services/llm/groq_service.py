"""Single fail-closed gateway for all application Groq requests."""
from functools import lru_cache
from groq import Groq, GroqError, APITimeoutError
from app.utils import telemetry

from app.config.settings import (
    settings,
)

def live_enabled():
    return settings.GROQ_ENABLED is True and bool((settings.GROQ_API_KEY or "").strip())


@lru_cache(maxsize=1)
def _client():
    return Groq(timeout=settings.AI_TIMEOUT_SECONDS, max_retries=0, api_key=settings.GROQ_API_KEY)


def complete(**kwargs):
    if not live_enabled():
        raise GroqError("Live inference is disabled")
    with telemetry.inference() as usage:
        try:
            response = _client().chat.completions.create(**kwargs)
        except (APITimeoutError, TimeoutError):
            telemetry.error("MODEL_TIMEOUT")
            raise
        except Exception:
            telemetry.error("MODEL_UNAVAILABLE")
            raise
        usage(getattr(response, "usage", None))
        return response
