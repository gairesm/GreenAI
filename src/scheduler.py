"""
Scheduler wrapper — entry point used by GitHub Actions and cron.

This module is intentionally thin: it simply calls main.run() and exits
with a non-zero code on failure so CI can detect problems.
"""

import logging
import sys
from pathlib import Path

# Ensure the repo root is on sys.path so `main` and `src` are importable
# regardless of how this script is invoked (e.g. python src/scheduler.py).
_repo_root = Path(__file__).resolve().parent.parent
if str(_repo_root) not in sys.path:
    sys.path.insert(0, str(_repo_root))

from main import run  # noqa: E402

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)

if __name__ == "__main__":
    success = run()
    sys.exit(0 if success else 1)
