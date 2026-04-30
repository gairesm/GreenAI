"""
Green AI LATAM — Weekly Literature Monitor
Orchestrates search → score → dedup → Notion push.

Usage:
    python main.py
"""

import logging
import os
import sys
from datetime import date
from pathlib import Path

from dotenv import load_dotenv

# Load .env before importing any src module (which may read env vars at import)
load_dotenv()

from src.dedup import deduplicate
from src.notion_push import push_papers, push_weekly_digest
from src.scoring import score_and_filter
from src.search import run_all_searches

LOG_FILE = "literature_monitor.log"

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler(LOG_FILE, encoding="utf-8"),
    ],
)
logger = logging.getLogger(__name__)


def run() -> bool:
    """Execute the full monitor pipeline.

    Returns True on success, False if a critical error occurred.
    """
    run_date = date.today().isoformat()
    logger.info("=== Literature Monitor run started: %s ===", run_date)

    try:
        # 1. Search all APIs
        raw_papers = run_all_searches()
        logger.info("Search complete: %d raw results", len(raw_papers))

        # 2. Score and filter (discard < 3)
        scored_papers = score_and_filter(raw_papers)
        logger.info("After scoring: %d papers remain (threshold ≥ 3)", len(scored_papers))

        # 3. Deduplicate
        unique_papers = deduplicate(scored_papers)
        logger.info("After dedup: %d unique papers", len(unique_papers))

        # 4. Push to Notion
        push_stats = push_papers(unique_papers)
        logger.info(
            "Notion push complete — added: %d, skipped: %d, failed: %d",
            push_stats["added"],
            push_stats["skipped"],
            push_stats["failed"],
        )

        # 5. Create weekly digest
        push_weekly_digest(unique_papers, run_date, push_stats)

        logger.info("=== Literature Monitor run finished: %s ===", run_date)
        return True

    except Exception as exc:
        logger.critical("Unhandled exception in run(): %s", exc, exc_info=True)
        return False


if __name__ == "__main__":
    success = run()
    sys.exit(0 if success else 1)
