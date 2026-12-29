"""Only validated arguments reach these read-only operations."""
from decimal import Decimal

from app.config.settings import settings
from app.services.finance_scope import storage_zone
from app.db.session import SessionLocal
from app.services.financial.engine import FinancialEngine, Filters, safe
from app.services.subscriptions.subscriptions_service import get_user_subscriptions
from .tool_schemas import TZ


class StorageZoneRequired(Exception):
    pass


def execute(principal, name, args, *, check_anomaly=False):
    if name == "get_subscriptions":
        data = get_user_subscriptions(principal.id)
        rows = data["subscriptions"]
        return {
            "period": {"scope": "all_history", "timezone": TZ},
            "monthlyTotal": data["monthlyTotal"], "yearlyTotal": data["yearlyTotal"],
            "count": len(rows),
            "subscriptions": [{"name": safe(r["name"]), "monthlyCost": r["monthlyCost"],
                               "status": r["status"], "renewalDate": r["renewalDate"]}
                              for r in rows[:20]],
        }

    if not (storage_zone.get() or settings.TRANSACTION_STORAGE_TIMEZONE):
        raise StorageZoneRequired
    period = args.period()
    result = {"period": {"start_date": args.start_date.isoformat(),
                         "end_date": args.end_date.isoformat(), "timezone": TZ}}
    filters = Filters(period=period, category=getattr(args, "category", None))
    return financial_result(principal, name, filters, result, getattr(args, "limit", None), check_anomaly)


def financial_result(principal, name, filters, result, limit, check_anomaly):
    with SessionLocal() as db:
        engine = FinancialEngine(db, principal, legacy_zone=(storage_zone.get() or settings.TRANSACTION_STORAGE_TIMEZONE))
        if name == "get_income":
            income = engine.aggregate("income", filters)
            return dict(result, income=str(income.result), credits=income.count)
        if name == "get_top_merchants":
            totals = engine.aggregate("merchant", filters)
            ranked = sorted(totals.result.items(), key=lambda pair: (-pair[1], pair[0]))
            return dict(result, count=totals.count,
                        merchants=[{"name": k, "amount": str(v)} for k, v in ranked[:limit]])
        if name != "get_spend":
            raise ValueError("Unsupported operation")
        spend = engine.aggregate("expenses", filters)
        groups = engine.aggregate("category", filters).result
        result.update(spend=str(spend.result), count=spend.count, category=filters.category,
                      categories={k: str(v) for k, v in groups.items()})
        if check_anomaly and spend.count:
            # Preserve the mobile three-times-average rule using scoped engine evidence.
            debits = Filters(period=filters.period, category=filters.category, direction="debit")
            offset = 0
            while True:
                rows = engine.search(debits, order="largest", offset=offset, limit=500)
                top = next((r for r in rows if r.kind == "expenses"), None)
                if top or len(rows) < 500:
                    break
                offset += len(rows)
            if top and top.amount * spend.count > 3 * spend.result:
                result["anomaly"] = {"merchant": top.merchant, "description": top.category,
                                     "amount": float(top.amount), "risk": "medium"}
        return result


def add_savings(result, previous):
    """Supply backend arithmetic only when both totals cover the same period."""
    for other in reversed(previous):
        if result["period"] != other["period"]:
            continue
        if ("income" in result and "spend" in other) or ("spend" in result and "income" in other):
            both = other | result
            if both["category"] is None:
                result["savings"] = str(Decimal(both["income"]) - Decimal(both["spend"]))
                return
