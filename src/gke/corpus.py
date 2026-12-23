"""Merge source-specific metadata into a provenance-preserving canonical corpus."""
import json
import re
from collections import defaultdict, Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "processed" / "unified_corpus.jsonl"
REPORTS = ROOT / "reports"


def norm_doi(value):
    value = (value or "").lower().strip()
    value = re.sub(r"^https?://(dx\.)?doi\.org/", "", value)
    return value.rstrip(" .")


def iter_records():
    paths = [RAW / "openalex_works.jsonl"]
    paths += sorted((RAW / "history_partitions").glob("works_*.jsonl")) if (RAW / "history_partitions").exists() else []
    paths += sorted((RAW / "crossref_partitions").glob("works_*.jsonl")) if (RAW / "crossref_partitions").exists() else []
    paths += sorted((RAW / "concept_search").glob("*.jsonl")) if (RAW / "concept_search").exists() else []
    paths += sorted((RAW / "catalogues").glob("*_records.jsonl")) if (RAW / "catalogues").exists() else []
    for path in paths:
        if not path.exists(): continue
        with path.open(encoding="utf-8") as f:
            for line_no, line in enumerate(f, 1):
                if not line.strip(): continue
                try: row = json.loads(line)
                except json.JSONDecodeError: continue
                row.setdefault("source", "OpenAlex" if "crossref" not in str(path) else "Crossref")
                # Backfill stable normalized fields from source-specific catalogue metadata.
                meta = row.get("catalogue_metadata") or {}
                if not row.get("languages"):
                    langs = meta.get("languages") or meta.get("language") or []
                    row["languages"] = langs if isinstance(langs, list) else ([langs] if langs else [])
                if not row.get("authors"):
                    authors = meta.get("authors") or meta.get("creator") or meta.get("contributors") or []
                    row["authors"] = authors if isinstance(authors, list) else ([authors] if authors else [])
                if row.get("date_metadata", {}).get("date_expression"):
                    from gke.historical_catalogues import parse_historical_date
                    from gke.date_calendars import enrich_date_metadata
                    original = row["date_metadata"]
                    parsed = enrich_date_metadata(parse_historical_date(original["date_expression"]), original["date_expression"])
                    parsed["validation_status"] = "source_metadata_unverified"
                    if original.get("source_date_values"): parsed["source_date_values"] = original["source_date_values"]
                    if original.get("date_basis"): parsed["date_basis"] = original["date_basis"]
                    row["date_metadata"] = parsed
                yield path, line_no, row


def document_family(kind):
    t = (kind or "").lower().replace("_", "-")
    if any(x in t for x in ("newspaper", "periodical-issue")): return "newspaper_or_periodical"
    if any(x in t for x in ("manuscript", "papyri", "papyrus", "ostracon", "inscription", "epigraph")): return "manuscript_or_inscription"
    if any(x in t for x in ("archival", "correspondence", "letter", "administrative-record")): return "archival_or_correspondence"
    if any(x in t for x in ("religious", "scripture", "liturgical", "theological")): return "religious_or_liturgical_text"
    if any(x in t for x in ("legal", "law-code", "court-record", "legislation")): return "legal_or_judicial_text"
    if any(x in t for x in ("oral-transcription", "oral-history", "interview-transcript")): return "oral-history_transcription"
    if any(x in t for x in ("cultural-heritage", "museum-object")): return "cultural_heritage_object"
    if any(x in t for x in ("book", "monograph", "reference-entry", "book-chapter", "edited-book")): return "book_or_book_component"
    if any(x in t for x in ("journal", "article", "proceedings", "preprint", "posted-content", "serial")): return "article_or_serial_content"
    if t in ("", "unknown"): return "unknown"
    return "other_scholarly_or_catalogued_work"


