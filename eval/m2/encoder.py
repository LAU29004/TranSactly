"""Offline CPU experiment only. No imports from the application."""
import asyncio
import hashlib
import os
import threading

import numpy as np
from acquire import CACHE, MODELS

FILES = {
    "mini": ("model.onnx", "6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452"),
    "int8": ("model_quint8_avx2.onnx", "b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21"),
    "bge": ("model.onnx", "828e1496d7fabb79cfa4dcd84fa38625c0d3d21da474a00f08db0f559940cf35"),
}
TOKENIZERS = {
    "mini": "be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037",
    "bge": "d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66",
}
PREFIX = "Represent this sentence for searching relevant passages: "


def verified(path, digest):
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != digest:
            raise ValueError("Bad artifact")
    return str(path)


def normalize(x):
    if x.ndim != 2 or not 1 <= len(x) <= 8 or x.shape[1] != 384 or not np.isfinite(x).all():
        raise ValueError("Invalid output")
    norms = np.linalg.norm(x, axis=1, keepdims=True)
    if not np.isfinite(norms).all() or (norms <= 0).any():
        raise ValueError("Invalid norm")
    return x / norms


class Encoder:
    def __init__(self, key):
        self.key = key
        base = "mini" if key == "int8" else key
        self.repo, self.revision = MODELS[base]
        self.root = CACHE / self.revision
        self.lock = threading.RLock()
        self.slots = threading.BoundedSemaphore(4)
        self.session = None

    def load(self):
        with self.lock:
            self._load()

    def _load(self):
        if os.getenv("M2_EXPERIMENT") != "1":
            raise RuntimeError("Disabled")
        if self.session is not None:
            return
        try:
            import onnxruntime as ort
            from tokenizers import Tokenizer
            base = "mini" if self.key == "int8" else self.key
            name, checksum = FILES[self.key]
            options = ort.SessionOptions()
            options.intra_op_num_threads = options.inter_op_num_threads = 1
            options.enable_cpu_mem_arena = False
            self.tokenizer = Tokenizer.from_file(verified(self.root/"tokenizer.json", TOKENIZERS[base]))
            self.tokenizer.no_truncation()
            self.tokenizer.enable_padding(pad_id=0, pad_token="[PAD]")
            self.session = ort.InferenceSession(verified(self.root/name, checksum), options,
                                                providers=["CPUExecutionProvider"])
        except Exception:
            raise RuntimeError("Offline embedding model unavailable") from None

    def batch(self, texts, query=False):
        if os.getenv("M2_EXPERIMENT") != "1":
            raise RuntimeError("Disabled")
        if not isinstance(texts, (list, tuple)) or not 1 <= len(texts) <= 8:
            raise ValueError("Batch size")
        if any(not isinstance(t, str) or not 1 <= len(t) <= 240 or not t.strip() for t in texts):
            raise ValueError("Input length")
        with self.lock:
            self.load()
            prefix = PREFIX if query and self.key == "bge" else ""
            rows = self.tokenizer.encode_batch([prefix + t for t in texts])
            if len(rows[0].ids) > 96:
                raise ValueError("Token limit")
            fields = {"input_ids": "ids", "attention_mask": "attention_mask", "token_type_ids": "type_ids"}
            inputs = {i.name: np.array([getattr(row, fields[i.name]) for row in rows], dtype=np.int64)
                      for i in self.session.get_inputs()}
            hidden = self.session.run(["last_hidden_state"], inputs)[0]
            mask = inputs["attention_mask"][:, :, None].astype(np.float32)
            if hidden.shape != (*mask.shape[:2], 384):
                raise ValueError("Invalid hidden states")
            pooled = hidden[:, 0] if self.key == "bge" else (hidden * mask).sum(1) / mask.sum(1)
            return normalize(pooled)

    def embed(self, text, query=False):
        return self.batch([text], query)[0]

    async def async_batch(self, texts, query=False):
        if not self.slots.acquire(blocking=False):
            raise RuntimeError("Busy")
        try:
            task = asyncio.create_task(asyncio.to_thread(self.batch, texts, query))
        except BaseException:
            self.slots.release()
            raise
        task.add_done_callback(lambda _: self.slots.release())
        return await asyncio.shield(task)


_lock = threading.Lock()
_singleton = None


def instance():
    global _singleton
    with _lock:
        if _singleton is None:
            _singleton = Encoder(os.environ["M2_MODEL"])
        return _singleton
