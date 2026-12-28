"""Synthetic claims and evidence only."""
from datetime import date
from decimal import Decimal
import unittest
from unittest.mock import patch

import test_security  # configure the isolated settings before importing app modules
from app.services.assistant.claim_parser import Unverified, extract_figures
from app.services.assistant.reply_verifier import verify, verified_reply

TODAY = date(2026, 3, 15)
FEB = dict(start_date="2026-02-01", end_date="2026-02-28", timezone="Asia/Kolkata")
JAN = dict(start_date="2026-01-01", end_date="2026-01-31", timezone="Asia/Kolkata")
SPEND = dict(period=FEB, spend="10000.00", categories={"Food": "4000", "Travel": "3500", "Shopping": "2500"})
INCOME = dict(period=FEB, income="15000", savings="5000")
MERCHANTS = dict(period=FEB, merchants=[dict(name="Maple Cafe", amount="3000"),
                                      dict(name="Paper House", amount="800")])


class Verification(unittest.TestCase):
    def reject(self, text, rows, reason=None):
        with self.assertRaises(Unverified) as error:
            verify(text, rows, TODAY)
        if reason:
            self.assertEqual(error.exception.reason, reason)

    def test_currency_forms(self):
        for token, amount in [("₹1,25,000", "125000"), ("INR 125,000", "125000"),
                              ("Rs. 12,34,567.89", "1234567.89"), ("-₹2,500", "-2500"),
                              ("₹-2,500", "-2500"), ("500 rupees", "500"),
                              ("₹1.5 lakh", "150000"), ("₹2 crore", "20000000")]:
            with self.subTest(token=token):
                self.assertEqual(extract_figures(token)[1][0].value, Decimal(amount))
                verify("Income: " + token, [dict(period=FEB, income=amount)], TODAY)
        for token in ("₹12,3,456", "₹1,00", "₹1.2.3", "₹1,000.011", "₹1,00,00"):
            self.reject(token, [SPEND])

    def test_amounts_and_labels(self):
        verify("Food ₹4,000, Travel ₹3500 and Shopping ₹2500.", [SPEND], TODAY)
        verify("Spending: ₹10,000.00. Income: INR 15,000. Savings ₹5000.", [SPEND, INCOME], TODAY)
        self.reject("Income: ₹10,000", [SPEND, INCOME], "AMOUNT_MISMATCH")
        self.reject("You spent ₹10,000 and saved ₹500", [SPEND], "UNSUPPORTED_AMOUNT")
        self.reject("Food ₹3500 and Travel ₹4000", [SPEND], "CATEGORY_MISMATCH")
        self.reject("Food:\n₹10,000", [SPEND], "CATEGORY_MISMATCH")
        self.reject("Food was the top merchant: ₹4000", [SPEND], "CATEGORY_MISMATCH")
        verify("Food:\n₹4,000", [SPEND], TODAY)
        self.reject("Healthcare: ₹2500", [SPEND], "CATEGORY_MISMATCH")
        self.reject("Cosmetics ₹10,000", [SPEND])
        self.reject("Your largest category was Shopping.", [SPEND], "RANKING_MISMATCH")
        verify("Food was your largest category.", [SPEND], TODAY)
        self.reject("You spent ₹10000", [], "NO_TOOL_EVIDENCE")

    def test_merchants(self):
        verify("Maple Cafe: ₹3000\nPaper House: ₹800", [MERCHANTS], TODAY)
        self.reject("Maple Cafe: ₹800", [MERCHANTS], "MERCHANT_MISMATCH")
        self.reject("Other Mart: ₹800", [MERCHANTS], "MERCHANT_MISMATCH")
        self.reject("Paper House was your top merchant", [MERCHANTS], "RANKING_MISMATCH")
        verify("Maple Cafe accounted for 30% of spending", [MERCHANTS, SPEND], TODAY)
        self.reject("Maple Cafe accounted for 30%", [MERCHANTS], "UNSUPPORTED_PERCENTAGE")

    def test_rounding_and_percentages(self):
        rows = [SPEND, INCOME]
        for text in ["Savings rate: 33.3%", "Food: ₹4000 (40%)", "Travel accounted for 35 percent",
                     "Savings ₹5,000 (33.33% of income)"]:
            verify(text, rows, TODAY)
        self.reject("Savings rate: 33.4%", rows, "PERCENTAGE_MISMATCH")
        self.reject("Travel represented 40% of spending.", rows, "PERCENTAGE_MISMATCH")
        self.reject("Savings: 33.33% of spending.", rows, "UNSUPPORTED_PERCENTAGE")
        self.reject("Food: 40% of income.", rows)
        self.reject("Income increased by 2%", rows, "UNSUPPORTED_PERCENTAGE")
        self.reject("Savings rate: 0%", [dict(INCOME, income="0")], "UNSUPPORTED_PERCENTAGE")
        self.reject("Expenses: ₹10,000.01", rows, "AMOUNT_MISMATCH")
        verify("Income approximately ₹15000", [dict(INCOME, income="15000.23")], TODAY)

    def test_comparison(self):
        rows = [dict(SPEND, period=JAN, spend="8000"), SPEND]
        verify("In February 2026, spending increased by 25%.", rows, TODAY)
        self.reject("In February 2026, spending decreased by 25%.", rows)
        self.reject("In February 2026, spending was ₹8000.", rows)
        self.reject("Spending ₹8,000", rows)
        verify("January 2026: ₹8000. February 2026: ₹10000", rows, TODAY)

    def test_periods_counts_and_scopes(self):
        for label in ["last month", "February 2026", "1 February 2026 to 28 February 2026",
                      "2026-02-01 to 2026-02-28"]:
            verify(f"{label}: Income ₹15000 across 12 credits.", [INCOME], TODAY)
        for label in ["this month", "January 2026", "yesterday", "today", "all available history",
                      "2026-02-01 to 2026-02-27", "2026-02-30"]:
            self.reject(f"{label}: ₹10,000", [SPEND], "PERIOD_MISMATCH")
        today = dict(start_date="2026-03-15", end_date="2026-03-15", timezone="Asia/Kolkata")
        verify("Today you spent ₹10,000", [dict(SPEND, period=today)], TODAY)
        sub = dict(period={"scope": "all_history"}, monthlyTotal=50, yearlyTotal=600,
                   subscriptions=[dict(name="Paper Club", monthlyCost=50)])
        verify("Monthly subscriptions: ₹50", [sub], TODAY)
        self.reject("Monthly subscriptions: ₹600", [sub])
        self.reject("Last month subscriptions: ₹50", [sub])
        self.reject("Paper Club costs ₹50 per year", [sub])
        verify("Income INR15000", [INCOME], TODAY)

    def test_verifier_error_fails_closed(self):
        with patch("app.services.assistant.reply_verifier.verify", side_effect=RuntimeError("private")), \
             self.assertLogs("centfluence AI", level="WARNING") as logs:
            answer = verified_reply("Wrong ₹99999", [SPEND], TODAY)
        self.assertIn("₹10000.00", answer)
        self.assertNotIn("99999", answer)
        self.assertEqual(logs.records[0].reason, "VERIFIER_ERROR")
        self.assertNotIn("private", str(logs.output))
