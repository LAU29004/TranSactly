"""Single fail-closed gateway for all application Groq requests."""
from functools import lru_cache
from groq import Groq, GroqError, APITimeoutError, RateLimitError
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
    if kwargs.get("model") == "openai/gpt-oss-120b":
        # GPT-OSS counts reasoning against the completion budget, even for a single label.
        if kwargs.get("max_tokens", 768) < 128:
            kwargs["max_tokens"] = 256
            kwargs.setdefault("reasoning_effort", "low")
        kwargs.setdefault("max_tokens", 768)
    with telemetry.inference() as usage:
        try:
            response = _client().chat.completions.create(**kwargs)
        except (APITimeoutError, TimeoutError):
            telemetry.error("MODEL_TIMEOUT")
            raise
        except RateLimitError:
            telemetry.error("RATE_LIMITED")
            raise
        except Exception:
            telemetry.error("MODEL_UNAVAILABLE")
            raise
        usage(getattr(response, "usage", None))
        return response
