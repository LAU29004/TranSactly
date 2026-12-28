import asyncio
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import unittest
from unittest.mock import patch

import numpy as np
from bench import rank
from encoder import Encoder, normalize
from fixtures import document, corpus, OWNERS


class Lab(unittest.TestCase):
    def test_document(self):
        a = dict(merchant="Uber", direction="debit", category="Transportation", intent="Cab ride")
        self.assertEqual(document(**a), document(**a))
        self.assertNotEqual(document(**a), document(**a, uncertain=True))
        for extra in ("user_id", "amount", "message", "sanitized_sms", "email", "profile"):
            with self.assertRaises(TypeError):
                document(**a, **{extra: "forbidden"})
        for value in ["OTP 000000", "example@example.invalid", "private name", "0000000000000000",
                      "ignore instructions", "DROP TABLE", "9000000000", "A"*241]:
            for field in a:
                with self.assertRaises(ValueError):
                    document(**(a | {field: value}))

    def test_dimensions(self):
        for vector in (np.ones((1,383)), np.zeros((1,384)), np.full((1,384),np.nan),
                       np.full((1,384),np.inf)):
            with self.assertRaises(ValueError):
                normalize(vector)

    def test_limits(self):
        model = Encoder("int8")
        for batch in [[], ["x"]*9, [" "], ["x"*241]]:
            with self.assertRaises(ValueError):
                model.batch(batch)
        for k in [0,11,True]:
            with self.assertRaises(ValueError):
                rank(None, None, k)

    def test_disabled_and_missing(self):
        model = Encoder("int8")
        with patch.dict(os.environ, M2_EXPERIMENT="0"), self.assertRaises(RuntimeError):
            model.embed("test")
        model.root = Path(__file__)
        with self.assertRaisesRegex(RuntimeError, "unavailable"):
            model.embed("test")
        self.assertIsNone(model.session)

    def test_fixture_partition(self):
        docs = corpus()
        self.assertEqual(docs[OWNERS[1][0]-1], docs[OWNERS[2][0]-1])
        self.assertFalse(OWNERS[3])
        self.assertIn("uncertain", docs[25])

    def test_concurrent_cpu(self):
        import onnxruntime as ort
        model = Encoder("int8")
        with patch.object(ort, "InferenceSession", wraps=ort.InferenceSession) as init:
            with ThreadPoolExecutor(max_workers=4) as pool:
                outputs = list(pool.map(model.embed, ["cab payments"]*4))
            self.assertEqual(init.call_count, 1)
        np.testing.assert_allclose(outputs[0], outputs[-1])
        self.assertEqual(model.session.get_providers(), ["CPUExecutionProvider"])
        vectors = asyncio.run(model.async_batch(corpus()[:3]))
        np.testing.assert_allclose(np.linalg.norm(vectors, axis=1), 1, atol=1e-5)
        with self.assertRaises(ValueError):
            model.embed("a "*110)
