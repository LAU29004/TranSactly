"""Process-only memory probe. Reuse synthetic settings, never start a server."""
from pathlib import Path
import sys
from concurrent.futures import ThreadPoolExecutor
import psutil
import time

if __name__ == "__main__":
    root = Path(__file__).resolve().parents[2] / "backend"
    sys.path[:0] = [str(root/"tests"), str(root)]
    print("python", psutil.Process().memory_info().rss / 2**20)
    import test_security
    assert test_security.settings.DATABASE_URL == "sqlite://"
    from bench import memory
    from encoder import instance
    from fixtures import corpus
    print("app loaded", memory())
    model = instance()
    start = time.perf_counter()
    model.embed("cab payments", query=True)
    print("first query ms", round((time.perf_counter()-start)*1000, 2), memory())
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(model.batch, [corpus()[:4]]*8))
    print("after four callers", memory())
