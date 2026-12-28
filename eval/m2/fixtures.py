"""Hand-authored judgments. IDs are 1-based positions, never model outputs."""
from hashlib import sha256

ROWS = [
    ("Swiggy", "Food", "Food delivery"),
    ("Zomato", "Food", "Online order"),
    ("S W G Y", "Food", "Food delivery"),
    ("Blue Plate", "Restaurant", "Dining"),
    ("Tiffin Cafe", "Restaurant", "Dining"),
    ("Big Basket", "Groceries", "Shopping"),
    ("Fresh Mart", "Groceries", "Shopping"),
    ("Uber", "Transportation", "Cab ride"),
    ("OLA CABS", "Transportation", "Taxi"),
    ("Metro", "Transportation", "Train pass"),
    ("HPCL", "Fuel", "Petrol"),
    ("Indian Oil", "Fuel", "Fuel purchase"),
    ("Apollo", "Healthcare", "Pharmacy"),
    ("Med Plus", "Healthcare", "Medicines"),
    ("Classroom", "Education", "Tuition"),
    ("Netflix", "Entertainment", "Monthly subscription"),
    ("Prime", "Entertainment", "Monthly subscription"),
    ("Prime", "Shopping", "Online order"),
    ("Power Grid", "Utilities", "Electricity bill"),
    ("IRCTC", "Travel", "Train booking"),
    ("Sky Air", "Travel", "Flight booking"),
    (None, "Rent", "House rent"),
    ("UPI", "Transfer", "Transfer"),
    (None, "Income", "Salary"),
    ("Prime", "Income", "Refund"),
    ("XP", None, None),
    ("Swiggy", "Food", "Food delivery"),
    ("Apollo", "Shopping", "Pharmacy"),  # deliberately noisy label
    ("Metro", "Groceries", "Shopping"),
    ("Stream Box", "Subscriptions", "Music"),
]
QUERIES = [
    ("Eating outside", {4, 5}),
    ("Find my online food orders", {1, 2, 3, 27}),
    ("Show travel related expenses", {20, 21}),
    ("Payments for commuting", {8, 9, 10}),
    ("Monthly entertainment subscriptions", {16, 17}),
    ("Expenses related to medicines", {13, 14, 28}),
    ("Buying groceries", {6, 7, 29}),
    ("Petrol bharne ka kharcha", {11, 12}),
    ("Show my cab payments", {8, 9}),
    ("Ghar ka kiraya", {22}),
    ("Electricity charges", {19}),
    ("Money received from work", {24}),
    ("Refunds on orders", {25}),
    ("Fees for studying", {15}),
    ("UPI transfers", {23}),
    ("Shopping at Prime", {18}),
    ("Music subscription", {30}),
    ("Unclassified transactions", {26}),
]
EXACT_EXCLUDED = ["Total spending last week", "How much salary in March?"]
VERSION = "synthetic-v1"


def document(*, merchant, category, intent, direction, uncertain=False):
    # Closed synthetic vocabulary. No passthrough of arbitrary text or metadata.
    if (merchant, category, intent) not in ROWS or direction not in ("credit", "debit"):
        raise ValueError("Unsupported synthetic fields")
    if type(uncertain) is not bool:
        raise ValueError("Invalid uncertainty")
    labels = [direction + " transaction.", "Merchant: " + (merchant or "unknown") + "."]
    for field, value in [("category", category), ("intent", intent)]:
        labels.append("Inferred " + field + ": " + (value or "unknown") + ".")
    if uncertain:
        labels.append("Classification uncertain.")
    result = " ".join(labels)
    if len(result) > 200:
        raise ValueError("Document too long")
    return result, sha256((VERSION + "\n" + result).encode()).hexdigest()


def corpus():
    return [document(merchant=m, category=c, intent=i,
                     direction="credit" if idx in (24, 25) else "debit",
                     uncertain=idx in (3, 26, 28))[0]
            for idx, (m, c, i) in enumerate(ROWS, 1)]


# Owner 2 intentionally shares an identical example. No authentication simulation.
OWNERS = {1: tuple(range(1, 31)), 2: (1, 9), 3: ()}
