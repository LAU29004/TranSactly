from pathlib import Path

ROOT = Path(__file__).resolve().parent
TEMPLATE = ROOT / "data" / "merchants.csv"
REPORTS = ROOT / "reports"
FIELDS = ("merchant_id", "merchant_name", "transaction_type", "intent",
          "expected_category", "verified", "notes")
CATEGORIES = ("Food", "Shopping", "Travel", "Entertainment", "Income", "Transfer",
              "Bills", "Education", "Healthcare", "Utilities", "Home Improvement", "Others")
STRATEGIES = ("rules", "llm_mock", "hybrid_mock")
SEED = 42
