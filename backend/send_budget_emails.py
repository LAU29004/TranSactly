"""Run one scheduled mail scan without starting the HTTP server."""
import os
import secrets
import sys


def main():
    required = ("DATABASE_URL", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD")
    missing = [name for name in required if not os.getenv(name, "").strip()]
    if missing:
        print("Missing configuration: " + ", ".join(missing))
        return 2
    if os.environ["SMTP_PORT"] not in ("465", "587"):
        print("Use SMTP port 465 or 587.")
        return 2

    # Shared settings also require API-only fields. Never copy production
    # authentication secrets into the scheduler.
    os.environ.update(
        APP_NAME="budget-mail", API_VERSION="1", MODEL_NAME="unused",
        CONFIDENCE_THRESHOLD="0", RATE_LIMIT="1/minute", ENVIRONMENT="scheduler",
        JWT_SECRET=secrets.token_urlsafe(32), JWT_ALGORITHM="HS256",
        GOOGLE_CLIENT_ID="unused", BUDGET_EMAIL_EXTERNAL="false",
        BUDGET_EMAIL_ENABLED="true", SMTP_FROM=os.getenv("SMTP_FROM") or os.environ["SMTP_USER"],
    )
    try:
        from app.services.budget_mail import enabled, run_once
        if not enabled():
            print("SMTP is disabled. Check the scheduler settings.")
            return 2
        counts = run_once()
    except Exception as exc:
        # Database and SMTP exception messages may contain private data.
        print(f"Budget email scan failed ({type(exc).__name__}).")
        return 1
    print(f"SMTP accepted {counts['sent']} messages. Failures: {counts['failed']}.")
    return int(bool(counts["failed"]))


if __name__ == "__main__":
    sys.exit(main())
