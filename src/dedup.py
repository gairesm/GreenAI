"""
Deduplication of papers across search clusters.

Primary key: DOI (exact match).
Fallback: title similarity via rapidfuzz (threshold 90%).

When two records are determined to be duplicates, their cluster tags are merged.
"""

import logging

from rapidfuzz import fuzz

logger = logging.getLogger(__name__)

TITLE_SIMILARITY_THRESHOLD = 90  # percent


def _doi_key(paper: dict) -> str | None:
    """Return a normalised DOI or None."""
    doi = paper.get("doi")
    if not doi:
        return None
    return doi.strip().lower().lstrip("https://doi.org/").lstrip("http://dx.doi.org/")


def _merge_clusters(target: dict, duplicate: dict) -> None:
    """Merge cluster tags from *duplicate* into *target* in-place."""
    existing = set(target.get("clusters") or [])
    new = set(duplicate.get("clusters") or [])
    target["clusters"] = sorted(existing | new)


def deduplicate(papers: list[dict]) -> list[dict]:
    """Remove duplicate papers and merge their cluster tags.

    Algorithm:
    1. First pass: group by normalised DOI.
    2. Second pass: for remaining no-DOI papers, group by title similarity.

    Returns deduplicated list.
    """
    doi_map: dict[str, dict] = {}
    no_doi: list[dict] = []

    for paper in papers:
        doi = _doi_key(paper)
        if doi:
            if doi in doi_map:
                _merge_clusters(doi_map[doi], paper)
                logger.debug("Dedup (DOI): '%s'", paper.get("title"))
            else:
                doi_map[doi] = paper
        else:
            no_doi.append(paper)

    # Title-similarity pass for papers without a DOI
    unique_no_doi: list[dict] = []
    for candidate in no_doi:
        candidate_title = (candidate.get("title") or "").lower()
        merged = False
        for existing in unique_no_doi:
            existing_title = (existing.get("title") or "").lower()
            similarity = fuzz.token_sort_ratio(candidate_title, existing_title)
            if similarity >= TITLE_SIMILARITY_THRESHOLD:
                _merge_clusters(existing, candidate)
                logger.debug(
                    "Dedup (title ~%.0f%%): '%s'", similarity, candidate.get("title")
                )
                merged = True
                break
        if not merged:
            unique_no_doi.append(candidate)

    result = list(doi_map.values()) + unique_no_doi
    logger.info(
        "Dedup: %d → %d unique papers", len(papers), len(result)
    )
    return result
