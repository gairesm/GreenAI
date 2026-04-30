"""
API search functions for Semantic Scholar, arXiv, OpenAlex, and SSRN.
Each function returns a list of paper dicts with normalized fields.
"""

import logging
import re
import time
from datetime import datetime, timedelta, timezone
from typing import Any

import requests
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

TIMEOUT = 30
MAX_RETRIES = 3

QUERIES = {
    "green_ai_compute": [
        "energy consumption AI",
        "carbon footprint machine learning",
        "emissions inference",
        "sustainable AI",
        "green computing",
        "data center energy efficiency",
        "PUE data center",
        "AI carbon intensity",
    ],
    "latam_infrastructure": [
        "data center Latin America",
        "data center Brazil",
        "data center Mexico",
        "data center Chile",
        "AI infrastructure emerging markets",
        "cloud computing Latin America",
    ],
    "grid_carbon": [
        "carbon intensity electricity grid",
        "renewable energy grid",
        "electricity decarbonization",
        "grid emissions factor",
        "clean energy transition Latin America",
    ],
    "compute_as_asset": [
        "data center investment",
        "digital infrastructure finance",
        "compute infrastructure ESG",
        "AI infrastructure policy",
        "data sovereignty",
        "digital sovereignty emerging markets",
    ],
    "regulation_policy": [
        "AI regulation Latin America",
        "data center regulation",
        "green AI policy",
        "AI energy policy",
        "digital infrastructure regulation",
    ],
}


def _request_with_retry(
    method: str, url: str, **kwargs: Any
) -> requests.Response | None:
    """Make an HTTP request with exponential-backoff retry (max 3 attempts)."""
    kwargs.setdefault("timeout", TIMEOUT)
    for attempt in range(MAX_RETRIES):
        try:
            resp = requests.request(method, url, **kwargs)
            resp.raise_for_status()
            return resp
        except requests.exceptions.HTTPError as exc:
            status = exc.response.status_code if exc.response is not None else 0
            if status == 429 or status >= 500:
                wait = 2 ** attempt
                logger.warning("HTTP %s from %s – retrying in %ss", status, url, wait)
                time.sleep(wait)
            else:
                logger.error("HTTP error %s from %s: %s", status, url, exc)
                return None
        except requests.exceptions.RequestException as exc:
            wait = 2 ** attempt
            logger.warning("Request error (%s) – retrying in %ss: %s", attempt + 1, wait, exc)
            time.sleep(wait)
    logger.error("All %d retries exhausted for %s", MAX_RETRIES, url)
    return None


def _cutoff_date() -> datetime:
    """Return UTC datetime 7 days ago."""
    return datetime.now(tz=timezone.utc) - timedelta(days=7)


def _normalize_paper(
    *,
    title: str,
    authors: list[str],
    pub_date: str | None,
    source: str,
    abstract: str | None,
    doi: str | None,
    url: str | None,
    cluster: str,
) -> dict:
    """Return a paper dict with consistent shape."""
    return {
        "title": title.strip(),
        "authors": authors,
        "pub_date": pub_date,
        "source": source,
        "abstract": (abstract or "").strip(),
        "doi": doi,
        "url": url,
        "clusters": [cluster],
    }


# ---------------------------------------------------------------------------
# Semantic Scholar
# ---------------------------------------------------------------------------

