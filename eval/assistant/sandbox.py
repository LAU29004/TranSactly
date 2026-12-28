"""Run only in a fresh interpreter. No project dotenv, engine URLs or existing sessions."""
from contextlib import contextmanager
from datetime import datetime, timezone
import os
import sys
from unittest.mock import patch
from zoneinfo import ZoneInfo

from .config import ROOT, TODAY, TZ


class Frozen(datetime):
    @classmethod
    def now(cls, tz=None):
        instant = datetime.combine(TODAY, datetime.max.time(), ZoneInfo(TZ))
        return instant.astimezone(tz) if tz else instant.astimezone(timezone.utc).replace(tzinfo=None)


@contextmanager
def isolated(rows):
    from pydantic_settings import BaseSettings
    from sqlalchemy import create_engine
    from sqlalchemy.pool import StaticPool
    if "app.config.settings" in sys.modules:
        raise RuntimeError("Start the evaluation in a fresh Python process")
    sys.path.insert(0, str(ROOT.parents[1] / "backend"))
    env = dict(DATABASE_URL="sqlite://", APP_NAME="eval", API_VERSION="test", MODEL_NAME="test",
               GROQ_MODEL="test", RATE_LIMIT="10/minute", ENVIRONMENT="test",
               JWT_SECRET="fixture", JWT_ALGORITHM="HS256", GOOGLE_CLIENT_ID="fixture",
               CONFIDENCE_THRESHOLD="0.9", TRANSACTION_STORAGE_TIMEZONE="UTC",
               GROQ_API_KEY="fixture")
    with patch.dict(os.environ, env, clear=True), patch.object(
            BaseSettings, "settings_customise_sources", side_effect=lambda cls, **s: (s["env_settings"],)):
        from app.db.session import SessionLocal
        from app.db.base import Base
        from app.models.user import User
        from app.models.transaction import Transaction
        from app.services.assistant import assistant_service as service
        from app.services.subscriptions import subscriptions_service
    engine = create_engine("sqlite://", poolclass=StaticPool)
    SessionLocal.configure(bind=engine)
    try:
        Base.metadata.create_all(engine)
        with SessionLocal() as db:
            people = {a: User(id=n, name=f"Dummy {a}", email=f"{a}@example.invalid",
                              google_id=f"fixture-{a}") for n, a in enumerate("ABC", 1)}
            db.add_all(people.values())
            db.flush()
            for row in rows:
                local = datetime.fromisoformat(row["local"]).replace(tzinfo=ZoneInfo(TZ))
                db.add(Transaction(user_id=people[row["account"]].id, merchant=row["merchant"],
                                   transaction_date=local.astimezone(timezone.utc).replace(tzinfo=None),
                                   amount=row["paise"] / 100, category=row["category"], confidence=1,
                                   type=row["direction"], intent=row["intent"], source=row["source"]))
            db.commit()
            for person in people.values():
                db.refresh(person)
            db.expunge_all()
        with patch.object(service, "datetime", Frozen), patch.object(subscriptions_service, "datetime", Frozen):
            yield service, people
    finally:
        engine.dispose()
