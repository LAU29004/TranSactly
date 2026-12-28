import unittest
from eval.merchants.metrics import metrics, compare
from eval.merchants.config import STRATEGIES


def result(expected, prediction, ms):
    return dict(expected=expected, prediction=prediction, ms=ms, calls=0, source="fixture")


class Scores(unittest.TestCase):
    def test_hand_computed(self):
        rows = [result("Food", "Food", 1), result("Food", "Food", 2),
                result("Food", "Travel", 3), result("Travel", "Others", 9)]
        scores = metrics(rows)
        self.assertEqual(scores["accuracy"], .5)
        self.assertEqual(scores["confusion"]["Food"]["Travel"], 1)
        self.assertEqual(scores["categories"]["Food"]["precision"], 1)
        self.assertAlmostEqual(scores["categories"]["Food"]["recall"], 2/3)
        self.assertAlmostEqual(scores["categories"]["Food"]["f1"], .8)
        self.assertEqual(scores["categories"]["Travel"]["f1"], 0)
        self.assertIsNone(scores["categories"]["Education"]["f1"])
        self.assertAlmostEqual(scores["macro_f1"], .4)
        self.assertAlmostEqual(scores["weighted_f1"], .6)
        self.assertEqual(scores["others_rate"], .25)
        self.assertEqual((scores["p50_ms"], scores["p95_ms"], scores["mean_ms"]), (2, 9, 3.75))

    def test_unlabelled(self):
        methods, reduction = compare([])
        self.assertIsNone(reduction)
        for scores in methods.values():
            for name in ("accuracy", "weighted_f1", "macro_f1", "p95_ms", "p50_ms", "live_cost_usd"):
                self.assertIsNone(scores[name])
            self.assertEqual(scores["actual_api_usd"], 0)

    def test_secondary_calls_are_counted(self):
        for count, expected in ((0, 1), (1, 0), (2, -1)):
            rows = [result("Food", "Food", 0) | dict(method=m, calls=c)
                    for m, c in zip(STRATEGIES, [0, 1, count])]
            self.assertEqual(compare(rows)[1], expected)
