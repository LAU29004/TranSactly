from app.db.database import (
    engine,
)

from app.db.base import (
    Base,
)

# Import all models so foreign keys resolve properly
import app.db.base_imports
from app.models.merchant_memory import (
    MerchantMemory,
)

Base.metadata.create_all(
    bind=engine
)
print("All database tables created successfully.")
