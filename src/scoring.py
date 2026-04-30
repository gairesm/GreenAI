"""
Relevance scoring and priority-tier classification for Green AI LATAM papers.

Score range: 0–10.  Papers below 3 are discarded.
Tiers: TIER 1 (7-10), TIER 2 (4-6), TIER 3 (3).
"""

import re

# ---- keyword sets ---------------------------------------------------------

_LATAM_KEYWORDS = {
    "latin america", "latam", "brazil", "brasil", "mexico", "méxico",
    "chile", "colombia", "argentina", "peru", "perú",
    "south america", "sudamérica", "america latina", "amérique latine",
}

_AI_KEYWORDS = {
    "artificial intelligence", "machine learning", "deep learning",
    "neural network", "large language model", "llm", "inference",
    "training", "gpu cluster", "ai model", "ml model",
    "foundation model", "generative ai",
}

_ENERGY_KEYWORDS = {
    "energy", "carbon", "emissions", "co2", "ghg", "greenhouse gas",
    "electricity", "power consumption", "watt", "kilowatt",
    "carbon footprint", "climate", "decarbonization",
}

_DC_KEYWORDS = {
    "data center", "datacenter", "data centre", "hyperscale",
    "colocation", "server farm", "cloud computing",
}

_SUSTAINABILITY_KEYWORDS = {
    "sustainability", "sustainable", "esg", "environmental",
    "green", "net zero", "net-zero", "carbon neutral",
    "circular economy", "ecological",
}

_Q1_VENUES = {
    "neurips", "icml", "nature", "science",
    "energy policy", "journal of cleaner production",
    "ecological economics", "iclr", "aaai", "acl",
    "cell", "proceedings of the national academy",
    "environmental science", "applied energy",
    "renewable and sustainable energy reviews",
}

_INDEX_DIMENSION_KEYWORDS = {
    "pue": {"pue", "power usage effectiveness"},
    "carbon": {"carbon intensity", "gco2", "grid carbon", "emissions factor"},
    "water": {"wue", "water usage effectiveness", "water consumption", "water efficiency"},
    "regulatory": {
        "regulation", "policy", "legislation", "governance",
        "regulatory", "compliance",
    },
    "trajectory": {"improvement", "trend", "trajectory", "progress", "roadmap"},
}


def _text(paper: dict) -> str:
    """Return lowercased combined text of title + abstract."""
    return (
        (paper.get("title") or "") + " " + (paper.get("abstract") or "")
    ).lower()


def _contains_any(text: str, keywords: set[str]) -> bool:
    return any(kw in text for kw in keywords)


def _count_dimensions(text: str) -> int:
    """Count how many of the five index dimensions are mentioned."""
    count = 0
    for _dim, keywords in _INDEX_DIMENSION_KEYWORDS.items():
        if any(kw in text for kw in keywords):
            count += 1
    return count


def _is_recent(paper: dict) -> bool:
    """Return True if publication year is 2024, 2025, or 2026."""
    pub = paper.get("pub_date") or ""
    return pub.startswith("2024") or pub.startswith("2025") or pub.startswith("2026")


def _is_top_venue(paper: dict) -> bool:
    """Return True if the source matches a known Q1/top-tier venue.

    Multi-word venue strings (e.g. 'energy policy') are checked as substrings;
    single-word strings (e.g. 'nature', 'cell') require a whole-word match to
    avoid false positives like 'data science' or 'excel'.
    """
    source = (paper.get("source") or "").lower()
    words = set(re.split(r"[\s\-_/]+", source))
    return any(
        (v in source if " " in v else v in words)
        for v in _Q1_VENUES
    )


def score_paper(paper: dict) -> int:
    """Calculate a relevance score (0–10) for *paper*.

    Scoring rubric:
        +3  abstract mentions a LATAM country/region
        +2  abstract mentions AI/ML AND energy/carbon/emissions
        +2  abstract mentions data centers AND sustainability/ESG
        +1  paper from 2024 or 2025
        +1  paper from Q1 journal or top-tier conference
        +1  paper covers ≥3 index dimensions
    """
    text = _text(paper)
    score = 0

    if _contains_any(text, _LATAM_KEYWORDS):
        score += 3

    if _contains_any(text, _AI_KEYWORDS) and _contains_any(text, _ENERGY_KEYWORDS):
        score += 2

    if _contains_any(text, _DC_KEYWORDS) and _contains_any(text, _SUSTAINABILITY_KEYWORDS):
        score += 2

    if _is_recent(paper):
        score += 1

    if _is_top_venue(paper):
        score += 1

    if _count_dimensions(text) >= 3:
        score += 1

    return min(score, 10)


def classify_tier(score: int) -> str:
    """Return priority tier string for a given score."""
    if score >= 7:
        return "TIER 1"
    if score >= 4:
        return "TIER 2"
    return "TIER 3"


def score_and_filter(papers: list[dict]) -> list[dict]:
    """Score each paper, attach tier, and discard those scoring below 3.

    Returns papers sorted by score descending.
    """
    scored: list[dict] = []
    for paper in papers:
        s = score_paper(paper)
        if s < 3:
            continue
        paper["relevance_score"] = s
        paper["priority_tier"] = classify_tier(s)
        scored.append(paper)

    scored.sort(key=lambda p: p["relevance_score"], reverse=True)
    return scored
