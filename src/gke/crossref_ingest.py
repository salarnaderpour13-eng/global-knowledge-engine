"""Resumable Crossref metadata ingestion, partitioned by publication year."""
import html
import json
import os
import random
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "data" / "raw" / "crossref_partitions"
STATE_DIR = ROOT / "data" / "state" / "crossref"
REPORTS = ROOT / "reports"
BASE = "https://api.crossref.org/works"


def _abstract(value):
    value = html.unescape(value or "")
    value = re.sub(r"<[^>]+>", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def normalize(item):
    doi = (item.get("DOI") or "").lower().strip()
    title = (item.get("title") or [""])[0]
    authors = item.get("author") or []
    subjects = [x.strip() for x in (item.get("subject") or []) if isinstance(x, str) and x.strip()]
    date_parts = ((item.get("published-print") or item.get("published-online") or item.get("created") or {}).get("date-parts") or [[None]])
    year = date_parts[0][0] if date_parts and date_parts[0] else None
    return {
        "work_id": "https://doi.org/" + doi if doi else "",
        "doi": doi, "title": title.strip() if isinstance(title, str) else "",
        "publication_year": year, "type": item.get("type", ""),
        "cited_by_count": item.get("is-referenced-by-count", 0),
        "primary_topic": "", "topics": [], "keywords": subjects,
        "abstract": _abstract(item.get("abstract")),
        "authorship_count": len(authors), "is_retracted": False,
        "landing_page_url": item.get("URL", ""), "source": "Crossref",
        "source_ids": {"crossref": item.get("DOI") or item.get("URL", "")},
        "license_metadata": item.get("license", []),
    }


def _fetch(year, cursor, rows, mailto, retries=5):
    params = {"filter": f"from-pub-date:{year}-01-01,until-pub-date:{year}-12-31", "rows": min(1000, rows), "cursor": cursor, "select": "DOI,title,published,published-print,published-online,created,type,is-referenced-by-count,subject,abstract,author,URL,license"}
    if mailto:
        params["mailto"] = mailto
    url = BASE + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "GlobalKnowledgeEngine/0.2 (mailto:%s)" % (mailto or "research prototype")})
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=90) as response:
                return json.loads(response.read().decode("utf-8"))["message"]
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(min(30, 2 ** attempt + random.random()))


