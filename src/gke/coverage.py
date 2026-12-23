"""Auditable source registry and corpus coverage diagnostics.

Coverage is descriptive of ingested records only; it is never presented as
coverage of all human knowledge or as a quality score.
"""
import json
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CORPUS = ROOT / "data/processed/unified_corpus.jsonl"
REPORTS = ROOT / "reports"

SOURCE_REGISTRY = {
    "OpenAlex": {"scope": "Cross-disciplinary scholarly works indexed by OpenAlex", "record_types": "articles, books, chapters, proceedings, datasets and other scholarly works", "temporal_scope": "Index-dependent; not a complete historical bibliography", "access": "API; terms and rate limits apply", "known_gap": "Historical, regional, non-digitized and non-indexed works are underrepresented"},
    "Crossref": {"scope": "Metadata deposited by Crossref members", "record_types": "journal articles, books, chapters, proceedings and related DOI records", "temporal_scope": "Depends on member deposits; DOI era and retrospective deposits vary", "access": "Public REST API", "known_gap": "No DOI or deposit does not imply a work is absent from scholarship"},
    "OpenLibrary": {"scope": "Open Library work-level search records", "record_types": "book work records", "temporal_scope": "Catalogue metadata; dates may be approximate or inherited", "access": "Public Search API", "known_gap": "Catalogue coverage and metadata quality vary by language and region"},
    "OpenLibraryDump": {"scope": "Open Library bulk work and edition records", "record_types": "work and edition records", "temporal_scope": "Monthly dump snapshot; not a complete world bibliography", "access": "Bulk dump", "known_gap": "Coverage and record quality vary; work/edition relationships require validation"},
    "InternetArchive": {"scope": "Internet Archive digital item metadata", "record_types": "digitized items, scans, contributed records and serials", "temporal_scope": "Item metadata dates, not necessarily composition dates", "access": "Advanced Search API", "known_gap": "Digital item is not equivalent to a canonical intellectual work"},
    "LibraryOfCongress": {"scope": "Library of Congress digitized collection API records", "record_types": "digitized collection items and descriptions", "temporal_scope": "Collection-specific", "access": "Public JSON API", "known_gap": "JSON API is not the complete Library of Congress catalogue"},
    "LibraryOfCongressMARC": {"scope": "Retrospective MARC distribution records", "record_types": "bibliographic catalogue records", "temporal_scope": "Retrospective catalogue snapshot", "access": "MDSConnect bulk files", "known_gap": "Catalogue record dates must be distinguished from work creation dates"},
    "PapyriInfoAPIS": {"scope": "Collections-based papyrological catalogue", "record_types": "papyri, ostraca, wooden tablets and related written artefacts; published and unpublished material", "temporal_scope": "Ancient documentary witnesses with object-specific dating", "access": "Public web resources and documented data services; verify current endpoint and terms before bulk harvesting", "known_gap": "Collection- and institution-dependent; many unpublished records have sparse descriptions"},
    "ChroniclingAmerica": {"scope": "Library of Congress historic American newspaper collection", "record_types": "digitized newspaper page records and related issue/title metadata", "temporal_scope": "Historic newspaper collection; page-level dates", "access": "Public loc.gov JSON API; no key; conservative rate limiting", "known_gap": "Digitized subset only; page date does not establish the composition date of every printed text"},
    "arXiv": {"scope": "Open scholarly preprints in covered disciplines", "record_types": "preprints and version metadata", "temporal_scope": "Modern scholarly publishing era", "access": "Public export API; no API key", "known_gap": "Discipline coverage is selective; preprint date is not always formal publication date"},
    "PubMed": {"scope": "Biomedical and life-sciences bibliographic records", "record_types": "citations, abstracts and links to full text where available", "temporal_scope": "Retrospective and current biomedical literature", "access": "NCBI E-utilities public access; API key optional, not required for basic use", "known_gap": "Biomedical scope only; full text availability and rights vary"},
    "ProjectGutenberg": {"scope": "Public-domain and freely distributable ebooks", "record_types": "ebook catalogues and full-text editions", "temporal_scope": "Primarily historical works with modern digital edition dates", "access": "Public catalogue and downloadable files; no API key", "known_gap": "Language and rights-jurisdiction coverage vary; digital edition date differs from composition date"},
    "OAI-PMHRepositories": {"scope": "Participating institutional repositories and digital libraries", "record_types": "repository metadata records and linked digital objects", "temporal_scope": "Repository-dependent", "access": "Public OAI-PMH endpoints where enabled; no API key in public repositories", "known_gap": "Endpoint availability, metadata quality, pagination and reuse terms vary by institution"},
    "PapyriInfoDCLP": {"scope": "Digital Corpus of Literary Papyri", "record_types": "literary, sub-literary and non-documentary ancient papyrus texts", "temporal_scope": "Ancient textual witnesses; object date is not automatically composition date", "access": "Public papyri/idp.data GitHub repository; project documentation states CC BY 3.0", "known_gap": "Fragmentary survival and uneven transcription; only a bounded XML sample has been inspected"},
    "ScaifeATLAS": {"scope": "Scaife ATLAS CTS library", "record_types": "Greek, Latin and selected other-language textual groups, works and editions", "temporal_scope": "Ancient and later texts; composition and edition dates are not generally supplied by hierarchy metadata", "access": "Public CTS library pages and text/XML endpoints; edition-level reuse rights require review", "known_gap": "Only a small resumable hierarchy sample is currently ingested; full texts are not downloaded"},
    "PerseusCanonical": {"scope": "Perseus Digital Library canonical Greek and Latin repositories", "record_types": "CTS container metadata and XML text-edition records", "temporal_scope": "Ancient Greek and Latin works; composition dates are not inferred from repository paths", "access": "Public GitHub repositories; default repository license CC BY-SA 4.0, with component-level rights caveat", "known_gap": "Only CTS container headers are sampled; XML text bodies are not imported"},
    "OpenITI": {"scope": "Open Islamicate Texts Initiative release repository", "record_types": "Author, book and text-version metadata sidecars for Arabic and other Islamicate texts", "temporal_scope": "Premodern Islamicate corpus; Hijri dates require explicit calendar parsing", "access": "Public GitHub metadata paths; per-text license not independently verified", "known_gap": "Repository tree is truncated in the API response; metadata sampling only; Persian coverage is limited and uneven"},
    "DatabaseOfReligiousHistory": {"scope": "Expert-authored, structured historical entries on religious groups, places and texts across regions and periods", "record_types": "Expert questionnaires, group/place/text records, qualitative comments and references", "temporal_scope": "Historical coverage varies by entry and scholarly contribution", "access": "Official SCCSR v1 dataset dump downloaded from Zenodo record 12572187 under CC BY 4.0; do not scrape the live site", "known_gap": "The 2024-06-23 v1 snapshot is expert-contributed and unevenly distributed across time and space; it is not a complete census"},
    "DatabaseForIndigenousCulturalEvolution": {"scope": "Open-access comparative database of Indigenous cultural variation", "record_types": "Cultural datasets and structured questionnaires; not a religion-only catalogue", "temporal_scope": "Dataset-specific", "access": "Public project website; verify dataset-level reuse terms", "known_gap": "Not a complete census of peoples or religions; use only as a cross-reference and discovery aid"},
}


