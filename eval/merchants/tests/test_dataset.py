import csv
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from eval.merchants.config import FIELDS
from eval.merchants.seed import generate, load, seed


class Dataset(unittest.TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(TemporaryDirectory())) / "review.csv"
        seed(self.path)

    def update(self, rows):
        with self.path.open("w", encoding="utf8", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=FIELDS)
            writer.writeheader()
            writer.writerows(rows)

    def test_reproducible_and_blank(self):
        rows = generate()
        self.assertEqual(rows, generate())
        self.assertEqual(len(rows), 200)
        self.assertEqual(len({r["merchant_name"].casefold() for r in rows}), 200)
        self.assertEqual(len({r["merchant_id"] for r in rows}), 200)
        self.assertEqual({r["transaction_type"] for r in rows}, {"credit", "debit"})
        self.assertTrue(all(not r["verified"] and not r["expected_category"] for r in load(self.path)))

    def test_label_survives_reseed_and_reordering(self):
        rows = generate()
        rows[0].update(expected_category="Others", verified="TRUE", notes="Review only")
        self.update(rows[::-1])
        original = self.path.read_bytes()
        with self.assertRaises(FileExistsError):
            seed(self.path)
        self.assertEqual(self.path.read_bytes(), original)
        last = load(self.path)[-1]
        self.assertTrue(last["verified"])
        self.assertEqual(last["expected_category"], "Others")
        self.assertNotIn("Review only", str(last))

    def test_invalid_sheet(self):
        for change in [dict(merchant_id="M002"), dict(merchant_name="Not a fixture"),
                       dict(expected_category="Misc"), dict(verified="true"), dict(verified="maybe"),
                       dict(transaction_type="cash"), dict(intent="edited")]:
            with self.subTest(change=change):
                rows = generate()
                rows[0].update(change)
                self.update(rows)
                with self.assertRaises(ValueError):
                    load(self.path)
        self.update(generate()[:-1])
        with self.assertRaises(ValueError):
            load(self.path)