def ingest_crossref(from_year, to_year, max_pages=10, rows=500):
    mailto = os.getenv("CROSSREF_MAILTO") or os.getenv("OPENALEX_MAILTO")
    RAW_DIR.mkdir(parents=True, exist_ok=True); STATE_DIR.mkdir(parents=True, exist_ok=True); REPORTS.mkdir(parents=True, exist_ok=True)
    pages = records = completed = 0
    for year in range(from_year, to_year + 1):
        state_path = STATE_DIR / f"{year}.json"
        raw_path = RAW_DIR / f"works_{year}.jsonl"
        state = json.loads(state_path.read_text(encoding="utf-8")) if state_path.exists() else {"cursor": "*", "done": False, "pages": 0, "records": 0}
        if state.get("done"):
            completed += 1; continue
        known = set()
        if raw_path.exists():
            with raw_path.open(encoding="utf-8") as f:
                for line in f:
                    try:
                        d = json.loads(line); known.add(d.get("doi") or d.get("work_id"))
                    except json.JSONDecodeError: pass
        while pages < max_pages and not state["done"]:
            message = _fetch(year, state["cursor"], rows, mailto)
            items = message.get("items", [])
            next_cursor = message.get("next-cursor")
            with raw_path.open("a", encoding="utf-8") as out:
                for item in items:
                    row = normalize(item); key = row.get("doi") or row.get("work_id")
                    if not key or key in known: continue
                    out.write(json.dumps(row, ensure_ascii=False) + "\n"); known.add(key); records += 1
            pages += 1; state["pages"] += 1; state["records"] += len(items)
            state["cursor"] = next_cursor
            state["done"] = not bool(next_cursor) or not items
            state["updated_at_utc"] = datetime.now(timezone.utc).isoformat()
            state_path.write_text(json.dumps(state, indent=2), encoding="utf-8")
            if not state["done"]: time.sleep(0.12)
        if state["done"]: completed += 1
        if pages >= max_pages: break
    summary = {"source": "Crossref", "mode": "year_partitioned_resumable", "from_year": from_year, "to_year": to_year,
               "pages_this_run": pages, "new_records_this_run": records, "year_partitions_completed": completed,
               "year_partitions_total": to_year - from_year + 1, "run_at_utc": datetime.now(timezone.utc).isoformat(),
               "note": "Requested date interval is an explicit collection window, not proof of complete historical coverage."}
    (REPORTS / "crossref_ingest_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2)); return summary


def ingest_crossref_concept(queries, max_pages=5, rows=500):
    """Targeted, resumable-by-append Crossref discovery for a concept; public API, no key."""
    if isinstance(queries, str): queries=[queries]
    queries=[str(q).strip() for q in queries if str(q).strip()]
    if not queries: raise ValueError("At least one concept query is required")
    if not 1<=max_pages<=100 or not 1<=rows<=1000: raise ValueError("max_pages 1..100 and rows 1..1000 required")
    out_dir=ROOT/'data'/'raw'/'concept_search'; out_dir.mkdir(parents=True,exist_ok=True); REPORTS.mkdir(parents=True,exist_ok=True)
    path=out_dir/'crossref_concept_results.jsonl'; known=set(); new=pages=0
    if path.exists():
        with path.open(encoding='utf-8') as f:
            for line in f:
                try: known.add(json.loads(line).get('doi'))
                except Exception: pass
    query_reports=[]
    for query in queries:
        cursor='*'; total=None; query_new=0
        for _ in range(max_pages):
            params={'query.bibliographic':query,'rows':rows,'cursor':cursor,'select':'DOI,title,published,published-print,published-online,created,type,is-referenced-by-count,subject,abstract,author,URL,license'}
            url=BASE+'?'+urllib.parse.urlencode(params)
            req=urllib.request.Request(url,headers={'User-Agent':'GlobalKnowledgeEngine/0.2 (public scholarly metadata discovery)'})
            payload=None
            for attempt in range(5):
                try:
                    with urllib.request.urlopen(req,timeout=90) as response: payload=json.loads(response.read().decode('utf-8'))['message']
                    break
                except Exception:
                    if attempt==4: raise
                    time.sleep(min(30,2**attempt+random.random()))
            total=payload.get('total-results',total); items=payload.get('items',[]); next_cursor=payload.get('next-cursor')
            with path.open('a',encoding='utf-8') as out:
                for item in items:
                    row=normalize(item); key=row.get('doi')
                    if not key or key in known: continue
                    row['discovery_query']=query
                    out.write(json.dumps(row,ensure_ascii=False)+'\n'); known.add(key); new+=1; query_new+=1
            pages+=1
            if not items or not next_cursor or next_cursor==cursor: break
            cursor=next_cursor; time.sleep(0.15)
        query_reports.append({'query':query,'reported_total_results':total,'new_records':query_new})
    summary={'source':'Crossref','mode':'targeted_concept_discovery','queries':query_reports,'pages_fetched':pages,'new_records':new,'raw_file':str(path.relative_to(ROOT)),'note':'Crossref bibliographic relevance ranking is discovery, not exhaustive coverage; query result totals are not counts of unique relevant works.'}
    (REPORTS/'crossref_concept_ingest_summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return summary


def ingest_openalex_concept(queries, max_pages=10, per_page=100):
    """Public OpenAlex relevance search for concept discovery; deliberately sends no API key."""
    if isinstance(queries,str): queries=[queries]
    queries=[str(q).strip() for q in queries if str(q).strip()]
    if not queries: raise ValueError("At least one concept query is required")
    if not 1<=max_pages<=100 or not 1<=per_page<=100: raise ValueError("max_pages 1..100 and per_page 1..100 required")
    from gke.cli import normalize_work
    out_dir=ROOT/'data'/'raw'/'concept_search'; out_dir.mkdir(parents=True,exist_ok=True); REPORTS.mkdir(parents=True,exist_ok=True)
    path=out_dir/'openalex_concept_results.jsonl'; known=set()
    if path.exists():
        with path.open(encoding='utf-8') as f:
            for line in f:
                try:
                    d=json.loads(line); known.add(d.get('doi') or d.get('work_id'))
                except Exception: pass
    new=pages=0; reports=[]
    for query in queries:
        cursor='*'; total=None; qnew=0
        for _ in range(max_pages):
            params={'search':query,'per-page':per_page,'cursor':cursor,'select':'id,doi,title,publication_year,type,cited_by_count,primary_topic,topics,keywords,abstract_inverted_index,authorships,is_retracted,primary_location'}
            url='https://api.openalex.org/works?'+urllib.parse.urlencode(params)
            req=urllib.request.Request(url,headers={'User-Agent':'GlobalKnowledgeEngine/0.2 (public scholarly metadata discovery)'})
            try:
                with urllib.request.urlopen(req,timeout=90) as response: payload=json.loads(response.read().decode('utf-8'))
            except Exception as exc:
                reports.append({'query':query,'reported_total_results':total,'new_records':qnew,'stopped_due_to':f'{type(exc).__name__}: {exc}'})
                break
            total=(payload.get('meta') or {}).get('count',total); items=payload.get('results',[]); next_cursor=(payload.get('meta') or {}).get('next_cursor')
            with path.open('a',encoding='utf-8') as out:
                for item in items:
                    row=normalize_work(item); key=row.get('doi') or row.get('work_id')
                    if not key or key in known: continue
                    row['discovery_query']=query
                    out.write(json.dumps(row,ensure_ascii=False)+'\n'); known.add(key); new+=1; qnew+=1
            pages+=1
            if not items or not next_cursor or next_cursor==cursor: break
            cursor=next_cursor; time.sleep(0.15)
        if not reports or reports[-1].get('query')!=query: reports.append({'query':query,'reported_total_results':total,'new_records':qnew})
    summary={'source':'OpenAlex','mode':'targeted_concept_discovery','api_key_used':False,'queries':reports,'pages_fetched':pages,'new_records':new,'raw_file':str(path.relative_to(ROOT)),'note':'OpenAlex relevance search and reported counts are discovery metadata, not exhaustive or deduplicated counts of concept-relevant works.'}
    (REPORTS/'openalex_concept_ingest_summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return summary
