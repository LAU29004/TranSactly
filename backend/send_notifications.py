"""Hourly GitHub Actions entrypoint. No application JWT or SMTP credentials needed."""
import json
import os
import secrets
import sys
from datetime import timedelta
from hashlib import sha256


def payload(token, event, hide):
    title = "Centfluence" if hide else event.title
    body = "You have a new update. Open the app to review it." if hide else event.body
    return {"message": {"token":token, "notification":{"title":title,"body":body},
        "data":{"eventId":event.id}, "android":{"ttl":"3600s","notification":{"tag":event.id,"visibility":"PRIVATE"}},
        "apns":{"headers":{"apns-collapse-id":event.id}}}}


def sender(raw):
    from google.oauth2.service_account import Credentials
    from google.auth.transport.requests import AuthorizedSession
    import re
    info = json.loads(raw)
    if info.get("token_uri") != "https://oauth2.googleapis.com/token" or not re.fullmatch(
            r"[a-z0-9-]+",info["project_id"]):
        raise ValueError("Invalid service account")
    client = AuthorizedSession(Credentials.from_service_account_info(info,
        scopes=["https://www.googleapis.com/auth/firebase.messaging"]))
    url = f"https://fcm.googleapis.com/v1/projects/{info['project_id']}/messages:send"

    def send(message):
        response = client.post(url,json=message,timeout=12,allow_redirects=False)
        if response.status_code == 200:
            return "sent"
        if response.status_code == 404 and any(x.get("errorCode")=="UNREGISTERED"
                for x in response.json().get("error",{}).get("details",[])):
            return "expired"
        return "failed"
    return send


def highlight_selector(key):
    import requests
    available = True

    def choose(candidates):
        nonlocal available
        if not available:
            return None
        try:
            response = requests.post("https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization":"Bearer "+key}, timeout=12, allow_redirects=False,
                json={"model":"openai/gpt-oss-120b","temperature":0,"max_completion_tokens":384,
                      "reasoning_effort":"low","response_format":{"type":"json_object"},
                      "messages":[{"role":"system","content":"Select the most useful spending change for a weekly check-in. Prefer meaningful shifts in flexible spending or positive savings trends. Return JSON with index, a zero-based integer."},
                                  {"role":"user","content":json.dumps(candidates)}]})
            response.raise_for_status()
            return json.loads(response.json()["choices"][0]["message"]["content"]).get("index")
        except Exception:
            available = False
            return None
    return choose


def scan(send=None, choose=None):
    from sqlalchemy import select, delete
    from app.db.session import SessionLocal
    from app.models.user import User
    from app.models.finance import Workspace, Budget
    from app.models.notifications import Device, Event, Preferences
    from app.services.notification_rules import Options, quiet
    from app.services.notifications import clock, generate, personalize
    from app.services.finance import populate
    now = clock()
    counts = dict(sent=0, failed=0, expired=0)
    with SessionLocal() as db:
        owners = db.scalars(select(Workspace.user_id).join(Preferences,
            (Workspace.user_id==Preferences.user_id) & (Workspace.mode==Preferences.mode))).all()
        db.execute(delete(Device).where(Device.updated < now-timedelta(days=90)))
        db.commit()
    for uid in owners:
        try:
            with SessionLocal() as db:
                ws = db.get(Workspace,uid,with_for_update=True)
                row = db.get(Preferences,(uid,ws.mode),with_for_update=True)
                if not row:
                    continue
                prefs = Options.model_validate(row.options)
                populate(db,ws,now.date())
                generate(db,uid,ws.mode,prefs,now)
                mode = ws.mode
                db.commit()
                if choose and prefs.insights and prefs.aiHighlights:
                    insight = db.scalar(select(Event).filter_by(user_id=uid,mode=mode,
                        key=f"insights:{now.date()}",pending=True,read=False))
                    if insight and insight.title != "Assistant spending insight" and not quiet(prefs,now.hour):
                        personalize(db,insight,now,choose)
                if not send or quiet(prefs, now.hour):
                    continue
                devices = list(db.scalars(select(Device.token).where(Device.user_id==uid)))
                events = list(db.scalars(select(Event.id).where(Event.user_id==uid,Event.mode==mode,
                    Event.pending.is_(True),Event.read.is_(False),Event.created>=now-timedelta(hours=24))
                    .order_by(Event.created.desc()).limit(20)))
                db.commit()
                for eid in events:
                    retry = False
                    for token in devices:
                        e = db.get(Event,eid,populate_existing=True)
                        current = db.get(Device,token,populate_existing=True)
                        ws = db.get(Workspace,uid,populate_existing=True)
                        prefs = Options.model_validate(db.get(Preferences,(uid,mode),populate_existing=True).options)
                        fingerprint = sha256(token.encode()).hexdigest()
                        if (not e or not e.pending or e.read or not current or current.user_id!=uid
                            or ws.mode!=mode or fingerprint in e.delivered or not getattr(prefs,e.kind)
                            or quiet(prefs,clock().hour) or (e.budget and not db.get(Budget,e.budget))):
                            continue
                        message = payload(token,e,prefs.hideAmounts)
                        db.commit()
                        try:
                            status = send(message)
                        except Exception:
                            status = "failed"
                        if status == "failed":
                            retry = True
                        counts[status] += 1
                        if status=="sent":
                            e.delivered = [*e.delivered,fingerprint]
                        elif status=="expired":
                            db.execute(delete(Device).where(Device.token==token,Device.user_id==uid))
                        db.commit()
                    if not retry:
                        event = db.get(Event,eid)
                        if event:
                            event.pending = False
                            db.commit()
        except Exception as exc:
            print("Notification scan error:",type(exc).__name__)
            counts["failed"] += 1
    return counts


def main():
    if not os.getenv("DATABASE_URL"):
        print("Missing DATABASE_URL")
        return 2
    os.environ.update(APP_NAME="notifications",API_VERSION="1",MODEL_NAME="unused",
        CONFIDENCE_THRESHOLD="0",RATE_LIMIT="1/minute",ENVIRONMENT="scheduler",
        JWT_SECRET=secrets.token_urlsafe(32), JWT_ALGORITHM="HS256", GOOGLE_CLIENT_ID="unused")
    raw = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON","").strip()
    if not raw:
        print("Inbox only. Firebase secret is not configured.")
    key = os.getenv("GROQ_API_KEY", "").strip()
    counts = scan(sender(raw) if raw else None, highlight_selector(key) if key else None)
    print(counts)
    return int(bool(counts["failed"]))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print("Notification job failed:",type(exc).__name__)
        sys.exit(1)
