"""Scheduled budget notifications. No messages leave a development environment by default."""
import asyncio
import logging
from pathlib import Path
from dotenv import dotenv_values
import smtplib
import ssl
from datetime import datetime, timedelta
from email.message import EmailMessage

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.config.settings import settings
from app.db.session import SessionLocal
from app.models.finance import Budget, Notice, Workspace
from app.models.user import User
from app.services.finance import today, summary, workspace_for, plans

log = logging.getLogger(__name__)


def configure_mail():
    # Read only the legacy SMTP transport, never its static recipient or bearer token.
    if settings.BUDGET_EMAIL_EXTERNAL or settings.ENVIRONMENT.lower() == "test" or settings.BUDGET_EMAIL_ENABLED is False:
        return
    if settings.SMTP_HOST:
        settings.SMTP_FROM = settings.SMTP_FROM or settings.SMTP_USER
        return
    legacy = Path(__file__).resolve().parents[3] / "Website" / ".env.mailer"
    if legacy.is_file():
        env = dotenv_values(legacy, interpolate=False)
        port = env.get("SMTP_PORT") or "465"
        if port not in ("465", "587"):
            return
        settings.SMTP_HOST = env.get("SMTP_HOST") or ""
        settings.SMTP_PORT = int(port)
        settings.SMTP_USER = env.get("SMTP_USER") or ""
        settings.SMTP_PASSWORD = env.get("SMTP_PASS") or ""
        settings.SMTP_FROM = settings.SMTP_USER
        settings.BUDGET_EMAIL_ENABLED = True


def enabled():
    return bool(not settings.BUDGET_EMAIL_EXTERNAL and settings.BUDGET_EMAIL_ENABLED
                and settings.SMTP_HOST and settings.SMTP_USER
                and settings.SMTP_PASSWORD and settings.SMTP_FROM)


def deliver(message):
    context = ssl.create_default_context()
    kwargs = dict(host=settings.SMTP_HOST, port=settings.SMTP_PORT, timeout=20)
    implicit = settings.SMTP_PORT == 465
    client = smtplib.SMTP_SSL(**kwargs, context=context) if implicit else smtplib.SMTP(**kwargs)
    with client:
        if not implicit:
            client.starttls(context=context)
        client.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        client.send_message(message)


def due(data, day, created):
    b = data["budget"]
    if created == day and day.isoformat() <= b["endDate"]:
        yield "created", "Budget created"
    if day.isoformat() < b["startDate"]:
        return
    end = b["endDate"]
    if day.isoformat() > end:
        if (day - timedelta(days=3)).isoformat() <= end and created.isoformat() <= end:
            yield "closed", "Final budget summary"
        return
    if day.weekday() == 6 and created < day:
        yield f"weekly-{day}", "Weekly budget update"
    if data["daysLeft"] in (3, 1, 0):
        yield f"deadline-{day}", "Budget ends today" if not data["daysLeft"] else "Budget deadline approaching"
    for threshold in sorted(set(b["alertThresholds"]), reverse=True):
        if data["totalSpent"] * 100 >= threshold * b["totalAmount"]:
            yield f"spent-{threshold}", f"{threshold}% of budget used"
            break


def claim(db, bid, event):
    now = datetime.utcnow()
    key = (bid, event)
    notice = db.get(Notice, key, with_for_update=True)
    if notice and (notice.sent or notice.claimed > now - timedelta(hours=1)):
        db.rollback()
        return False
    if not notice:
        notice = Notice(budget_id=bid, event=event)
        db.add(notice)
    notice.claimed = now
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return False
    return True


def notify(db, bid, day, send, counts):
    b = db.get(Budget, bid)
    if not b or not b.plan["emailAlerts"]:
        return
    data = summary(db, b, day)
    plan = data["budget"]
    events = list(due(data, day, b.created.date()))
    for event, title in events:
        if not claim(db, bid, event):
            continue
        b = db.get(Budget, bid, populate_existing=True)
        if not b or not b.plan["emailAlerts"] or db.get(Workspace, b.user_id).mode != b.mode:
            db.rollback()
            return
        user = db.get(User, b.user_id)
        msg = EmailMessage()
        msg["From"] = settings.SMTP_FROM
        msg["To"] = user.email
        prefix = "[Demo data] " if b.mode == "demo" else ""
        msg["Subject"] = f"{prefix}Centfluence · {title}"
        left = data["remaining"]
        msg.set_content(f"{prefix}{plan['name']}\n{title}\n"
                        f"Deadline: {plan['endDate']} (India time)\n"
                        f"Allocated: INR {plan['totalAmount']:,.2f}\n"
                        f"Spent: INR {data['totalSpent']:,.2f}\n"
                        f"{'Remaining' if left >= 0 else 'Over budget'}: INR {abs(left):,.2f}\n"
                        "Manage reminders in Centfluence under Budgets.")
        db.commit()
        send(msg)
        db.get(Notice, (bid, event)).sent = True
        db.commit()
        counts["sent"] += 1


def run_once(send=deliver):
    counts = {"sent": 0, "failed": 0}
    if send is deliver and not enabled():
        return counts
    with SessionLocal() as db:
        owners = db.scalars(select(Budget.user_id).where(
            Budget.plan["emailAlerts"].as_boolean().is_(True)
        ).distinct()).all()
    for uid in owners:
        with SessionLocal() as db:
            try:
                ws = workspace_for(db, uid)
                ids = [b.id for b in plans(db, uid, ws.mode) if b.plan["emailAlerts"]]
                db.commit()
                for bid in ids:
                    try:
                        notify(db, bid, today(), send, counts)
                    except Exception:
                        db.rollback()
                        counts["failed"] += 1
                        log.warning("Budget notification failed. Retrying on a later cycle.")
            except Exception:
                db.rollback()
                counts["failed"] += 1
                log.warning("Budget notification failed. Retrying on a later cycle.")
    return counts


async def worker():
    while True:
        try:
            await asyncio.to_thread(run_once)
        except Exception:
            log.warning("Budget notification scan unavailable")
        await asyncio.sleep(900)