def search_semantic_scholar(cluster: str, queries: list[str]) -> list[dict]:
    """Search Semantic Scholar for papers matching *queries* tagged with *cluster*.

    Uses the public graph search endpoint – no API key required for basic access.
    Returns papers published within the past 7 days.
    """
    base = "https://api.semanticscholar.org/graph/v1/paper/search"
    fields = "title,authors,year,publicationDate,abstract,externalIds,url,publicationVenue"
    cutoff = _cutoff_date()
    results: list[dict] = []

    for query in queries:
        params = {
            "query": query,
            "fields": fields,
            "limit": 50,
        }
        resp = _request_with_retry("GET", base, params=params)
        if resp is None:
            continue

        data = resp.json()
        for paper in data.get("data", []):
            pub_date_str = paper.get("publicationDate") or ""
            if pub_date_str:
                try:
                    pub_dt = datetime.strptime(pub_date_str, "%Y-%m-%d").replace(
                        tzinfo=timezone.utc
                    )
                    if pub_dt < cutoff:
                        continue
                except ValueError:
                    pass  # keep paper if date is unparseable

            authors = [
                a.get("name", "") for a in paper.get("authors", [])
            ]
            ext = paper.get("externalIds") or {}
            doi = ext.get("DOI")
            url = paper.get("url") or (
                f"https://www.semanticscholar.org/paper/{paper.get('paperId', '')}"
            )
            venue = paper.get("publicationVenue") or {}
            source = venue.get("name") or ext.get("ArXiv") or "Semantic Scholar"

            results.append(
                _normalize_paper(
                    title=paper.get("title") or "",
                    authors=authors,
                    pub_date=pub_date_str or None,
                    source=source,
                    abstract=paper.get("abstract"),
                    doi=doi,
                    url=url,
                    cluster=cluster,
                )
            )
        time.sleep(0.5)  # polite rate-limit

    logger.info("Semantic Scholar [%s]: %d results", cluster, len(results))
    return results


# ---------------------------------------------------------------------------
# arXiv
# ---------------------------------------------------------------------------

_ARXIV_CATEGORIES = "cs.LG+OR+cs.AI+OR+eess.SY"


def search_arxiv(cluster: str, queries: list[str]) -> list[dict]:
    """Search arXiv (cs.LG, cs.AI, eess.SY) for papers matching *queries*.

    Uses the public Atom API – no authentication required.
    """
    base = "http://export.arxiv.org/api/query"
    cutoff = _cutoff_date()
    results: list[dict] = []

    for query in queries:
        full_query = f"({query}) AND cat:({_ARXIV_CATEGORIES})"
        params = {
            "search_query": full_query,
            "start": 0,
            "max_results": 50,
            "sortBy": "submittedDate",
            "sortOrder": "descending",
        }
        resp = _request_with_retry("GET", base, params=params)
        if resp is None:
            continue

        soup = BeautifulSoup(resp.text, "xml")
        for entry in soup.find_all("entry"):
            published_raw = entry.find("published")
            if published_raw is None:
                continue
            try:
                pub_dt = datetime.fromisoformat(
                    published_raw.text.replace("Z", "+00:00")
                )
            except ValueError:
                continue
            if pub_dt < cutoff:
                continue

            pub_date = pub_dt.strftime("%Y-%m-%d")
            title_tag = entry.find("title")
            title = title_tag.text.strip() if title_tag else ""
            summary_tag = entry.find("summary")
            abstract = summary_tag.text.strip() if summary_tag else ""
            authors = [a.find("name").text for a in entry.find_all("author") if a.find("name")]

            arxiv_id = ""
            id_tag = entry.find("id")
            if id_tag:
                raw_id = id_tag.text.strip()
                # Normalise to canonical HTTPS URL without version suffix
                match = re.search(r"arxiv\.org/abs/([^v\s]+)", raw_id)
                if match:
                    arxiv_id = f"https://arxiv.org/abs/{match.group(1)}"
                else:
                    arxiv_id = raw_id

            doi = None
            doi_tag = entry.find("arxiv:doi")
            if doi_tag:
                doi = doi_tag.text.strip()

            results.append(
                _normalize_paper(
                    title=title,
                    authors=authors,
                    pub_date=pub_date,
                    source="arXiv",
                    abstract=abstract,
                    doi=doi,
                    url=arxiv_id or None,
                    cluster=cluster,
                )
            )
        time.sleep(3)  # arXiv asks for ≥3s between requests

    logger.info("arXiv [%s]: %d results", cluster, len(results))
    return results


# ---------------------------------------------------------------------------
# OpenAlex
# ---------------------------------------------------------------------------

