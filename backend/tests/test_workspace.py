from datetime import timedelta
from unittest.mock import patch
from test_security import AssistantFixture, settings
from app.services.budget_mail import run_once
from app.services.finance import today


class FinanceTest(AssistantFixture):
    def test_shared_threads(self):
        tid = "441712aa-eec9-4519-9e5b-3e57078cf404"
        self.request("finance", 3)
        history = lambda: self.request("chat-history", 3).json()["messages"]
        self.request("chat-insights", 3, body=dict(query="Top merchants", thread_id=tid))
        self.request("ai/chat", 3, body=dict(message="Savings rate", thread_id=tid))
        self.assertEqual([m["thread_id"] for m in history()], [tid]*4)
        self.assertTrue(history()[1]["insight"])
        self.request("chat-threads/"+tid, 2, method="DELETE", status=204)
        self.switch("manual")
        self.assertEqual(history(), [])
        self.request("chat-threads/"+tid, 3, method="DELETE", status=204)
        self.switch("demo")
        self.assertEqual(len(history()), 4)
        self.request("ai/chat", 3, body=dict(message="Savings rate"))
        self.request("chat-threads/"+tid, 3, method="DELETE", status=204)
        self.assertEqual([m["thread_id"] for m in history()], ["legacy"]*2)

    def test_external_scheduler(self):
        from app.services.budget_mail import enabled
        with patch.multiple(settings, BUDGET_EMAIL_EXTERNAL=True, BUDGET_EMAIL_ENABLED=False):
            self.assertFalse(enabled())
            self.assertTrue(self.request("finance", 3).json()["mailEnabled"])
        plan = dict(name="Reading", categories=[dict(category="Education", limit=100000)],
                    startDate=str(today()), endDate=str(today()+timedelta(days=10)), emailAlerts=True)
        for name in ("Books", "Tuition"):
            self.request("finance/budgets?mode=demo", 3, body=dict(plan, name=name), status=201)
        sent = []
        def transport(message):
            if "Books" in message.get_content():
                raise OSError("SMTP unavailable")
            sent.append(message)
        self.assertEqual(run_once(transport), {"sent": 1, "failed": 1})
        self.assertEqual(run_once(transport), {"sent": 0, "failed": 0})
        self.assertEqual(str(sent[0]["To"]), "3@example.invalid")

    def setUp(self):
        super().setUp()
        self.enterContext(patch.object(settings, "GROQ_ENABLED", False))
        self.enterContext(patch.object(settings, "TRANSACTION_STORAGE_TIMEZONE", None))
        self.enterContext(patch.object(settings, "SMTP_FROM", "demo@example.invalid"))

    def switch(self, mode):
        return self.request("finance/mode", 3, body={"mode": mode}, method="PUT").json()

    def test_shared_data(self):
        self.assertEqual(self.request("finance").json()["mode"], "manual")
        state = self.request("finance", 3).json()
        self.assertEqual(state["mode"], "demo")
        self.assertEqual(self.request("finance", 3).json(), state)
        demo = self.request("home", 3).json()
        self.assertGreater(demo["totalExpenses"], 0)
        self.assertIn("Demo data", self.request("ai/chat", 3, body={"message":"Show my spending"}).json()["text"])
        self.switch("manual")
        self.assertEqual(self.request("home", 3).json()["totalExpenses"], 0)
        self.assertEqual(self.request("chat-history", 3).json()["messages"], [])
        entry = dict(merchant="Bookstore", type="debit", category="Education", amount=125.50, date=str(today()))
        tx = self.request("finance/transactions", 3, body=entry, status=201).json()
        self.request("finance/transactions", 3, body=dict(entry, amount=-1), status=422)
        self.request("finance/transactions", 3, body=dict(entry, user_id=2), status=422)
        self.assertEqual(self.request("home", 3).json()["totalExpenses"], 125.50)
        self.assertIn("Bookstore", self.request("dashboard/transactions", 3).text)
        reply = self.request("chat-insights", 3, body={"query":"Show my spending this month"}).json()
        self.assertIn("125.50", reply["text"])
        self.request("finance/transactions/" + str(tx["id"]), 1, method="DELETE", status=404)
        plan = dict(name="Books", categories=[dict(category="Education", limit=200)],
                    startDate=str(today()), endDate=str(today()+timedelta(days=3)), emailAlerts=True)
        url = "finance/budgets?mode=manual"
        budget = self.request(url, 3, body=plan, status=201).json()
        self.assertEqual(self.request(url, 3).json()["summaries"][0]["remaining"], 74.5)
        self.assertIn("74.50", self.request("ai/chat", 3, body={"message":"Remaining budget?"}).text)
        out = []
        run_once(out.append)
        run_once(out.append)
        self.assertEqual(len(out), 3)
        self.assertTrue(all(str(m["To"])=="3@example.invalid" and "74.50" in m.get_content() for m in out))
        self.assertEqual(self.request(url, 1).json()["budgets"], [])
        self.switch("demo")
        self.request(url, 3, body=plan, status=409)
        self.assertEqual(self.request("finance/budgets?mode=demo", 3).json()["budgets"], [])
        self.assertEqual(self.request("home", 3).json()["totalExpenses"], demo["totalExpenses"])
        self.assertEqual(len(self.request("chat-history", 3).json()["messages"]), 2)
        self.switch("manual")
        self.request("finance/transactions/" + str(tx["id"]), 3, method="DELETE")
        self.request("finance/budgets/" + budget["id"] + "?mode=manual", 3, method="DELETE")
        self.assertEqual(self.request(url, 3).json()["budgets"], [])

    def test_import(self):
        self.request("finance", 3)
        payload = [dict(id="b1700000000000", name="Legacy", categories=[dict(category="Food", limit=90)],
                        startDate=str(today()), endDate=str(today()), emailAlerts=True)]
        route = "finance/budgets/import"
        self.request(route, 3, body=payload, status=409)
        self.switch("manual")
        for count in [1, 0]:
            self.assertEqual(self.request(route, 3, body=payload).json()["added"], count)
        result = self.request("finance/budgets?mode=manual", 3).json()
        self.assertFalse(result["budgets"][0]["emailAlerts"])
        run_once(self.fail)

    def test_schedule(self):
        from app.services.budget_mail import due
        sunday = today() + timedelta(days=6-today().weekday())
        start = sunday - timedelta(days=5)
        end = sunday + timedelta(days=10)
        data = dict(budget=dict(startDate=str(start), endDate=str(end), alertThresholds=[]), daysLeft=10)
        self.assertEqual(list(due(data, sunday, start))[0][0], f"weekly-{sunday}")
        self.assertEqual(list(due(data, end+timedelta(days=1), start))[0][0], "closed")

    def test_mail_transport(self):
        from app.services.budget_mail import deliver
        from email.message import EmailMessage
        msg = EmailMessage()
        msg["To"] = "account@example.invalid"
        with patch.object(settings, "SMTP_HOST", "smtp.example.invalid"), \
             patch.object(settings, "SMTP_PORT", 587), \
             patch("app.services.budget_mail.smtplib.SMTP") as smtp:
            deliver(msg)
            conn = smtp.return_value
            conn.starttls.assert_called_once()
            conn.login.assert_called_once()
            conn.send_message.assert_called_once_with(msg)
