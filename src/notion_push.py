"""
Notion API integration for the Green AI LATAM Literature Monitor.

Pushes each paper as a new page in the configured database, skipping
papers whose DOI or URL already exists.  After all papers are pushed,
creates a weekly digest summary page.
"""

import logging
import os
import time
from datetime import date
from typing import Any

import requests

logger = logging.getLogger(__name__)

NOTION_API_BASE = "https://api.notion.com/v1"
NOTION_VERSION = "2022-06-28"
TIMEOUT = 30
MAX_RETRIES = 3

CLUSTER_OPTION_COLORS = {
    "green_ai_compute": "green",
    "latam_infrastructure": "blue",
    "grid_carbon": "yellow",
    "compute_as_asset": "purple",
    "regulation_policy": "red",
}

TIER_COLORS = {
    "TIER 1": "red",
    "TIER 2": "yellow",
    "TIER 3": "gray",
}


def _headers() -> dict[str, str]:
    api_key = os.environ.get("NOTION_API_KEY", "")
    return {
        "Authorization": f"Bearer {api_key}",
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
    }


def _request(method: str, path: str, **kwargs: Any) -> dict | None:
    """Make an authenticated Notion API request with retry logic."""
    url = NOTION_API_BASE + path
    kwargs.setdefault("timeout", TIMEOUT)
    for attempt in range(MAX_RETRIES):
        try:
            resp = requests.request(method, url, headers=_headers(), **kwargs)
            if resp.status_code == 429:
                retry_after = int(resp.headers.get("Retry-After", 2 ** attempt))
                logger.warning("Notion rate-limited – waiting %ss", retry_after)
                time.sleep(retry_after)
                continue
            resp.raise_for_status()
            return resp.json()
        except requests.exceptions.HTTPError as exc:
            status = exc.response.status_code if exc.response is not None else 0
            if status >= 500:
                wait = 2 ** attempt
                logger.warning("Notion HTTP %s – retrying in %ss", status, wait)
                time.sleep(wait)
            else:
                logger.error("Notion HTTP error %s: %s", status, exc)
                return None
        except requests.exceptions.RequestException as exc:
            wait = 2 ** attempt
            logger.warning("Notion request error (attempt %d): %s – retrying in %ss", attempt + 1, exc, wait)
            time.sleep(wait)
    logger.error("Notion: all retries exhausted for %s %s", method, path)
    return None


# ---------------------------------------------------------------------------
# Existence check
# ---------------------------------------------------------------------------

def _fetch_existing_identifiers(database_id: str) -> tuple[set[str], set[str]]:
    """Return (doi_set, url_set) of all papers already in the database."""
    doi_set: set[str] = set()
    url_set: set[str] = set()
    has_more = True
    start_cursor: str | None = None

    while has_more:
        body: dict[str, Any] = {"page_size": 100}
        if start_cursor:
            body["start_cursor"] = start_cursor

        data = _request("POST", f"/databases/{database_id}/query", json=body)
        if data is None:
            break

        for page in data.get("results", []):
            props = page.get("properties", {})
            url_prop = props.get("URL", {})
            url_val = url_prop.get("url") or ""
            if url_val:
                url_set.add(url_val.strip().lower())

            # DOI is stored in the title or a rich_text property named DOI
            doi_prop = props.get("DOI", {})
            rich = doi_prop.get("rich_text", [])
            if rich:
                doi_val = rich[0].get("plain_text", "").strip().lower()
                if doi_val:
                    doi_set.add(doi_val)

        has_more = data.get("has_more", False)
        start_cursor = data.get("next_cursor")

    return doi_set, url_set


# ---------------------------------------------------------------------------
# Page builders
# ---------------------------------------------------------------------------

def _rich_text(text: str, max_len: int = 2000) -> list[dict]:
    """Return a Notion rich_text array for plain text (truncated to max_len)."""
    return [{"type": "text", "text": {"content": text[:max_len]}}]


def _multi_select_options(values: list[str]) -> list[dict]:
    return [{"name": v} for v in values]


