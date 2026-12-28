from time import time

from fastapi import Depends, HTTPException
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
        return user


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> User:
    return authenticated_user(credentials.credentials if credentials else "", "access")
