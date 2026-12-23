"""Resumable, year-partitioned OpenAlex ingestion."""
import json
import os
import random
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from gke.cli import BASE, normalize_work

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "data" / "raw" / "history_partitions"
STATE_DIR = ROOT / "data" / "state"
REPORTS = ROOT / "reports"
SELECT = "id,doi,title,publication_year,type,cited_by_count,primary_topic,topics,keywords,abstract_inverted_index,authorships,is_retracted,primary_location"


def _credentials():
    secret_file = Path.home() / ".config" / "gke" / "openalex.env"
    if secret_file.exists():
        for line in secret_file.read_text(encoding="utf-8").splitlines():
            if line.startswith("OPENALEX_API_KEY=") and not os.getenv("OPENALEX_API_KEY"):
                os.environ["OPENALEX_API_KEY"] = line.split("=", 1)[1].strip()
    return os.getenv("OPENALEX_API_KEY"), os.getenv("OPENALEX_MAILTO")


def _request(params, api_key, mailto, retries=5):
    query = dict(params)
    if api_key:
        query["api_key"] = api_key
    if mailto:
        query["mailto"] = mailto
    url = BASE + "?" + urllib.parse.urlencode(query)
    req = urllib.request.Request(url, headers={"User-Agent": "GlobalKnowledgeEngine/0.2 (research prototype)"})
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=90) as response:
                return json.loads(response.read().decode("utf-8"))
        except Exception:
            if attempt + 1 == retries:
                raise
            time.sleep(min(30, (2 ** attempt) + random.random()))


def discover_years(api_key=None, mailto=None):
    payload = _request({"group_by": "publication_year", "per-page": 200}, api_key, mailto)
    groups = payload.get("group_by") or payload.get("results") or []
    years = sorted({int(x["key"]) for x in groups if str(x.get("key", "")).isdigit()})
    if not years:
        raise RuntimeError("OpenAlex did not return publication_year groups; refusing to assume a historical lower bound.")
    return years


def ingest_history(max_pages=10, per_page=100, year_limit=None):
    """Fetch up to max_pages per invocation, preserving a cursor per publication year."""
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS.mkdir(parents=True, exist_ok=True)
    api_key, mailto = _credentials()
    years_file = STATE_DIR / "openalex_years.json"
    if years_file.exists():
        years = json.loads(years_file.read_text(encoding="utf-8"))["years"]
    else:
        years = discover_years(api_key, mailto)
        years_file.write_text(json.dumps({"years": years, "discovered_at_utc": datetime.now(timezone.utc).isoformat()}, indent=2), encoding="utf-8")
    if year_limit:
        years = years[:year_limit]
    total_new = pages = completed = 0
    for year in years:
        state_path = STATE_DIR / f"openalex_{year}.json"
        raw_path = RAW_DIR / f"works_{year}.jsonl"
        state = json.loads(state_path.read_text(encoding="utf-8")) if state_path.exists() else {"cursor": "*", "done": False, "pages": 0, "records": 0}
        if state.get("done"):
            completed += 1
            continue
        # Rebuild the per-year ID set so a restart between data append and checkpoint
        # cannot create duplicate works in the raw partition.
        known_ids = set()
        if raw_path.exists():
            with raw_path.open(encoding="utf-8") as existing:
                for line in existing:
                    try:
                        item = json.loads(line)
                        known_ids.add(item.get("doi") or item.get("work_id"))
                    except (json.JSONDecodeError, TypeError):
                        continue
        while pages < max_pages and not state.get("done"):
            params = {"filter": f"publication_year:{year}", "per-page": min(100, per_page), "cursor": state["cursor"], "select": SELECT}
            payload = _request(params, api_key, mailto)
            results = payload.get("results", [])
            next_cursor = (payload.get("meta") or {}).get("next_cursor")
            with raw_path.open("a", encoding="utf-8") as out:
                for work in results:
                    row = normalize_work(work)
                    key = row.get("doi") or row.get("work_id")
                    if not key or key in known_ids:
                        continue
                    out.write(json.dumps(row, ensure_ascii=False) + "\n")
                    known_ids.add(key)
                    total_new += 1
            pages += 1
            state["pages"] += 1
            state["records"] += len(results)
            state["cursor"] = next_cursor
            state["done"] = not bool(next_cursor) or not results
            state["updated_at_utc"] = datetime.now(timezone.utc).isoformat()
            state_path.write_text(json.dumps(state, indent=2), encoding="utf-8")
            if not state["done"]:
                time.sleep(0.12)
        if state.get("done"):
            completed += 1
        if pages >= max_pages:
            break
    summary = {"source": "OpenAlex", "mode": "year_partitioned_resumable", "pages_this_run": pages,
               "records_this_run": total_new, "years_discovered": len(years), "year_partitions_completed": completed,
               "year_partitions_total": len(years), "max_pages_per_run": max_pages,
               "api_key_used": bool(api_key), "run_at_utc": datetime.now(timezone.utc).isoformat(),
               "raw_partition_dir": str(RAW_DIR), "checkpoint_dir": str(STATE_DIR),
               "note": "Each year has an independent cursor checkpoint. This is indexed scholarly metadata coverage, not the complete history of human knowledge."}
    (REPORTS / "history_ingest_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))
    return summary
