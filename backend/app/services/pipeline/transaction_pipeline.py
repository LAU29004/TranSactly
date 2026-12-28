from app.services.cleaner.sms_cleaner import clean_message
from app.services.parser.amount_extractor import extract_amount
from app.services.parser.transaction_type import detect_transaction_type
from app.services.parser.merchant_extractor import extract_merchant
from app.services.intelligence.intent_engine import detect_intent
from app.services.intelligence.decision_engine import categorize_transaction

from app.db.session import SessionLocal
from app.repositories.transaction_repository import save_transaction


def process_single_transaction(
    sms_data,
    user_id: int,
):
    # Support both Pydantic SMSItem objects and dicts
    if hasattr(sms_data, "sanitized_sms"):
        message = sms_data.sanitized_sms
        sms_date = sms_data.date
    elif isinstance(sms_data, dict):
        message = sms_data.get("sanitized_sms") or sms_data.get("message", "")
        sms_date = sms_data.get("date", "")
    else:
        message = getattr(sms_data, "message", "")
        sms_date = getattr(sms_data, "date", "")

    db = SessionLocal()

    try:
        # -------------------------
        # CLEANING LAYER
        # -------------------------
        cleaned = clean_message(message)

        if not cleaned:
            return None

        # -------------------------
        # PARSER LAYER
        # -------------------------
        merchant = extract_merchant(cleaned)
        amount = extract_amount(cleaned)
        transaction_type = detect_transaction_type(cleaned)

        # -------------------------
        # INTENT LAYER
        # -------------------------
        intent = detect_intent(cleaned)

        # -------------------------
        # AI DECISION LAYER
        # -------------------------
        decision = categorize_transaction(
            db=db,
            user_id=user_id,
            message=cleaned,
            merchant=merchant,
            intent=intent,
            transaction_type=transaction_type,
        )


        # -------------------------
        # FINAL STRUCTURED OBJECT (Without raw or sanitized SMS text)
        # -------------------------
        result = {
            "user_id": user_id,
            "merchant": merchant,
            "intent": intent,
            "amount": amount,
            "type": transaction_type,
            "category": decision["category"],
            "confidence": decision["confidence"],
            "source": decision["source"],
            "transaction_date": sms_date,
        }

        # -------------------------
        # DATABASE PERSISTENCE
        # -------------------------
        saved_tx = save_transaction(
            db=db,
            transaction_data=result,
        )

        if saved_tx and hasattr(saved_tx, "id"):
            result.update(id=saved_tx.id, category=saved_tx.category,
                          confidence=saved_tx.confidence, source=saved_tx.source,
                          intent=saved_tx.intent)

        return result

    finally:
        db.close()


def process_transactions(
    messages,
    user_id: int,
):
    results = []

    for message in messages:
        parsed = process_single_transaction(
            message,
            user_id,
        )

        if parsed:
            results.append(parsed)


    return results