def search_openalex(cluster: str, queries: list[str]) -> list[dict]:
    """Search the OpenAlex public API for papers matching *queries*.

    Filters to papers published in the past 7 days.
    """
    base = "https://api.openalex.org/works"
    cutoff = _cutoff_date()
    since_str = cutoff.strftime("%Y-%m-%d")
    results: list[dict] = []

    for query in queries:
        params = {
            "search": query,
            "filter": f"from_publication_date:{since_str}",
            "per-page": 50,
            "select": "title,authorships,publication_date,primary_location,abstract_inverted_index,doi,id",
            "mailto": "research@greenai.example.com",  # polite pool
        }
        resp = _request_with_retry("GET", base, params=params)
        if resp is None:
            continue

        data = resp.json()
        for work in data.get("results", []):
            title = work.get("title") or ""
            pub_date = work.get("publication_date") or None
            authors = [
                a.get("author", {}).get("display_name", "")
                for a in work.get("authorships", [])
            ]
            doi = work.get("doi")
            if doi:
                doi = doi.replace("https://doi.org/", "")
            url = doi and f"https://doi.org/{doi}" or work.get("id")

            # Reconstruct abstract from inverted index
            abstract = _reconstruct_abstract(
                work.get("abstract_inverted_index") or {}
            )

            loc = work.get("primary_location") or {}
            src = loc.get("source") or {}
            source = src.get("display_name") or "OpenAlex"

            results.append(
                _normalize_paper(
                    title=title,
                    authors=authors,
                    pub_date=pub_date,
                    source=source,
                    abstract=abstract or None,
                    doi=doi,
                    url=url,
                    cluster=cluster,
                )
            )
        time.sleep(0.2)

    logger.info("OpenAlex [%s]: %d results", cluster, len(results))
    return results


def _reconstruct_abstract(inverted_index: dict) -> str:
    """Reconstruct plain-text abstract from OpenAlex's inverted-index format."""
    if not inverted_index:
        return ""
    positions: list[tuple[int, str]] = []
    for word, pos_list in inverted_index.items():
        for pos in pos_list:
            positions.append((pos, word))
    positions.sort(key=lambda x: x[0])
    return " ".join(w for _, w in positions)


# ---------------------------------------------------------------------------
# SSRN (web scraping fallback)
# ---------------------------------------------------------------------------

def search_ssrn(cluster: str, queries: list[str]) -> list[dict]:
    """Search SSRN via web scraping as a fallback when no API is available.

    Only returns papers whose titles/snippets contain recent-year markers
    (2024/2025/2026) since SSRN lacks a reliable date filter on the search page.
    """
    base = "https://papers.ssrn.com/sol3/results.cfm"
    results: list[dict] = []
    current_year = datetime.now().year
    accepted_years = {str(y) for y in (current_year - 1, current_year)}

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (compatible; GreenAI-LiteratureMonitor/1.0; "
            "+https://github.com/gairesm/greenai)"
        )
    }

    for query in queries:
        params = {"txtKey_Words": query, "form_name": "journalBrowse", "journal_id": ""}
        resp = _request_with_retry("GET", base, params=params, headers=headers)
        if resp is None:
            continue

        soup = BeautifulSoup(resp.text, "html.parser")
        for item in soup.select(".title a"):
            title = item.get_text(strip=True)
            url = item.get("href", "")
            if not url.startswith("http"):
                url = "https://papers.ssrn.com" + url

            # Only keep if the surrounding snippet hints at a recent year
            parent_text = item.parent.get_text(" ", strip=True) if item.parent else ""
            if not any(y in parent_text for y in accepted_years):
                continue

            results.append(
                _normalize_paper(
                    title=title,
                    authors=[],
                    pub_date=None,
                    source="SSRN",
                    abstract=None,
                    doi=None,
                    url=url,
                    cluster=cluster,
                )
            )
        time.sleep(2)

    logger.info("SSRN [%s]: %d results", cluster, len(results))
    return results


# ---------------------------------------------------------------------------
# Main entry point
# ---------------------------------------------------------------------------

def run_all_searches() -> list[dict]:
    """Run all search clusters across all sources and return combined results."""
    all_papers: list[dict] = []

    for cluster, queries in QUERIES.items():
        for source_fn in (
            search_semantic_scholar,
            search_arxiv,
            search_openalex,
            search_ssrn,
        ):
            try:
                papers = source_fn(cluster, queries)
                all_papers.extend(papers)
            except Exception as exc:
                logger.error(
                    "Search failed [%s / %s]: %s",
                    source_fn.__name__,
                    cluster,
                    exc,
                    exc_info=True,
                )

    logger.info("Total papers before dedup: %d", len(all_papers))
    return all_papers
