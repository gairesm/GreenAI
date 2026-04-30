# Green AI LATAM — Weekly Literature Monitor

Automated pipeline that searches Semantic Scholar, arXiv, OpenAlex, and SSRN
for papers published in the past 7 days, scores them for relevance to the
Green AI Index LATAM research project, deduplicates results, and pushes them
to a Notion database with a weekly digest summary.

---

## Project structure

```
.
├── main.py                          # Orchestrator — run this manually
├── requirements.txt
├── .env.example                     # Copy to .env and fill in secrets
├── src/
│   ├── search.py                    # API search functions (SS, arXiv, OpenAlex, SSRN)
│   ├── scoring.py                   # Relevance scoring (0–10) + tier classification
│   ├── dedup.py                     # Deduplication via DOI + title similarity
│   ├── notion_push.py               # Notion API integration
│   └── scheduler.py                 # Thin wrapper used by GitHub Actions
└── .github/
    └── workflows/
        └── weekly_monitor.yml       # Runs every Monday 08:00 São Paulo (UTC-3)
```

---

## Prerequisites

- Python 3.10 or newer
- A Notion account with API access

---

## Setup

### 1. Clone and install

```bash
git clone https://github.com/gairesm/greenai.git
cd greenai
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Create your Notion integration and get `NOTION_API_KEY`

1. Go to <https://www.notion.so/my-integrations> and click **New integration**.
2. Give it a name (e.g. *GreenAI Monitor*), select your workspace, and click **Submit**.
3. Copy the **Internal Integration Secret** — this is your `NOTION_API_KEY`.

### 3. Create the Notion database and get `NOTION_DATABASE_ID`

1. In Notion, create a new full-page database named exactly:
   **Literature Monitor — Green AI LATAM**
2. Add the following properties (Notion types in parentheses):

   | Property name   | Type         | Options / notes                                              |
   |-----------------|--------------|--------------------------------------------------------------|
   | Title           | Title        | (default)                                                    |
   | Authors         | Text         |                                                              |
   | Date            | Date         |                                                              |
   | Source          | Text         |                                                              |
   | Cluster Tags    | Multi-select | green_ai_compute, latam_infrastructure, grid_carbon, compute_as_asset, regulation_policy |
   | Relevance Score | Number       |                                                              |
   | Priority Tier   | Select       | TIER 1, TIER 2, TIER 3                                       |
   | URL             | URL          |                                                              |
   | DOI             | Text         |                                                              |
   | Added On        | Date         |                                                              |
   | Status          | Select       | Unread (default), Reading, Done, Archived                    |

3. Share the database with your integration:
   - Open the database → **…** menu → **Add connections** → select your integration.
4. Copy the database ID from the URL:
   `https://www.notion.so/<workspace>/<DATABASE_ID>?v=…`
   The ID is the 32-character hex string before the `?`.

### 4. Configure environment variables

```bash
cp .env.example .env
# Edit .env and fill in both values:
# NOTION_API_KEY=secret_...
# NOTION_DATABASE_ID=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

---

## Running manually

```bash
source .venv/bin/activate
python main.py
```

Logs are written to `literature_monitor.log` and to stdout.

---

## Deploying to GitHub Actions

### 1. Add secrets to your repository

In your GitHub repository → **Settings → Secrets and variables → Actions**,
add two repository secrets:

| Secret name          | Value                              |
|----------------------|------------------------------------|
| `NOTION_API_KEY`     | Your Notion integration secret     |
| `NOTION_DATABASE_ID` | Your Notion database ID            |

### 2. Push this repository

The workflow file at `.github/workflows/weekly_monitor.yml` is already
configured to run every **Monday at 08:00 São Paulo time (11:00 UTC)**.

You can also trigger it manually from the **Actions** tab in GitHub using
**Run workflow**.

---

## Relevance scoring

| Criterion                                            | Points |
|------------------------------------------------------|--------|
| Abstract mentions Latin America or a target country  | +3     |
| Abstract mentions AI/ML **and** energy/carbon        | +2     |
| Abstract mentions data centers **and** sustainability| +2     |
| Published in 2024, 2025, or 2026                     | +1     |
| Published in a Q1 journal or top-tier conference     | +1     |
| Covers ≥ 3 index dimensions (PUE, carbon, WUE, …)   | +1     |

Papers scoring below 3 are discarded.

| Score | Tier   | Action          |
|-------|--------|-----------------|
| 7–10  | TIER 1 | Read this week  |
| 4–6   | TIER 2 | Scan abstract   |
| 3     | TIER 3 | Archive only    |

---

## Search clusters

| Cluster tag            | Focus area                              |
|------------------------|-----------------------------------------|
| green_ai_compute       | AI energy & carbon footprint            |
| latam_infrastructure   | Data centers in Latin America           |
| grid_carbon            | Grid carbon intensity & clean energy    |
| compute_as_asset       | Infrastructure investment & ESG         |
| regulation_policy      | AI & data center regulation             |

---

## Log file

Every run appends to `literature_monitor.log`.  GitHub Actions uploads this as
an artifact named `literature-monitor-log-<run_id>`, retained for 30 days.
