from datetime import datetime

from app.db.session import SessionLocal
from app.models.transaction import Transaction
from app.services.financial.engine import owned


def get_recent_transactions(

    user_id: int,

    limit: int = 20,

    start_date: str | None = None,

    end_date: str | None = None,
):
    db = SessionLocal()

    try:

        query = owned(user_id)
        if start_date:

            query = query.filter(
                Transaction.transaction_date
                >= datetime.fromisoformat(
                    start_date
                )
            )

        if end_date:

            query = query.filter(
                Transaction.transaction_date
                <= datetime.fromisoformat(
                    end_date
                )
            )

        transactions = db.scalars(
            query.order_by(Transaction.transaction_date.desc(), Transaction.id.desc()).limit(limit)
        ).all()

        return {

            "transactions": [

                {

                    "id":
                    tx.id,

                    "merchant":
                    tx.merchant,

                    "amount":
                    round(
                        tx.amount,
                        2,
                    ),

                    "category":
                    tx.category,

                    "type":
                    tx.type,

                    "date":
                    tx.transaction_date,
                }

                for tx in transactions
            ]
        }

    finally:

        db.close()