def _build_paper_properties(paper: dict) -> dict:
    """Build Notion page properties dict for a paper."""
    authors_str = ", ".join(paper.get("authors") or [])
    pub_date = paper.get("pub_date") or ""
    today = date.today().isoformat()

    props: dict[str, Any] = {
        "Title": {
            "title": _rich_text(paper.get("title") or "Untitled")
        },
        "Authors": {
            "rich_text": _rich_text(authors_str)
        },
        "Source": {
            "rich_text": _rich_text(paper.get("source") or "")
        },
        "Cluster Tags": {
            "multi_select": _multi_select_options(paper.get("clusters") or [])
        },
        "Relevance Score": {
            "number": paper.get("relevance_score", 0)
        },
        "Priority Tier": {
            "select": {"name": paper.get("priority_tier", "TIER 3")}
        },
        "Status": {
            "select": {"name": "Unread"}
        },
        "Added On": {
            "date": {"start": today}
        },
    }

    if pub_date:
        props["Date"] = {"date": {"start": pub_date}}

    url = paper.get("url") or ""
    if url:
        props["URL"] = {"url": url}

    doi = paper.get("doi") or ""
    if doi:
        props["DOI"] = {"rich_text": _rich_text(doi)}

    return props


def _build_paper_body(abstract: str) -> list[dict]:
    """Build Notion page body blocks containing the abstract."""
    if not abstract:
        return []
    # Notion text blocks have a 2000-char limit; chunk if needed
    blocks: list[dict] = [
        {
            "object": "block",
            "type": "heading_2",
            "heading_2": {"rich_text": [{"type": "text", "text": {"content": "Abstract"}}]},
        }
    ]
    chunk_size = 2000
    for i in range(0, min(len(abstract), 10000), chunk_size):
        chunk = abstract[i: i + chunk_size]
        blocks.append(
            {
                "object": "block",
                "type": "paragraph",
                "paragraph": {"rich_text": [{"type": "text", "text": {"content": chunk}}]},
            }
        )
    return blocks


# ---------------------------------------------------------------------------
# Push papers
# ---------------------------------------------------------------------------

def push_papers(papers: list[dict]) -> dict[str, int]:
    """Push *papers* to Notion, skipping duplicates.

    Returns a stats dict: {added, skipped, failed}.
    """
    database_id = os.environ.get("NOTION_DATABASE_ID", "")
    if not database_id:
        logger.error("NOTION_DATABASE_ID not set – skipping Notion push")
        return {"added": 0, "skipped": 0, "failed": 0}

    existing_dois, existing_urls = _fetch_existing_identifiers(database_id)
    stats = {"added": 0, "skipped": 0, "failed": 0}

    for paper in papers:
        doi = (paper.get("doi") or "").strip().lower()
        url = (paper.get("url") or "").strip().lower()

        if (doi and doi in existing_dois) or (url and url in existing_urls):
            logger.debug("Skip (already exists): %s", paper.get("title"))
            stats["skipped"] += 1
            continue

        properties = _build_paper_properties(paper)
        abstract = paper.get("abstract") or ""
        children = _build_paper_body(abstract)

        payload: dict[str, Any] = {
            "parent": {"database_id": database_id},
            "properties": properties,
        }
        if children:
            payload["children"] = children

        result = _request("POST", "/pages", json=payload)
        if result is None:
            logger.error("Failed to push: %s", paper.get("title"))
            stats["failed"] += 1
        else:
            logger.info("Added: %s", paper.get("title"))
            stats["added"] += 1
            if doi:
                existing_dois.add(doi)
            if url:
                existing_urls.add(url)

    return stats


# ---------------------------------------------------------------------------
# Weekly digest
# ---------------------------------------------------------------------------

def _one_line_summary(abstract: str) -> str:
    """Return a truncated first sentence of the abstract."""
    if not abstract:
        return ""
    sentence_end = abstract.find(". ")
    if sentence_end != -1 and sentence_end < 300:
        return abstract[: sentence_end + 1]
    return abstract[:200] + ("…" if len(abstract) > 200 else "")


