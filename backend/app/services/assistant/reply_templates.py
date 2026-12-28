"""Fallback text built only from successful results in this request."""
from decimal import Decimal


def rupees(amount):
    return f"₹{Decimal(str(amount)):.2f}"


def empty_result(row):
    if "income" in row:
        return row.get("credits") == 0
    if "merchants" in row:
        return not row["merchants"]
    if "subscriptions" in row:
        return not row["subscriptions"]
    return "spend" in row and row.get("count") == 0


def template(results):
    lines = []
    for row in results:
        period = row["period"]
        label = ("All available history" if period.get("scope") == "all_history"
                 else f"{period['start_date']} to {period['end_date']}")
        parts = []
        if "income" in row:
            parts.append("No matching income records. Income: ₹0.00" if empty_result(row)
                         else f"Income: {rupees(row['income'])}")
        if "spend" in row:
            if empty_result(row):
                parts.append("No matching expenses.")
            parts.append(f"Total {row.get('category') or 'spending'}: {rupees(row['spend'])}")
            if not row.get("category"):
                groups = sorted(row.get("categories", {}).items(), key=lambda item: -Decimal(item[1]))
                parts.extend(f"{name}: {rupees(amount)}" for name, amount in groups)
            if row.get("anomaly"):
                alert = row["anomaly"]
                parts.append(f"Unusual expense at {alert['merchant']}: {rupees(alert['amount'])}")
        if "savings" in row:
            parts.append(f"Savings: {rupees(row['savings'])}")
            income = next((Decimal(r["income"]) for r in results
                           if r["period"] == period and "income" in r), None)
            if income:
                parts.append(f"Savings rate: {Decimal(row['savings']) * 100 / income:.1f}%")
        if "merchants" in row:
            parts.extend(f"{m['name']}: {rupees(m['amount'])}" for m in row["merchants"])
            if not row["merchants"]:
                parts.append("No matching merchant expenses.")
        if "subscriptions" in row:
            if empty_result(row):
                parts.append("No recurring subscriptions detected.")
            parts.append(f"Monthly subscription total: {rupees(row['monthlyTotal'])}")
            parts.extend(f"{s['name']}: {rupees(s['monthlyCost'])} per month" for s in row["subscriptions"])
        if parts:
            lines.append(label + "\n" + "\n".join(parts))
    return "\n\n".join(dict.fromkeys(lines)) or "I don't have verified figures for that request."
