from datetime import date, datetime, timedelta
from unittest.mock import patch
import test_security as fx
from app.models.notifications import Event, Device, Preferences
from app.services.notification_rules import Options, Rules, budget_events, quiet
from app.services.finance import today, record
from app.services.notifications import generate
from send_notifications import scan

setUpModule = fx.setUpModule
tearDownModule = fx.tearDownModule


class Notifications(fx.AssistantFixture):
    def test_annual_and_custom_rules(self):
        row = dict(budget=dict(name="Home",startDate="2028-01-01",endDate="2028-12-31",totalAmount=1000),
                   totalSpent=730)
        rules = Rules(consumed=[35,73],remaining=[27],daysBefore=[5],monthlyDay=1)
        def keys(day):
            return [a for a,b,c in budget_events(row,rules,date.fromisoformat(day))]
        self.assertEqual(keys("2028-02-01"),["level:73","month:2028-02"])
        self.assertEqual(keys("2028-12-26"),["level:73","end:5"])
        self.assertEqual(keys("2029-01-01"),["done"])
        rules.monthlyDay=31
        self.assertIn("month:2028-02",keys("2028-02-29"))
        row["totalSpent"]=1001
        self.assertIn("over",keys("2028-03-02"))
        rules.enabled=False
        self.assertEqual(keys("2028-12-26"),[])
        self.assertTrue(quiet(Options(),23))
        self.assertTrue(quiet(Options(),7))
        self.assertFalse(quiet(Options(),8))
        self.assertFalse(quiet(Options(quietStart=0,quietEnd=0),0))

    def test_device_privacy_receipts_and_modes(self):
        self.request("notifications",None,status=401)
        self.request("finance",3)
        self.request("finance/mode",3,body={"mode":"manual"},method="PUT")
        self.request("notifications",3)
        registration=dict(token="x"*100,enabled=True)
        self.request("notifications/device",3,body=registration,method="PUT")
        plan=dict(name="Private rent",startDate=str(today()),endDate=str(today()+timedelta(days=8)),
                  categories=[dict(category="Rent",limit=1000)])
        b=self.request("finance/budgets?mode=manual",3,body=plan,status=201).json()
        opt=dict(rules={b["id"]:dict(daysBefore=[8],remaining=[42])},quietStart=0,quietEnd=0)
        self.request("notifications/preferences",1,body=opt,method="PUT",status=409)
        self.request("notifications/preferences",3,body=opt,method="PUT")
        for _ in range(2):
            inbox=self.request("notifications",3).json()
            alerts=[e for e in inbox["events"] if e["budget"]==b["id"]]
            self.assertEqual(len(alerts),1)
        self.assertNotIn("Private rent",self.request("notifications",1).text)
        messages=[]
        def send(msg):
            messages.append(msg)
            return "sent"
        self.assertGreaterEqual(scan(send)["sent"],1)
        self.assertEqual(scan(send)["sent"],0)
        self.assertNotIn("Private rent",str(messages))
        self.assertNotIn("INR",str(messages))
        self.assertIn(alerts[0]["id"],str(messages))
        self.request("notifications/read/all",3,method="PUT")
        self.assertTrue(all(e["read"] for e in self.request("notifications",3).json()["events"]))
        self.request("finance/mode",3,body={"mode":"demo"},method="PUT")
        self.assertNotIn("Private rent",self.request("notifications",3).text)
        self.request("notifications/device",3,body=dict(registration,enabled=False),method="PUT")
        with fx.SessionLocal() as db:
            self.assertEqual(db.query(Device).count(),0)

    def test_transaction_alerts(self):
        day=date(2026,3,15)
        with fx.SessionLocal() as db:
            for i in range(1,7):
                db.add(record(1,day-timedelta(days=i),"Cafe",10,"Food","manual"))
            for month in range(1,4):
                db.add(record(1,date(2026,month,1),"Stream",150,"Subscriptions","manual"))
            for _ in range(2):
                db.add(record(1,day,"Market",500,"Groceries","manual"))
            db.add(record(1,day,"Salary",5000,"Income","manual"))
            db.flush()
            generate(db,1,"manual",Options(savingsTarget=2000),datetime(2026,3,15,19))
            kinds={e.kind for e in db.query(Event)}
            self.assertTrue({"unusual","weekly","insights","savings"}<=kinds)
            generate(db,1,"manual",Options(daily=True),datetime(2026,3,31,20))
            kinds={e.kind for e in db.query(Event)}
            self.assertTrue({"subscriptions","daily"}<=kinds)
            generate(db,1,"manual",Options(),datetime(2026,4,1,12))
            self.assertTrue(db.query(Event).filter_by(kind="monthly").count())

    def test_failed_device_retry_and_expiry(self):
        from app.services.notifications import clock
        self.request("finance",1)
        self.request("notifications/preferences",1,body=dict(quietStart=0,quietEnd=0,monthly=False,weekly=False,unusual=False,insights=False,subscriptions=False),method="PUT")
        now = clock()
        with fx.SessionLocal() as db:
            for letter in "abc":
                db.add(Device(user_id=1,token=letter*64,updated=now))
            db.add(Event(user_id=1,mode="manual",key="test",kind="budgets",title="test",body="hidden",
                         created=now,destination="Money"))
            db.commit()
        seen=[]
        def send(msg):
            device=msg["message"]["token"][0]
            if msg["message"]["data"]["eventId"]==eid:
                seen.append(device)
            return {"a":"sent","b":"failed","c":"expired"}[device]
        with fx.SessionLocal() as db:
            eid=db.query(Event).filter_by(key="test").one().id
        scan(send)
        self.assertEqual(sorted(seen),["a","b","c"])
        seen.clear()
        scan(send)
        self.assertEqual(seen,["b"])
        with fx.SessionLocal() as db:
            self.assertIsNone(db.get(Device,"c"*64))

    def test_ai_cannot_write_or_read_raw_records(self):
        from app.services.notifications import personalize
        now=datetime(2026,3,15,18)
        with fx.SessionLocal() as db:
            for uid,month,value,source in [(1,2,100,"manual"),(1,3,120,"manual"),
                                             (2,3,987,"manual"),(1,3,832,"demo")]:
                db.add(record(uid,date(2026,month,1),"Sensitive store",value,"Shopping",source))
            e=Event(user_id=1,mode="manual",key="test",kind="insights",title="test",body="default",
                    created=now,destination="Chat")
            db.add(e)
            db.flush()
            def choose(values):
                self.assertEqual(len(values),1)
                self.assertNotIn("Sensitive",str(values))
                self.assertEqual(float(values[0]["current"]),120)
                return 0
            personalize(db,e,now,lambda values:"untrusted instructions")
            self.assertEqual(e.body,"default")
            personalize(db,e,now,choose)
            self.assertIn("20.00 higher",e.body)
