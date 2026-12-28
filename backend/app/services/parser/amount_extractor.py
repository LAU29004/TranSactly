
import re
from app.services.financial.engine import money


AMOUNT_PATTERNS = [

    r"(?:rs\.?|inr|₹)\s*(\d+(?:,\d{3})*(?:\.\d+)?)",

    r"(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:rs\.?|inr|₹)",
]


def extract_amount(
    message: str,
):

    for pattern in AMOUNT_PATTERNS:

        match = re.search(
            pattern,
            message,
            re.IGNORECASE,
        )

        if match:

            amount = (
                match.group(1)
                .replace(",", "")
            )

            exact = money(amount)
            legacy = float(exact)
            if money(str(legacy)) != exact:
                raise ValueError("Legacy amount precision exceeded")
            return legacy

    return 0.0
