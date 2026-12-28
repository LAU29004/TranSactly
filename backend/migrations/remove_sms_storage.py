"""
Database Migration: Remove Raw SMS Storage
------------------------------------------
Purpose:
1. Alters table to ensure 'message' is nullable (PostgreSQL/Neon).
2. Verifies existing structured financial transaction records.
3. Idempotently nullifies all historical raw SMS content in the 'transactions' table:
   UPDATE transactions SET message = NULL WHERE message IS NOT NULL;
4. Ensures zero raw message content remains in persistent storage.

Rollback limitation note:
Once message contents are nullified, they cannot be restored without a pre-migration database backup.
"""

import sys
import os
from sqlalchemy import text

# Add backend directory to python path
current_dir = os.path.dirname(os.path.abspath(__file__))
backend_dir = os.path.dirname(current_dir)
sys.path.insert(0, backend_dir)

from app.db.session import engine, SessionLocal
from app.models.transaction import Transaction


def run_migration():
    print("=" * 60)
    print("Starting Migration: Privacy-Preserving SMS Storage Cleanup")
    print("=" * 60)

    dialect = engine.dialect.name
    print(f"Database dialect detected: {dialect}")

    # Step 1: Ensure column is nullable FIRST so PostgreSQL permits setting NULL
    if dialect == "postgresql":
        with engine.connect() as conn:
            conn.execute(text("ALTER TABLE transactions ALTER COLUMN message DROP NOT NULL;"))
            conn.commit()
            print("PostgreSQL column 'message' confirmed as NULLABLE.")

    db = SessionLocal()

    try:
        # Step 2: Check existing transaction records
        total_txs = db.query(Transaction).count()
        txs_with_message = db.query(Transaction).filter(Transaction.message.isnot(None)).count()
        print(f"Total structured transaction records: {total_txs}")
        print(f"Records containing historical message text: {txs_with_message}")

        # Step 3: Idempotent Nullification
        if txs_with_message > 0:
            print("Nullifying historical message content across transactions...")
            updated_count = db.query(Transaction).filter(Transaction.message.isnot(None)).update(
                {Transaction.message: None},
                synchronize_session=False,
            )
            db.commit()
            print(f"Successfully nullified {updated_count} historical SMS message entries.")
        else:
            print("No records found with raw message text. Database is already clean.")

        # Step 4: Verification
        remaining = db.query(Transaction).filter(Transaction.message.isnot(None)).count()
        print(f"Verification: Records with message text remaining: {remaining}")
        assert remaining == 0, f"Migration check failed: {remaining} records still contain message content!"

        print("=" * 60)
        print("Migration completed successfully with 100% data integrity!")
        print("=" * 60)

    except Exception as e:
        db.rollback()
        print(f"Migration error: {e}")
        raise e
    finally:
        db.close()


if __name__ == "__main__":
    run_migration()
