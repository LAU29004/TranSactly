from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
TODAY = date(2026, 3, 15)
TZ = "Asia/Kolkata"
SEED = 42
MODEL = "llama-3.3-70b-versatile"
