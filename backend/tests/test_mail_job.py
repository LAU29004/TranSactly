import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class MailJobTest(unittest.TestCase):
    def test_standalone_job(self):
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as folder:
            env = {k: os.environ[k] for k in ("PATH", "SYSTEMROOT") if k in os.environ}
            env.update(DATABASE_URL="sqlite:///" + str(Path(folder) / "test.db"),
                       SMTP_HOST="fixture.invalid", SMTP_PORT="587", SMTP_USER="fixture")
            def run(*args):
                return subprocess.run([sys.executable, *args], cwd=root, env=env, timeout=30,
                                      text=True, capture_output=True)
            missing = run("send_budget_emails.py")
            self.assertEqual(missing.returncode, 2)
            self.assertIn("SMTP_PASSWORD", missing.stdout)
            env["SMTP_PASSWORD"] = "synthetic-secret"
            from sqlalchemy import create_engine
            from app.models.finance import Budget
            from app.models.user import User
            engine = create_engine(env["DATABASE_URL"])
            try:
                User.__table__.create(engine)
                Budget.__table__.create(engine)
            finally:
                engine.dispose()
            result = run("send_budget_emails.py")
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("SMTP accepted 0", result.stdout)
            self.assertNotIn(env["SMTP_PASSWORD"], result.stdout + result.stderr)
