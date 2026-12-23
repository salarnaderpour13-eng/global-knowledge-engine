"""Metadata connectors for broad cultural heritage and historical newspaper sources.

Full text is not downloaded. Source-native identity, rights metadata and date basis
are retained. Every connector is resumable and rate-limited.
"""
import hashlib
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode

from gke.historical_catalogues import _request_json, _write_partition, _record

ROOT = Path(__file__).resolve().parents[2]
STATE = ROOT / "data/state/broad_sources"
REPORTS = ROOT / "reports"


def _load_secret(env_name, filename):
    if os.getenv(env_name):
        return os.environ[env_name]
    path = Path.home() / ".config/gke" / filename
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.startswith(env_name + "="):
                value = line.split("=", 1)[1].strip()
                if value:
                    os.environ[env_name] = value
                    return value
    return ""


def _state_path(source, query):
    STATE.mkdir(parents=True, exist_ok=True)
    return STATE / f"{source}_{hashlib.sha256(query.encode()).hexdigest()[:12]}.json"


def ingest_europeana(query='*', max_pages=1, rows=25, theme=None, reusability=None):
    """Ingest Europeana Search API metadata; requires EUROPEANA_API_KEY."""
    key = _load_secret("EUROPEANA_API_KEY", "europeana.env")
    if not key:
        return {"source": "Europeana", "status": "blocked_missing_api_key",
                "records_added": 0, "required_environment_variable": "EUROPEANA_API_KEY",
                "secret_file": "~/.config/gke/europeana.env",
                "note": "No key was requested, printed, or fabricated. Create a key with Europeana and store it privately in Box before retrying."}
    state_file = _state_path("europeana", query + "|" + str(theme) + "|" + str(reusability))
    state = json.loads(state_file.read_text()) if state_file.exists() else {"cursor": "*", "done": False, "pages": 0, "records": 0}
    pages = added_total = 0
    errors = []
    while pages < max_pages and not state["done"]:
        params = {"query": query, "rows": min(100, max(1, rows)), "cursor": state["cursor"],
                  "profile": "standard"}
        if theme: params["theme"] = theme
        if reusability: params["reusability"] = reusability
        try:
            data = _request_json("https://api.europeana.eu/record/v2/search.json?" + urlencode(params), headers={"x-api-key": key})
        except Exception as exc:
            errors.append(type(exc).__name__ + ": " + str(exc)[:180]); break
        if data.get("success") is False:
            errors.append(str(data.get("error") or "Europeana API returned success=false")); break
        rows_out = []
        for item in data.get("items", []) or []:
            rid = item.get("id")
            if not rid: continue
            def vals(v):
                if v is None: return []
                return v if isinstance(v, list) else [v]
            titles = vals(item.get("title")); creators = vals(item.get("dcCreator"))
            dates = vals(item.get("year")) or vals(item.get("dcDate"))
            date_expr = str(dates[0]) if dates else ""
            kinds = vals(item.get("type")); kind = str(kinds[0]) if kinds else "cultural_heritage_object"
            desc = vals(item.get("dcDescription")); rights = vals(item.get("rights"))
            languages = vals(item.get("language")); provider = vals(item.get("dataProvider"))
            url = vals(item.get("edmIsShownAt")) or vals(item.get("guid"))
            family = "newspaper_issue_or_page" if theme == "newspaper" else ("manuscript_or_archival_object" if theme == "manuscript" else "cultural_heritage_object")
            row = _record("Europeana", rid, str(titles[0]) if titles else "", date_expr,
                          str(url[0]) if url else "https://www.europeana.eu/item" + str(rid), kind,
                          record_level="aggregated_cultural_heritage_record", date_basis="provider_supplied_object_or_publication_date",
                          languages=[str(x) for x in languages], creators=creators,
                          data_provider=provider, provider=vals(item.get("provider")), rights=rights,
                          descriptions=desc, europeana_type=kinds, europeana_id=rid,
                          edm_preview=vals(item.get("edmPreview")), dataset=vals(item.get("edmDatasetName")),
                          country=vals(item.get("country")), year_values=dates)
            row["authors"] = [str(x) for x in creators]
            row["languages"] = [str(x) for x in languages]
            row["abstract"] = " ".join(str(x) for x in desc)
            row["keywords"] = [str(x) for x in vals(item.get("dcSubject"))]
            row["document_family"] = family
            row["source_native_document_type"] = kind
            row["license_metadata"] = [{"source": "Europeana", "rights_statement": str(x)} for x in rights]
            rows_out.append(row)
        added, _ = _write_partition("europeana", rows_out)
        added_total += added; pages += 1
        next_cursor = data.get("nextCursor")
        state.update({"cursor": next_cursor or "", "pages": state["pages"] + 1,
                      "records": state["records"] + len(rows_out), "total_results": data.get("totalResults"),
                      "done": not rows_out or not next_cursor})
        state_file.write_text(json.dumps(state, ensure_ascii=False, indent=2))
        time.sleep(1.0)
    result = {"source": "Europeana", "status": "completed" if not errors else "partial_error",
              "query": query, "theme": theme, "pages_this_run": pages, "new_records": added_total,
              "state": state, "errors": errors,
              "note": "Metadata only. Rights statements are retained per item; this connector does not download or redistribute full text."}
    REPORTS.mkdir(parents=True, exist_ok=True)
    (REPORTS / "europeana_ingest_summary.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return result


def ingest_chronicling_america(query='*', max_pages=1, rows=25, start_date=None, end_date=None):
    """Ingest Chronicling America newspaper-page metadata through loc.gov API."""
    state_file = _state_path("chronicling_america", query + "|" + str(start_date) + "|" + str(end_date))
    state = json.loads(state_file.read_text()) if state_file.exists() else {"page": 1, "done": False, "pages": 0, "records": 0}
    pages = added_total = 0
    errors = []
    while pages < max_pages and not state["done"]:
        params = {"q": query, "fo": "json", "c": min(100, max(1, rows)), "sp": state["page"]}
        if start_date: params["dates"] = f"{start_date}-{end_date or '9999'}"
        try:
            data = _request_json("https://www.loc.gov/collections/chronicling-america/?" + urlencode(params))
        except Exception as exc:
            errors.append(type(exc).__name__ + ": " + str(exc)[:180]); break
        out = []
        for item in data.get("results", []) or []:
            rid = item.get("id") or item.get("url")
            if not rid: continue
            title = item.get("title") or ""
            date_expr = item.get("date") or ""
            creators = item.get("contributor") or item.get("creator") or []
            if isinstance(creators, str): creators = [creators]
            langs = item.get("language") or []
            if isinstance(langs, str): langs = [langs]
            desc = item.get("description") or []
            if isinstance(desc, str): desc = [desc]
            rights = item.get("rights") or item.get("rights_summary") or []
            if isinstance(rights, str): rights = [rights]
            row = _record("ChroniclingAmerica", rid, title, date_expr, rid,
                          "historical_newspaper_page", record_level="newspaper_page_record",
                          date_basis="newspaper_issue_or_page_date", languages=langs,
                          contributors=creators, description=desc, rights=rights,
                          part_of=item.get("partof"), number=item.get("number"), issue=item.get("issue"),
                          sequence=item.get("sequence"), location=item.get("location"),
                          formats=item.get("format"), online_formats=item.get("online_format"),
                          collection="Chronicling America")
            row["authors"] = [str(x) for x in creators]
            row["abstract"] = " ".join(str(x) for x in desc)
            row["document_family"] = "newspaper_page"
            row["source_native_document_type"] = "newspaper_page"
            row["catalogue_metadata"]["rights_statement"] = rights
            row["license_metadata"] = [{"source": "LibraryOfCongress", "rights_statement": str(x)} for x in rights]
            out.append(row)
        added, _ = _write_partition("chronicling_america", out)
        added_total += added; pages += 1
        pagination = data.get("pagination", {}) or {}
        next_url = pagination.get("next")
        state.update({"page": state["page"] + 1, "pages": state["pages"] + 1,
                      "records": state["records"] + len(out), "total_hits": pagination.get("total"),
                      "done": not out or not next_url})
        state_file.write_text(json.dumps(state, ensure_ascii=False, indent=2))
        time.sleep(3.0)  # LOC recommends conservative request rates.
    result = {"source": "ChroniclingAmerica", "status": "completed" if not errors else "partial_error",
              "query": query, "date_filter": {"start": start_date, "end": end_date},
              "pages_this_run": pages, "new_records": added_total, "state": state,
              "errors": errors,
              "note": "Page-level newspaper metadata only. Page date is not the date of composition of every text printed on that page; rights and source identifiers are retained."}
    REPORTS.mkdir(parents=True, exist_ok=True)
    (REPORTS / "chronicling_america_ingest_summary.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return result


def run_broad_source_pilot():
    """Small pilot using only public no-key sources; Europeana is intentionally excluded."""
    results = [ingest_chronicling_america(query="*", max_pages=1, rows=10)]
    result = {"run_at_utc": datetime.now(timezone.utc).isoformat(), "connectors": results,
              "excluded_sources": [{"source": "Europeana", "reason": "User requested no-key public sources only; no further requests are made."}],
              "next_no_key_priorities": ["Crossref REST API", "Library of Congress JSON and MARC open data", "Open Library Search and monthly dumps", "Internet Archive metadata", "arXiv export API", "PubMed/PMC E-utilities and OA services", "Project Gutenberg public-domain catalog and texts", "institutional OAI-PMH repositories"],
              "papyri_info_status": "registered_pending_verified_bulk_interface",
              "papyri_info_note": "APIS documents physical descriptions, provenance, dating and bibliography; no stable bulk endpoint was confirmed, so no speculative scraper was added."}
    REPORTS.mkdir(parents=True, exist_ok=True)
    (REPORTS / "broad_source_pilot_summary.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return result
