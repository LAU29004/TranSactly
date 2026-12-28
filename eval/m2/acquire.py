"""Only downloads data files from pinned upstream snapshots. No remote Python."""
import hashlib
import json
import os
from pathlib import Path
from urllib.request import urlopen

CACHE = Path(os.environ.get("M2_CACHE", Path.home()/".cache"/"centfluence-m2"))
MODELS = {
    "mini": ("sentence-transformers/all-MiniLM-L6-v2", "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"),
    "bge": ("BAAI/bge-small-en-v1.5", "5c38ec7c405ec4b44b94cc5a9bb96e735b38267a"),
}


def acquire(key):
    repo, revision = MODELS[key]
    root = CACHE / revision
    root.mkdir(parents=True, exist_ok=True)
    with urlopen(f"https://huggingface.co/api/models/{repo}/revision/{revision}?blobs=true", timeout=40) as response:
        files = {x["rfilename"]: x for x in json.load(response)["siblings"]}
    print(key, [k for k in files if k.endswith(".onnx")], flush=True)
    for name in ["tokenizer.json", "onnx/model.onnx", "onnx/model_quint8_avx2.onnx"]:
        if name not in files:
            continue
        path = root / Path(name).name
        if path.exists():
            continue
        info = files[name]
        with urlopen(f"https://huggingface.co/{repo}/resolve/{revision}/{name}", timeout=120) as r:
            data = r.read(info["size"] + 1)
        if len(data) != info["size"]:
            raise ValueError("Unexpected size")
        digest = hashlib.sha256(data).hexdigest()
        if "lfs" in info:
            if digest != info["lfs"]["sha256"]:
                raise ValueError("SHA mismatch")
        elif hashlib.sha1(f"blob {len(data)}\0".encode()+data).hexdigest() != info["blobId"]:
            raise ValueError("Git blob mismatch")
        path.write_bytes(data)
        print(key, path.name, len(data), digest, flush=True)


if __name__ == "__main__":
    for key in MODELS:
        try:
            acquire(key)
        except Exception as e:
            print(key, type(e).__name__, getattr(e, "code", None))
