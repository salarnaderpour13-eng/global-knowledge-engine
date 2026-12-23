#!/usr/bin/env python3
"""Build a compact, provenance-preserving data bundle for the GKE web workspace."""
from __future__ import annotations
import csv, json
from pathlib import Path
from collections import Counter

ROOT = Path(__file__).resolve().parents[1]
REPORTS = ROOT / "reports"
OUT = ROOT / "web" / "data" / "gke-dashboard.json"

def load(name):
    with (REPORTS / name).open(encoding="utf-8") as f:
        return json.load(f)

network = load("global_concept_network.json")
history = load("historical_presence_timeline.json")
unified = load("unified_corpus_summary.json")
catalogue = load("catalogue_coverage_summary.json")
evidence = load("evidence_review_queue_summary.json")
knowledge = load("knowledge_analysis_summary.json")
source_audit = load("source_coverage_audit.json")

records = []
for r in history.get("records", []):
    records.append({
        "id": r.get("entity_id"),
        "name": r.get("name"),
        "category": r.get("category"),
        "categories": r.get("categories", []),
        "type": r.get("source_entity_type"),
        "from": r.get("start_year_signed"),
        "to": r.get("end_year_signed"),
        "fromLabel": r.get("start_label"),
        "toLabel": r.get("end_label"),
        "region": r.get("region") or "نامشخص",
        "tags": r.get("taxonomy_tags", []),
        "dateBasis": r.get("date_basis"),
        "measure": r.get("timeline_measure"),
        "interpretation": r.get("interpretation"),
        "sourcePoll": r.get("source_poll"),
    })

languages = sorted(
    [{"code": k, "count": v} for k, v in catalogue.get("language_code_counts", {}).items()],
    key=lambda x: x["count"], reverse=True
)[:30]

bundle = {
    "meta": {
        "product": "Global Knowledge Engine",
        "brand": "unboxDevelopersClub",
        "bundleVersion": "1.0.0",
        "builtAt": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(),
        "notice": "Each panel shows its source dataset and reporting date. Metrics from distinct snapshots are not additive."
    },
    "network": {
        "schemaVersion": network.get("schema_version"),
        "generatedAt": network.get("generated_at_utc"),
        "corpusDocuments": network.get("corpus_documents"),
        "topK": network.get("top_k"),
        "dateFilter": network.get("date_filter"),
        "rankingMethod": network.get("ranking_method"),
        "sourceDocumentTotals": network.get("source_document_totals", {}),
        "minimumEdgeFrequency": network.get("min_edge_frequency"),
        "nodes": network.get("nodes", []),
        "edges": network.get("edges", []),
        "edgeSemantics": network.get("edge_semantics"),
        "limitations": network.get("limitations", []),
    },
    "history": {
        "generatedAt": history.get("generated_at_utc"),
        "sourceDataset": history.get("source_dataset"),
        "recordCount": history.get("record_count"),
        "categoryCounts": history.get("category_counts", {}),
        "datedIntervals": history.get("dated_interval_count"),
        "datedEvents": history.get("dated_event_count"),
        "undatedOrPartial": history.get("undated_or_partial_count"),
        "timeAxis": history.get("time_axis", {}),
        "density": history.get("temporal_density", []),
        "records": records,
        "coverageStatus": history.get("coverage_status", {}),
        "limitations": history.get("limitations", []),
    },
    "corpus": {
        "builtAt": unified.get("built_at_utc"),
        "sourceRows": unified.get("source_rows"),
        "canonicalWorks": unified.get("canonical_works"),
        "multiSourceMerges": unified.get("merged_multi_source_works"),
        "catalogueRecords": unified.get("catalogue_record_count"),
        "documentFamilies": unified.get("document_family_counts", {}),
        "sources": unified.get("sources", []),
        "warning": unified.get("warning"),
    },
    "catalogue": {
        "recordsBySource": catalogue.get("records_by_source", {}),
        "recordsByFamily": catalogue.get("records_by_document_family", {}),
        "recordsWithDateMetadata": catalogue.get("records_with_date_metadata"),
        "dateEraCounts": catalogue.get("date_era_metadata_counts", {}),
        "bceMetadataRecords": catalogue.get("bce_metadata_records"),
        "languages": languages,
        "dateQualityWarning": catalogue.get("date_quality_warning"),
    },
    "sourceAudit": {
        "canonicalRecords": source_audit.get("canonical_records"),
        "knownGaps": source_audit.get("known_coverage_gaps", []),
        "interpretationWarning": source_audit.get("interpretation_warning"),
    },
    "evidence": {
        "generatedAt": evidence.get("generated_at_utc"),
        "documents": evidence.get("documents"),
        "claimCandidates": evidence.get("claim_candidates"),
        "reviewRows": evidence.get("evidence_review_rows"),
        "automatedClaimLinking": evidence.get("automated_claim_linking"),
        "automatedEvidencePolarity": evidence.get("automated_evidence_polarity"),
        "qualityAssessment": evidence.get("quality_assessment"),
        "importantLimit": evidence.get("important_limit"),
    },
    "knowledgeAnalysis": knowledge,
}
p=Path(__file__).resolve().parents[1]
OUT.parent.mkdir(parents=True, exist_ok=True)
payload=json.dumps(bundle, ensure_ascii=False, separators=(",", ":"))
OUT.write_text(payload, encoding="utf-8")
(OUT.parent / "gke-dashboard.js").write_text("window.GKE_DATA = " + payload + ";\n", encoding="utf-8")
print(f"Wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size:,} bytes)")
print(f"Wrote {(OUT.parent / 'gke-dashboard.js').relative_to(ROOT)} ({(OUT.parent / 'gke-dashboard.js').stat().st_size:,} bytes)")
print(f"network: {len(bundle['network']['nodes'])} nodes / {len(bundle['network']['edges'])} edges")
print(f"history: {len(records):,} records")
print(f"catalogue: {bundle['corpus']['canonicalWorks']:,} canonical works")

