from fastapi.concurrency import run_in_threadpool
from app.models.finance import Workspace
from app.services.finance_scope import mode, storage_zone
from time import time

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt

from app.config.settings import settings
from app.db.session import SessionLocal
from app.models.user import User
from app.utils.telemetry import timed

security = HTTPBearer(auto_error=False)


@timed("authentication")
def authenticated_user(token: str, purpose: str) -> User:
    denied = HTTPException(401, "Invalid credentials", headers={"WWW-Authenticate": "Bearer"})
    try:
        claims = jwt.decode(
            token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM],
            options={"require_exp": True, "require_sub": True},
        )
        subject = claims["sub"]
        if (claims.get("type") != purpose or type(claims["exp"]) is not int
                or claims["exp"] <= time()
                or not isinstance(subject, str) or not subject.isascii()
                or not subject.isdecimal() or len(subject) > 10
                or not 0 < int(subject) <= 2147483647):
            raise denied
    except (JWTError, ValueError, TypeError, KeyError, OverflowError, AttributeError):
        raise denied from None
    with SessionLocal() as db:
        user = db.get(User, int(subject))
        if user is None:
            raise denied
        ws = db.get(Workspace, user.id) if purpose == "access" else None
        user.ledger = ws.mode if ws else "manual"
        user.ledger_zone = ("Asia/Kolkata" if ws and (ws.mode == "demo" or not ws.legacy)
                            else settings.TRANSACTION_STORAGE_TIMEZONE)
        return user


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> User:
    principal = await run_in_threadpool(authenticated_user, credentials.credentials if credentials else "", "access")
    expected = request.headers.get("X-Ledger-Mode")
    if expected and expected != principal.ledger:
        raise HTTPException(409, "Account mode changed. Refresh your data.")
    scope = mode.set(principal.ledger)
    tz = storage_zone.set(principal.ledger_zone)
    try:
        yield principal
    finally:
        storage_zone.reset(tz)
        mode.reset(scope)
