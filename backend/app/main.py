from fastapi import FastAPI

from app.routes.sms import router as sms_router

from slowapi.errors import (
    RateLimitExceeded,
)

from slowapi.middleware import (
    SlowAPIMiddleware,
)

from app.middleware.rate_limit_handler import (
    custom_rate_limit_handler,
)

from app.routes.insights import (
    router as insights_router,
)

from app.middleware.rate_limiter import (
    limiter,
)

from app.middleware.error_handler import (
    global_exception_handler,
)

from app.routes.health import (
    router as health_router,
)

from app.routes.chat import (
    router as chat_router,
)

from app.routes.transactions import (
    router as transactions_router,
)

from app.routes.export_routes import (
    router as export_router,
)

from app.routes.home import router as home_router

from app.db.base import Base
from app.db.session import engine

import app.db.base_imports

from app.routes.auth import (
    router as auth_router,
)

from app.routes.user import (
    router as user_router,
)
from fastapi.middleware.cors import CORSMiddleware
from app.routes.dashboard import (
    router as dashboard_router,
)

from app.routes.analytics import (
    router as analytics_router
)

from app.routes.subscriptions import (
    router as subscriptions_router,
)
from app.routes.ai import (
    router as ai_router,
)

from app.middleware.security_headers import (
    SecurityHeadersMiddleware,
)
from app.config.settings import settings

from fastapi.exceptions import RequestValidationError
from app.middleware.request_logging import RequestLogging
from app.utils import telemetry
from fastapi.responses import JSONResponse

from contextlib import asynccontextmanager, suppress
import asyncio
from app.routes.finance import router as finance_router
from app.routes.notifications import router as notifications_router
from app.models.notifications import TABLES as PUSH_TABLES
from app.services.budget_mail import worker, enabled, configure_mail
from app.models.finance import TABLES
from app.models.ai_chat import ChatThreadEntry
from app.db.session import SessionLocal


@asynccontextmanager
async def lifespan(app):
    with SessionLocal() as db:
        Base.metadata.create_all(db.get_bind(), tables=[*TABLES, *PUSH_TABLES, ChatThreadEntry.__table__])
    configure_mail()
    task = asyncio.create_task(worker()) if enabled() else None
    try:
        yield
    finally:
        if task:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task


app = FastAPI(lifespan=lifespan)
app.include_router(finance_router)
app.include_router(notifications_router)


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    for issue in exc.errors():
        code = {"string_too_long": "INPUT_TOO_LONG", "too_long": "INPUT_TOO_LONG",
                "string_too_short": "EMPTY_INPUT", "missing": "EMPTY_INPUT",
                "string_pattern_mismatch": "EMPTY_INPUT"}.get(issue["type"], "INVALID_REQUEST")
        telemetry.invalid(code, "request")
    # Never echo rejected credentials, SMS or prompts.
    return JSONResponse(status_code=422, content={"detail": [
        {"loc": error["loc"], "type": error["type"], "msg": "Invalid input"}
        for error in exc.errors()
    ]})


app.add_middleware(
    SecurityHeadersMiddleware
)

# Base.metadata.create_all(
#     bind=engine
# )

app.state.limiter = limiter

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://centfluence-frontend.vercel.app",
        "https://centfluence-frontend.vercel.app/"  
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)

app.add_exception_handler(
    RateLimitExceeded,
    custom_rate_limit_handler,
)

app.add_middleware(
    SlowAPIMiddleware
)
app.add_middleware(RequestLogging, file_enabled=settings.REQUEST_LOG_FILE_ENABLED)

app.include_router(
    sms_router
)

app.include_router(
    health_router
)

app.include_router(
    chat_router
)

app.include_router(
    insights_router
)

app.include_router(
    transactions_router
)

app.include_router(
    export_router
)

app.include_router(
    home_router
)
app.include_router(
    auth_router
)
app.include_router(
    user_router
)
app.include_router(
    dashboard_router
)
app.include_router(
    analytics_router
)
app.include_router(
    subscriptions_router
)
app.include_router(
    ai_router
)
app.add_exception_handler(

    Exception,

    global_exception_handler,
)


@app.get("/")
async def root():

    return {
        "message":
        "centfluence AI Backend Running"
    }
