"""Rights-aware triage of records for lawful full-text retrieval and translation.

This module does not fetch or redistribute text. It classifies only source-supplied
metadata and links, and deliberately treats missing rights as unknown.
"""
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CORPUS = ROOT / "data/processed/unified_corpus.jsonl"
OUT = ROOT / "data/processed/full_text_access_queue.jsonl"
REPORT = ROOT / "reports/full_text_access_audit.json"

OPEN_TERMS = ("public domain", "cc0", "cc-by", "cc by", "creative commons attribution",
              "cc-by-sa", "cc by-sa", "cc0 1.0", "open access")
RESTRICTED_TERMS = ("all rights reserved", "in copyright", "copyrighted", "restricted", "closed access")


def _strings(value):
    if value is None:
        return []
    if isinstance(value, str):
        return [value] if value.strip() else []
    if isinstance(value, list):
        return [str(x) for x in value if x]
    if isinstance(value, dict):
        return [str(x) for x in value.values() if x]
    return []


def classify_access(record):
    rights = []
    for item in record.get("license_metadata", []) or []:
        if isinstance(item, dict):
            rights.extend(_strings(item.get("rights_statement")))
            rights.extend(_strings(item.get("license")))
            rights.extend(_strings(item.get("license_url")))
        else:
            rights.extend(_strings(item))
    catalogue = record.get("catalogue_metadata", []) or []
    for item in catalogue:
        if isinstance(item, dict):
            meta = item.get("metadata", {})
            if isinstance(meta, dict):
                rights.extend(_strings(meta.get("licenseurl")))
                rights.extend(_strings(meta.get("rights")))
                rights.extend(_strings(meta.get("rights_statement")))
    rights_text = " | ".join(rights).lower()
    urls = _strings(record.get("landing_page_url")) + _strings(record.get("full_text_url"))
    urls += _strings(record.get("source_locations"))
    has_link = bool(record.get("landing_page_url") or record.get("full_text_url"))
    if any(term in rights_text for term in RESTRICTED_TERMS):
        status = "rights_restricted_or_closed"
    elif any(term in rights_text for term in OPEN_TERMS):
        status = "open_license_or_public_domain_candidate"
    elif has_link:
        status = "link_available_rights_unknown"
    elif record.get("abstract"):
        status = "metadata_or_abstract_only"
    else:
        status = "no_full_text_evidence"
    return {"access_status": status, "rights_statements": rights,
            "landing_page_url": record.get("landing_page_url", ""),
            "full_text_url": record.get("full_text_url", ""),
            "full_text_verified": False,
            "note": "A link or open-sounding label is not proof that the complete text is accessible or reusable; verify item-level terms and jurisdiction before retrieval."}


def build_full_text_access_audit():
    if not CORPUS.exists():
        raise FileNotFoundError(f"Unified corpus not found: {CORPUS}")
    rows = []
    counts = Counter()
    with CORPUS.open(encoding="utf-8") as src:
        for line in src:
            if not line.strip():
                continue
            doc = json.loads(line)
            access = classify_access(doc)
            row = {"canonical_id": doc.get("canonical_id"), "title": doc.get("title", ""),
                   "sources": doc.get("sources", []), "languages": doc.get("languages", []),
                   "date_metadata": doc.get("date_metadata", []), "abstract_available": bool(doc.get("abstract")),
                   **access}
            rows.append(row)
            counts[access["access_status"]] += 1
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", encoding="utf-8") as dst:
        for row in rows:
            dst.write(json.dumps(row, ensure_ascii=False) + "\n")
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    summary = {"records_audited": len(rows), "access_status_counts": dict(counts),
               "eligible_for_rights_review": counts["open_license_or_public_domain_candidate"],
               "requires_rights_review": counts["link_available_rights_unknown"],
               "full_text_verified_count": 0,
               "outputs": {"queue": str(OUT.relative_to(ROOT)), "report": str(REPORT.relative_to(ROOT))},
               "generated_at_utc": datetime.now(timezone.utc).isoformat(),
               "limitations": ["No full text was downloaded.", "No item-level license was independently verified.",
                               "Metadata availability does not establish full-text availability.",
                               "Public-domain status is jurisdiction- and edition-dependent."]}
    REPORT.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    return summary