def _read_corpus():
    if not CORPUS.exists():
        raise SystemExit("Build corpus first: python -m gke.cli build-corpus")
    with CORPUS.open(encoding="utf-8") as stream:
        for line in stream:
            if line.strip():
                try:
                    yield json.loads(line)
                except json.JSONDecodeError:
                    continue


def audit_coverage(start_year=-600, end_year=2026, annual_minimum=20, annual_target=50):
    docs = list(_read_corpus())
    source_docs = defaultdict(list)
    for doc in docs:
        for source in doc.get("sources", []) or []:
            source_docs[source].append(doc)

    source_report = {}
    for source in sorted(set(source_docs) | set(SOURCE_REGISTRY)):
        rows = source_docs.get(source, [])
        descriptor = SOURCE_REGISTRY.get(source, {"scope": "Not yet documented", "record_types": "Unknown", "temporal_scope": "Unknown", "access": "Unknown", "known_gap": "Add source-specific scope documentation"})
        years = [int(d["publication_year"]) for d in rows if str(d.get("publication_year", "")).lstrip("-").isdigit()]
        source_report[source] = {
            **descriptor,
            "canonical_records_with_source": len(rows),
            "records_with_doi": sum(bool(d.get("doi")) for d in rows),
            "records_with_abstract": sum(bool((d.get("abstract") or "").strip()) for d in rows),
            "records_with_language": sum(bool(d.get("languages")) for d in rows),
            "records_with_authors": sum(bool(d.get("authors")) for d in rows),
            "publication_year_min_max": [min(years), max(years)] if years else None,
            "year_values_require_validation": sum(1 for d in rows if any(
                (dm.get("date_start_year") is not None and (dm.get("date_start_year") < 1000 or dm.get("date_start_year") > 2026))
                for dm in (d.get("date_metadata") or []) if isinstance(dm, dict))),
        }

    families = Counter(d.get("document_family", "unknown") for d in docs)
    languages = Counter(lang for d in docs for lang in (d.get("languages") or []))
    year_bins = Counter()
    for d in docs:
        y = d.get("publication_year")
        if not isinstance(y, int):
            continue
        if y < 0: bucket = "BCE (source year; validate era)"
        elif y < 500: bucket = "1–499 CE (source year; validate era)"
        elif y < 1500: bucket = "500–1499"
        elif y < 1800: bucket = "1500–1799"
        elif y < 1900: bucket = "1800–1899"
        elif y < 2000: bucket = "1900–1999"
        else: bucket = "2000+"
        year_bins[bucket] += 1

    # Keep date bases separate: a publication year must never be silently
    # treated as a composition date or manuscript-witness date.
    basis_year_ids = defaultdict(lambda: defaultdict(set))
    interval_record_ids = defaultdict(set)
    for d in docs:
        py = d.get("publication_year")
        if isinstance(py, int) and py != 0 and start_year <= py <= end_year:
            basis_year_ids["publication_or_source_publication_year"][py].add(d.get("canonical_id") or d.get("work_id") or d.get("title") or str(id(d)))
        for dm in (d.get("date_metadata") or []):
            if not isinstance(dm, dict):
                continue
            basis = str(dm.get("date_basis") or "unspecified_catalogue_date")
            lo, hi = dm.get("date_start_year"), dm.get("date_end_year")
            if isinstance(lo, int) and isinstance(hi, int) and lo != 0 and hi != 0:
                if lo == hi and start_year <= lo <= end_year:
                    basis_year_ids[basis][lo].add(d.get("canonical_id") or d.get("work_id") or d.get("title") or str(id(d)))
                elif lo <= hi:
                    interval_record_ids[basis].add(d.get("canonical_id") or d.get("work_id") or d.get("title") or str(id(d)))

    annual_matrices = {}
    for basis, year_ids in sorted(basis_year_ids.items()):
        annual_matrices[basis] = [{
            "year": year, "era": "BCE" if year < 0 else "CE",
            "distinct_canonical_records": len(year_ids.get(year, set())),
            "minimum_target": annual_minimum, "stretch_target": annual_target,
            "minimum_met": len(year_ids.get(year, set())) >= annual_minimum,
            "stretch_met": len(year_ids.get(year, set())) >= annual_target,
            "shortfall_to_minimum": max(0, annual_minimum-len(year_ids.get(year, set()))),
        } for year in range(start_year, end_year + 1) if year != 0]
    interval_records = {basis: len(ids) for basis, ids in interval_record_ids.items()}
    primary_matrix = annual_matrices.get("publication_or_source_publication_year", [])
    annual_slots = len(primary_matrix) if primary_matrix else len([y for y in range(start_year, end_year+1) if y != 0])

    gaps = [
        "Ancient and medieval primary texts: specialist manuscript and language corpora are needed; general indexes are insufficient.",
        "Non-Latin scripts and regional bibliographies: coverage is uneven and requires language/region-specific sources.",
        "Oral, Indigenous and community-held knowledge: often absent from conventional scholarly metadata and must not be treated as nonexistent.",
        "Unpublished manuscripts, archival collections and non-digitized works: require catalogue-level and institution-specific ingestion.",
        "Full text and rights: metadata availability does not imply lawful full-text access or text-mining permission.",
        "Work/edition/translation identity: explicit relationships and human validation are still required before entity consolidation.",
    ]
    result = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "canonical_records": len(docs),
        "historical_window": {"start_year": start_year, "end_year": end_year, "year_zero": "excluded", "annual_minimum_target": annual_minimum, "annual_stretch_target": annual_target, "annual_slots": annual_slots, "minimum_total_target": annual_slots * annual_minimum, "stretch_total_target": annual_slots * annual_target, "annual_matrices_by_date_basis": annual_matrices, "interval_records_not_assigned_to_single_year": dict(interval_records), "publication_year_years_meeting_minimum": sum(x["minimum_met"] for x in primary_matrix), "publication_year_years_below_minimum": sum(not x["minimum_met"] for x in primary_matrix)},
        "records_by_document_family": dict(families),
        "publication_year_buckets_from_corpus_field": dict(year_bins),
        "language_codes_top_50": dict(languages.most_common(50)),
        "sources": source_report,
        "known_coverage_gaps": gaps,
        "interpretation_warning": "This report describes only records currently ingested. It is not a measure of the amount of human knowledge, global publication output, completeness, representativeness, or evidence quality. Publication-year, composition, first-attestation, manuscript-witness, edition, translation, issue and archival dates are counted in separate date-basis matrices; date intervals are not assigned to a single year. Publication year is not automatically a work's composition date. Annual targets are collection goals; shortfalls must remain visible and must never be filled with invented or duplicated records.",
    }
    REPORTS.mkdir(parents=True, exist_ok=True)
    target = REPORTS / "source_coverage_audit.json"
    target.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"report": str(target.relative_to(ROOT)) if target.is_relative_to(ROOT) else str(target), "canonical_records": len(docs), "sources_with_records": {k: v["canonical_records_with_source"] for k, v in source_report.items() if v["canonical_records_with_source"]}, "known_coverage_gaps": len(gaps)}, ensure_ascii=False, indent=2))
    return result