def build_unified_corpus():
    grouped = {}
    source_rows = 0
    for path, line_no, row in iter_records():
        source_rows += 1
        doi = norm_doi(row.get("doi"))
        source = row.get("source", "unknown")
        sid = row.get("work_id") or row.get("source_ids", {}).get(source.lower()) or f"{path.name}:{line_no}"
        key = "doi:" + doi if doi else f"{source}:{sid}"
        if key not in grouped:
            grouped[key] = {"canonical_id": key, "doi": doi, "title": row.get("title", ""),
                "publication_year": row.get("publication_year"), "type": row.get("type", ""),
                "document_family": row.get("document_family") or document_family(row.get("type", "")),
                "source_native_document_type": row.get("source_native_document_type", row.get("type", "")),
                "abstract": row.get("abstract", ""), "topics": [], "keywords": [], "primary_topic": "",
                "authors": [], "languages": [], "date_metadata": [], "catalogue_metadata": [], "record_levels": [], "edition_relationship": "unknown_not_resolved",
                "cited_by_count": row.get("cited_by_count", 0), "authorship_count": row.get("authorship_count", 0),
                "is_retracted": bool(row.get("is_retracted", False)), "landing_page_url": row.get("landing_page_url", ""),
                "sources": [], "source_ids": {}, "source_locations": [], "license_metadata": []}
        d = grouped[key]
        for field in ("title", "abstract", "type", "landing_page_url"):
            if len(str(row.get(field) or "")) > len(str(d.get(field) or "")): d[field] = row[field]
        if not d.get("publication_year") and row.get("publication_year"): d["publication_year"] = row["publication_year"]
        if row.get("date_metadata"):
            date_meta = dict(row["date_metadata"])
            if date_meta.get("date_expression"):
                from gke.historical_catalogues import parse_historical_date
                from gke.date_calendars import enrich_date_metadata
                parsed = enrich_date_metadata(parse_historical_date(date_meta["date_expression"]), date_meta["date_expression"])
                parsed["validation_status"] = "source_metadata_unverified"
                for k, v in date_meta.items():
                    if k not in ("date_expression", "date_start_year", "date_end_year", "date_era", "date_precision", "date_approximate"):
                        parsed[k] = v
                date_meta = parsed
            if date_meta not in d["date_metadata"]: d["date_metadata"].append(date_meta)
        if row.get("catalogue_metadata"):
            d["catalogue_metadata"].append({"source": source, "metadata": row["catalogue_metadata"]})
        if row.get("record_level") and row["record_level"] not in d["record_levels"]: d["record_levels"].append(row["record_level"])
        d["authors"] = sorted(set(d["authors"]) | {str(x) for x in row.get("authors", []) if x})
        raw_languages = row.get("languages", []) or []
        if isinstance(raw_languages, str):
            raw_languages = [raw_languages]
        d["languages"] = sorted(set(d["languages"]) | {str(x).strip() for x in raw_languages if x and str(x).strip()})
        d["cited_by_count"] = max(d.get("cited_by_count", 0) or 0, row.get("cited_by_count", 0) or 0)
        d["authorship_count"] = max(d.get("authorship_count", 0) or 0, row.get("authorship_count", 0) or 0)
        d["is_retracted"] = d["is_retracted"] or bool(row.get("is_retracted", False))
        for field in ("topics", "keywords"):
            d[field] = sorted(set(d[field]) | {x.strip() for x in row.get(field, []) if isinstance(x, str) and x.strip()})
        if not d["primary_topic"]: d["primary_topic"] = row.get("primary_topic", "")
        if source not in d["sources"]: d["sources"].append(source)
        d["source_ids"][source] = sid
        d["source_locations"].append({"path": str(path.relative_to(ROOT)), "line": line_no})
        d["license_metadata"].extend(row.get("license_metadata", []) or [])
    for d in grouped.values():
        if not d.get("document_family") or d.get("document_family") == "unknown":
            d["document_family"] = document_family(d.get("source_native_document_type") or d.get("type", ""))
    OUT.parent.mkdir(parents=True, exist_ok=True); REPORTS.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", encoding="utf-8") as out:
        for key in sorted(grouped): out.write(json.dumps(grouped[key], ensure_ascii=False) + "\n")
    multi = sum(1 for d in grouped.values() if len(d["sources"]) > 1)
    source_counts = Counter(s for d in grouped.values() for s in d["sources"])
    era_counts = Counter()
    dated_expressions = []
    for d in grouped.values():
        for dm in d.get("date_metadata", []):
            era_counts[dm.get("date_era", "unknown")] += 1
            if dm.get("date_start_year") is not None:
                dated_expressions.append((dm.get("date_start_year"), dm.get("date_end_year"), dm.get("date_expression", ""), dm.get("validation_status", "source_metadata_unverified")))
    language_counts = Counter(lang for d in grouped.values() for lang in d.get("languages", []))
    coverage = {"records_by_source": dict(source_counts), "records_by_document_family": {k: sum(1 for d in grouped.values() if d.get("document_family")==k) for k in sorted({d.get("document_family") for d in grouped.values()})},
        "records_with_date_metadata": sum(1 for d in grouped.values() if d.get("date_metadata")), "date_era_metadata_counts": dict(era_counts),
        "bce_metadata_records": sum(1 for d in grouped.values() for dm in d.get("date_metadata", []) if dm.get("date_era")=="BCE"),
        "language_code_counts": dict(language_counts.most_common(100)),
        "earliest_source_date_expression": min(dated_expressions, key=lambda x:x[0]) if dated_expressions else None,
        "date_quality_warning": "Source dates are unverified catalogue metadata. An early or BCE date must be checked against the underlying bibliographic record and edition context."}
    (REPORTS / "catalogue_coverage_summary.json").write_text(json.dumps(coverage, indent=2, ensure_ascii=False), encoding="utf-8")
    summary = {"source_rows": source_rows, "canonical_works": len(grouped), "merged_multi_source_works": multi,
        "duplicate_rows_collapsed": source_rows - len(grouped), "sources": sorted({s for d in grouped.values() for s in d["sources"]}),
        "historical_date_records": sum(len(d.get("date_metadata", [])) for d in grouped.values()),
        "coverage_report": "reports/catalogue_coverage_summary.json",
        "catalogue_record_count": sum(1 for d in grouped.values() if any(x in d.get("sources", []) for x in ("OpenLibrary", "OpenLibraryDump", "InternetArchive", "LibraryOfCongress", "LibraryOfCongressMARC", "ProjectGutenberg"))),
        "document_family_counts": {k: sum(1 for d in grouped.values() if d.get("document_family")==k) for k in sorted({d.get("document_family") for d in grouped.values()})},
        "output": str(OUT.relative_to(ROOT)), "built_at_utc": datetime.now(timezone.utc).isoformat(),
        "deduplication": "normalized DOI; source-specific ID fallback when DOI is absent",
        "warning": "Records without DOI cannot always be matched across databases; title similarity is not used as an automatic merge rule."}
    (REPORTS / "unified_corpus_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2)); return summary
