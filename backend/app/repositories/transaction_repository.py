from sqlalchemy.orm import Session
from app.models.transaction import Transaction
from datetime import datetime, timezone
from app.models.user import User
from app.services.financial.engine import money


def parse_tx_date(dt_val) -> datetime:
    stamp = dt_val if isinstance(dt_val, datetime) else datetime.fromisoformat(dt_val)
    # New offset-bearing imports use a canonical UTC wall time in the legacy column.
    return stamp.astimezone(timezone.utc).replace(tzinfo=None) if stamp.tzinfo else stamp


def save_transaction(
    db: Session,
    transaction_data: dict,
):
    """Serialize matching imports for one owner under PostgreSQL READ COMMITTED."""
    user_id = transaction_data["user_id"]
    merchant = transaction_data.get("merchant", "")
    exact = money(str(transaction_data["amount"]))
    amount = float(exact)
    if money(str(amount)) != exact:
        raise ValueError("Legacy float would lose precision")
    tx_type = transaction_data.get("type", "")
    tx_date = parse_tx_date(transaction_data.get("transaction_date"))

    # Hold the lock through lookup and commit. Never persist SMS or a bank reference.
    db.query(User.id).filter(User.id == user_id).with_for_update().one()

    existing = (
        db.query(Transaction)
        .filter(Transaction.user_id == user_id)
        .filter(Transaction.merchant == merchant)
        .filter(Transaction.amount == amount)
        .filter(Transaction.type == tx_type)
        .filter(Transaction.transaction_date == tx_date)
        .first()
    )

    if existing:
        return existing

    # Create transaction with structured data only.
    # Note: message is explicitly NOT populated (persisted as None)
    transaction = Transaction(
        user_id=user_id,
        message=None,
        merchant=merchant,
        intent=transaction_data.get("intent", ""),
        amount=amount,
        type=tx_type,
        category=transaction_data.get("category", "Others"),
        confidence=float(transaction_data.get("confidence", 0.0)),
        source=transaction_data.get("source", "system"),
        transaction_date=tx_date,
    )

    db.add(transaction)
    db.commit()
    db.refresh(transaction)

    return transaction
