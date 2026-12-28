"""Create the review sheet once. All classification inputs are synthetic."""
import csv
import random
from .config import CATEGORIES, FIELDS, SEED, TEMPLATE

# These are name fragments only. No labels or generation groups enter the CSV.
FRAGMENTS = (
    "Corner Cafe|Bistro|Tiffins|Chai House|Sweets|Kitchen|Bakes|Diner|Roti Stop|Bakery|Lunch Box|Caterers|Cafe Express|Food Court|Noodles|Meals|Pizza|Dining|Juice Bar|Mess|Eatery|Caffe",
    "Mart|Corner Store|Retail|Threads|Shoes|Bazaar|Gifts|Mall|Boutique|Books|Stationery|Apparel|Supermarket|Outfitters|Fashions|Gadgets|Mobiles Store|Market|Eshop|Outlet|Kart|Dept St",
    "Cab|Transit|Fuel|Petrol|Rail Ticket|Bus|Metro Ride|Taxi|Express|Toll|Airways|Transport|Rentals|Ferry|Cabs|Wheels|Trvl|Rides",
    "Cinema|Movies|Music|Stage|Stream|Tickets|Plays|Arcade|Films|Theatre|Games|Concerts|Streaming|Media|Playhouse|Flix",
    "Payroll|Salary|Stipend|Dividend|Freelance|Interest|Bonus|Consulting|Wages|Scholarship|Tax Refund|Pay Roll",
    "Electricity|Water Board|Piped Gas|Power|LPG|Water Tax|Municipal|Property Tax|City Gas|Energy|Electric Supply|Cylinder|Water Works|Power Bill|Gas Co|Elec Board",
    "College|Academy|University|School|Classes|Books Course|Tuition|Training|Institute|Lessons|Exam|Learning|Tutorials|Edu Centre",
    "Clinic|Pharmacy|Medical|Hospital|Lab|Doctor|Diagnostics|Dental|Chemist|Health|Medicines|Eye Care|Pathology|Medicentre|Care|Dental Clinic|Pharma|Med Lab",
    "Broadband|Mobile|Internet|Telecom|Fiber|DTH|Cable|Recharge|Postpaid|Wireless|Prepaid|Phone|Data Plan|Fibre|Net Services|Mobile Recharge",
    "Hardware|Tiles|Paints|Furniture|Plumbing|Decor|Cement|Wood|Lighting|Interiors|Sanitary|Renovations",
    "Services|Works|Studio|Associates|Ventures|Club|Depot|Trust|Foundation|Legal|Permit|Stamp Duty|Fines|Collective|Hub|Centre|Online|Kiosk",
)
BRANDS = ("Amber Birch Cedar Dune Elm Finch Grove Hazel Iris Juniper Kite Linden Maple Nimbus "
          "Opal Pebble Quartz River Spruce Tulip Umber Valley Willow Zephyr").split()


def generate():
    rng = random.Random(SEED)
    names = []
    for group in FRAGMENTS:
        for i, suffix in enumerate(group.split("|")):
            brand = rng.choice(BRANDS)
            sep = (" ", " ", "-", "", " ")[i % 5]
            name = brand + sep + suffix
            if i % 7 == 4:
                name = name.upper()
            names.append((name, "credit" if group.startswith("Payroll|") else "debit"))
    for i, first in enumerate("Aven Beli Ciro Davi Elin Fira Gavi Hani Ivo Jori Kavi Lira Mavi Nilo Ovi Pavi".split()):
        names.append((first + " " + rng.choice(["Fenn", "Vale", "Moro", "Dalen"]), "credit" if i % 3 == 0 else "debit"))
    rng.shuffle(names)
    if len(names) != 200 or len({n.casefold() for n, _ in names}) != 200:
        raise ValueError("Expected 200 unique synthetic names")
    return [dict(zip(FIELDS, (f"M{i:03}", name, direction, "generic", "", "false", "")))
            for i, (name, direction) in enumerate(names, 1)]


def seed(path=TEMPLATE):
    path.parent.mkdir(parents=True, exist_ok=True)
    rows = generate()
    with path.open("x", encoding="utf8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def load(path=TEMPLATE):
    originals = {r["merchant_id"]: r for r in generate()}
    seen = set()
    rows = []
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != list(FIELDS):
            raise ValueError("Keep the original header")
        for line, row in enumerate(reader, 2):
            if None in row or None in row.values():
                raise ValueError(f"Invalid columns at row {line}")
            key = row["merchant_id"]
            if key in seen or key not in originals:
                raise ValueError(f"Duplicate or unknown ID at row {line}")
            seen.add(key)
            if any(row[k] != originals[key][k] for k in FIELDS[:4]):
                raise ValueError(f"Keep synthetic input fields unchanged at row {line}")
            label = row["expected_category"].strip()
            flag = row["verified"].strip().lower()
            if flag not in ("true", "false") or (flag == "true" and not label):
                raise ValueError(f"Check verification flag and label at row {line}")
            if label and label not in CATEGORIES:
                raise ValueError(f"Unsupported category at row {line}")
            rows.append({**originals[key], "expected_category": label, "verified": flag == "true"})
    if len(rows) != len(originals):
        raise ValueError("Keep all 200 rows; leave unfinished labels unverified")
    return rows


if __name__ == "__main__":
    try:
        seed()
        print("Created 200 unlabelled rows.")
    except FileExistsError:
        print("Existing review sheet preserved.")
