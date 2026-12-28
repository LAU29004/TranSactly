import json
import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path
import sys


def setup_logger():

    logging.basicConfig(

        level=logging.INFO,

        format=(
            "%(asctime)s | "
            "%(levelname)s | "
            "%(name)s | "
            "%(message)s"
        ),
    )

    return logging.getLogger(
        "centfluence AI"
    )


logger = setup_logger()


def request_logger(file_enabled=False):
    # The application event replaces access lines containing raw URLs and IPs.
    for name in ("uvicorn.access", "httpx", "httpcore", "groq", "slowapi", "limits"):
        library = logging.getLogger(name)
        library.disabled = True
        # Child loggers can still propagate even if the parent is disabled.
        library.propagate = False
        if not library.handlers:
            library.addHandler(logging.NullHandler())
    target = logging.getLogger("centfluence.requests")
    target.setLevel(logging.INFO)
    target.propagate = False
    if not target.handlers:
        target.addHandler(logging.StreamHandler(sys.stdout))
        if file_enabled:
            folder = Path(__file__).resolve().parents[2] / "logs"
            folder.mkdir(exist_ok=True)
            target.addHandler(RotatingFileHandler(folder / "requests.jsonl", maxBytes=5_000_000,
                                                 backupCount=3, encoding="utf8"))
    return target


def emit_request(record):
    logging.getLogger("centfluence.requests").info(json.dumps(record, separators=(",", ":"), allow_nan=False))