def _digest_exists(database_id: str, run_date: str) -> bool:
    """Return True if a digest page for *run_date* already exists in the database."""
    body = {
        "filter": {
            "property": "Title",
            "title": {"equals": f"Weekly Digest — {run_date}"},
        },
        "page_size": 1,
    }
    data = _request("POST", f"/databases/{database_id}/query", json=body)
    return bool(data and data.get("results"))


def push_weekly_digest(
    papers: list[dict],
    run_date: str,
    push_stats: dict[str, int],
) -> None:
    """Create a 'Weekly Digest — DATE' summary page in the Notion database.

    Skips creation if a digest for *run_date* already exists (idempotent).
    """
    database_id = os.environ.get("NOTION_DATABASE_ID", "")
    if not database_id:
        return

    if _digest_exists(database_id, run_date):
        logger.info("Weekly digest for %s already exists – skipping", run_date)
        return

    cluster_counts: dict[str, int] = {}
    tier_counts: dict[str, int] = {"TIER 1": 0, "TIER 2": 0, "TIER 3": 0}
    tier1_papers: list[dict] = []

    for paper in papers:
        for cluster in paper.get("clusters") or []:
            cluster_counts[cluster] = cluster_counts.get(cluster, 0) + 1
        tier = paper.get("priority_tier", "TIER 3")
        tier_counts[tier] = tier_counts.get(tier, 0) + 1
        if tier == "TIER 1":
            tier1_papers.append(paper)

    # ---- build digest body -------------------------------------------------
    blocks: list[dict] = []

    def _h2(text: str) -> dict:
        return {
            "object": "block",
            "type": "heading_2",
            "heading_2": {"rich_text": [{"type": "text", "text": {"content": text}}]},
        }

    def _para(text: str) -> dict:
        return {
            "object": "block",
            "type": "paragraph",
            "paragraph": {"rich_text": [{"type": "text", "text": {"content": text[:2000]}}]},
        }

    def _bullet(text: str) -> dict:
        return {
            "object": "block",
            "type": "bulleted_list_item",
            "bulleted_list_item": {
                "rich_text": [{"type": "text", "text": {"content": text[:2000]}}]
            },
        }

    total = len(papers)
    blocks.append(_h2("Summary"))
    blocks.append(_para(
        f"Run date: {run_date}\n"
        f"Total papers found: {total}\n"
        f"New papers added: {push_stats.get('added', 0)}\n"
        f"Skipped (duplicate): {push_stats.get('skipped', 0)}\n"
        f"Failed: {push_stats.get('failed', 0)}"
    ))

    blocks.append(_h2("Papers by Cluster"))
    for cluster, count in sorted(cluster_counts.items()):
        blocks.append(_bullet(f"{cluster}: {count}"))

    blocks.append(_h2("Papers by Priority Tier"))
    for tier in ("TIER 1", "TIER 2", "TIER 3"):
        blocks.append(_bullet(f"{tier}: {tier_counts.get(tier, 0)}"))

    blocks.append(_h2("TIER 1 Papers — Read This Week"))
    if tier1_papers:
        for p in tier1_papers:
            authors = ", ".join((p.get("authors") or [])[:3])
            if len(p.get("authors") or []) > 3:
                authors += " et al."
            summary = _one_line_summary(p.get("abstract") or "")
            url = p.get("url") or ""
            text = f"{p.get('title')}\n{authors}\n{summary}\n{url}"
            blocks.append(_bullet(text))
    else:
        blocks.append(_para("No TIER 1 papers this week."))

    # Notion allows max 100 children per request; we stay well below that
    today = date.today().isoformat()
    payload: dict[str, Any] = {
        "parent": {"database_id": database_id},
        "properties": {
            "Title": {"title": _rich_text(f"Weekly Digest — {run_date}")},
            "Added On": {"date": {"start": today}},
            "Status": {"select": {"name": "Unread"}},
        },
        "children": blocks[:100],
    }

    result = _request("POST", "/pages", json=payload)
    if result:
        logger.info("Weekly digest page created for %s", run_date)
    else:
        logger.error("Failed to create weekly digest for %s", run_date)
