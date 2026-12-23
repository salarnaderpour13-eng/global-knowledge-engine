import argparse
import csv
import json
import os
import re
import time
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode

import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw" / "openalex_works.jsonl"
PROCESSED = ROOT / "data" / "processed"
REPORTS = ROOT / "reports"
BASE = "https://api.openalex.org/works"


def reconstruct_abstract(index):
    if not isinstance(index, dict):
        return ""
    words = []
    for token, positions in index.items():
        for pos in positions:
            words.append((pos, token))
    return " ".join(token for _, token in sorted(words))


def normalize_work(w):
    ids = w.get("ids") or {}
    doi = (ids.get("doi") or w.get("doi") or "").lower().strip()
    if doi.startswith("https://doi.org/"):
        doi = doi[len("https://doi.org/"):]
    topics = []
    for item in w.get("topics") or []:
        if isinstance(item, dict) and item.get("display_name"):
            topics.append(item["display_name"].strip())
    keywords = []
    for item in w.get("keywords") or []:
        if isinstance(item, dict) and item.get("display_name"):
            keywords.append(item["display_name"].strip())
    title = (w.get("title") or "").strip()
    abstract = reconstruct_abstract(w.get("abstract_inverted_index"))
    return {
        "work_id": w.get("id", ""), "doi": doi, "title": title,
        "publication_year": w.get("publication_year"),
        "type": w.get("type"), "cited_by_count": w.get("cited_by_count", 0),
        "primary_topic": ((w.get("primary_topic") or {}).get("display_name") if isinstance(w.get("primary_topic"), dict) else ""),
        "topics": topics, "keywords": keywords, "abstract": abstract,
        "authorship_count": len(w.get("authorships") or []),
        "is_retracted": bool(w.get("is_retracted", False)),
        "landing_page_url": w.get("primary_location", {}).get("landing_page_url") if isinstance(w.get("primary_location"), dict) else "",
        "source": "OpenAlex"
    }


def ingest(limit, from_year, to_year, per_page=100, mailto=None):
    # Load a private Box-side key file when present; never print or commit it.
    secret_file = Path.home() / ".config" / "gke" / "openalex.env"
    if secret_file.exists():
        for line in secret_file.read_text(encoding="utf-8").splitlines():
            if line.startswith("OPENALEX_API_KEY=") and not os.getenv("OPENALEX_API_KEY"):
                os.environ["OPENALEX_API_KEY"] = line.split("=", 1)[1].strip()
    RAW.parent.mkdir(parents=True, exist_ok=True)
    api_key = os.getenv("OPENALEX_API_KEY")
    mailto = mailto or os.getenv("OPENALEX_MAILTO")
    filters = []
    if from_year is not None:
        filters.append(f"from_publication_date:{from_year}-01-01")
    if to_year is not None:
        filters.append(f"to_publication_date:{to_year}-12-31")
    params = {"per-page": min(per_page, 100), "cursor": "*", "select": "id,doi,title,publication_year,type,cited_by_count,primary_topic,topics,keywords,abstract_inverted_index,authorships,is_retracted,primary_location"}
    if filters:
        params["filter"] = ",".join(filters)
    if mailto:
        params["mailto"] = mailto
    if api_key:
        params["api_key"] = api_key
    headers = {"User-Agent": "GlobalKnowledgeEngine/0.1 (research prototype)"}
    seen = set()
    count = 0
    with RAW.open("w", encoding="utf-8") as out:
        while count < limit:
            url = BASE + "?" + urllib.parse.urlencode(params)
            request = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(request, timeout=60) as response:
                payload = json.loads(response.read().decode("utf-8"))
            results = payload.get("results", [])
            if not results:
                break
            for w in results:
                row = normalize_work(w)
                key = row["doi"] or row["work_id"]
                if not key or key in seen:
                    continue
                seen.add(key)
                out.write(json.dumps(row, ensure_ascii=False) + "\n")
                count += 1
                if count >= limit:
                    break
            params["cursor"] = (payload.get("meta") or {}).get("next_cursor")
            if not params["cursor"]:
                break
            time.sleep(0.12)
    summary = {"retrieved": count, "from_year": from_year, "to_year": to_year,
               "source": "OpenAlex", "retrieved_at_utc": datetime.now(timezone.utc).isoformat(),
               "filters": filters, "api_key_used": bool(api_key)}
    REPORTS.mkdir(parents=True, exist_ok=True)
    (REPORTS / "ingest_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


def tokenize(text):
    # Transparent baseline phrase extraction; not a substitute for a reviewed ontology.
    tokens = re.findall(r"[a-z][a-z0-9-]{2,}", (text or "").lower())
    stop = set("the and for with from that this are was were into about between through using based study studies results method methods model models paper research".split())
    return [t for t in tokens if t not in stop]


def analyze():
    if not RAW.exists():
        raise SystemExit("No raw data found. Run: python -m gke.cli ingest")
    docs = []
    with RAW.open(encoding="utf-8") as f:
        for line in f:
            if line.strip():
                docs.append(json.loads(line))
    PROCESSED.mkdir(parents=True, exist_ok=True)
    REPORTS.mkdir(parents=True, exist_ok=True)
    with (PROCESSED / "documents.csv").open("w", newline="", encoding="utf-8") as f:
        fields = ["work_id", "doi", "title", "publication_year", "type", "cited_by_count", "primary_topic", "authorship_count", "is_retracted", "landing_page_url"]
        writer = csv.DictWriter(f, fieldnames=fields); writer.writeheader()
        for d in docs:
            writer.writerow({k: d.get(k) for k in fields})

    doc_freq, yearly, edges = Counter(), Counter(), Counter()
    for d in docs:
        concepts = set(x.strip() for x in (d.get("topics", []) + d.get("keywords", [])) if x and x.strip())
        # Also collect transparent unigram candidates from title/abstract, kept separately as candidate terms.
        candidate_terms = set(tokenize(d.get("title", "") + " " + d.get("abstract", "")))
        for c in concepts:
            doc_freq[c] += 1
            if d.get("publication_year"):
                yearly[(c, d["publication_year"])] += 1
        sorted_c = sorted(concepts)
        for i, a in enumerate(sorted_c):
            for b in sorted_c[i+1:]:
                edges[(a, b)] += 1

    def write_rows(path, headers, rows):
        with path.open("w", newline="", encoding="utf-8") as f:
            w = csv.writer(f); w.writerow(headers); w.writerows(rows)
    write_rows(PROCESSED / "concept_frequency.csv", ["concept", "document_frequency", "corpus_prevalence_pct"],
               [(c, n, round(n / max(len(docs), 1) * 100, 4)) for c, n in doc_freq.most_common()])
    write_rows(PROCESSED / "concept_yearly.csv", ["concept", "year", "document_frequency"],
               [(c, y, n) for (c, y), n in sorted(yearly.items(), key=lambda x: (x[0][0], x[0][1]))])
    write_rows(PROCESSED / "concept_cooccurrence.csv", ["concept_a", "concept_b", "cooccurring_documents"],
               [(a, b, n) for (a, b), n in edges.most_common()])
    summary = {"documents": len(docs), "unique_concepts": len(doc_freq), "cooccurrence_edges": len(edges),
               "note": "Concepts are OpenAlex topics/keywords; term candidates are not yet promoted to concepts. Counts measure corpus presence, not truth or evidence certainty.",
               "analyzed_at_utc": datetime.now(timezone.utc).isoformat()}
    (REPORTS / "run_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


def main():
    parser = argparse.ArgumentParser(prog="gke")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("ingest"); p.add_argument("--limit", type=int, default=1000); p.add_argument("--from-year", type=int, default=None); p.add_argument("--to-year", type=int, default=None); p.add_argument("--mailto")
    h = sub.add_parser("ingest-history"); h.add_argument("--max-pages", type=int, default=10); h.add_argument("--per-page", type=int, default=100); h.add_argument("--year-limit", type=int, default=None)
    oc = sub.add_parser("ingest-openalex-concept"); oc.add_argument("--query", action="append", required=True); oc.add_argument("--max-pages", type=int, default=10); oc.add_argument("--per-page", type=int, default=100)
    cc = sub.add_parser("ingest-crossref-concept"); cc.add_argument("--query", action="append", required=True); cc.add_argument("--max-pages", type=int, default=5); cc.add_argument("--rows", type=int, default=500)
    c = sub.add_parser("ingest-crossref"); c.add_argument("--from-year", type=int, required=True); c.add_argument("--to-year", type=int, required=True); c.add_argument("--max-pages", type=int, default=10); c.add_argument("--rows", type=int, default=500)
    sub.add_parser("build-corpus")
    sub.add_parser("analyze-corpus")
    cp = sub.add_parser("concept-profile"); cp.add_argument("--term", required=True); cp.add_argument("--aliases", default=""); cp.add_argument("--top-k", type=int, default=100); cp.add_argument("--max-expansion-rounds", type=int, default=4); cp.add_argument("--min-candidate-frequency", type=int, default=2)
    gn = sub.add_parser("concept-network"); gn.add_argument("--top-k", type=int, default=100); gn.add_argument("--min-edge-frequency", type=int, default=2); gn.add_argument("--max-edges", type=int, default=5000); gn.add_argument("--start-year", type=int, default=None); gn.add_argument("--end-year", type=int, default=None)
    pg = sub.add_parser("project-graph"); pg.add_argument("--input", required=True); pg.add_argument("--output-dir", default="reports/project_graph"); pg.add_argument("--min-candidate-frequency", type=int, default=2); pg.add_argument("--max-nodes", type=int, default=500); pg.add_argument("--max-edges", type=int, default=10000); pg.add_argument("--aliases", default=""); pg.add_argument("--snapshot", default="")
    ac = sub.add_parser("audit-coverage"); ac.add_argument("--start-year", type=int, default=-600); ac.add_argument("--end-year", type=int, default=2026); ac.add_argument("--annual-minimum", type=int, default=20); ac.add_argument("--annual-target", type=int, default=50)
    sub.add_parser("build-review-queues")
    ca = sub.add_parser("ingest-chronicling-america"); ca.add_argument("--query", default="*"); ca.add_argument("--max-pages", type=int, default=1); ca.add_argument("--rows", type=int, default=25); ca.add_argument("--start-date"); ca.add_argument("--end-date")
    sub.add_parser("run-broad-source-pilot")
    tq = sub.add_parser("build-persian-translation-queue"); tq.add_argument("--limit", type=int, default=None)
    sub.add_parser("audit-full-text-access")
    sub.add_parser("build-religious-ontology")
    sub.add_parser("init-religious-history")
    sub.add_parser("audit-religious-history")
    sub.add_parser("ingest-drh-sccsr")
    sub.add_parser("run-local-model-pilot")
    sub.add_parser("analyze-discipline-keywords")
    sub.add_parser("init-acceptance-use-register")
    mb = sub.add_parser("run-local-model-batch"); mb.add_argument("--limit", type=int, default=6)
    pg = sub.add_parser("ingest-project-gutenberg"); pg.add_argument("--max-records", type=int, default=None)
    hc = sub.add_parser("ingest-historical-catalogues"); hc.add_argument("--max-pages", type=int, default=2); hc.add_argument("--page-size", type=int, default=50); hc.add_argument("--loc-query", default="ancient manuscripts"); hc.add_argument("--openlibrary-query", default="*:*" ); hc.add_argument("--archive-query", default="mediatype:texts")
    hm = sub.add_parser("ingest-loc-marcxml"); hm.add_argument("--input", required=True); hm.add_argument("--max-records", type=int, default=None)
    od = sub.add_parser("ingest-openlibrary-dump"); od.add_argument("--input", required=True); od.add_argument("--max-records", type=int, default=None)
    sa = sub.add_parser("ingest-scaife-atlas"); sa.add_argument("--max-groups", type=int, default=30); sa.add_argument("--max-works", type=int, default=250)
    pd = sub.add_parser("ingest-papyri-dclp"); pd.add_argument("--max-xml-downloads", type=int, default=300)
    pc = sub.add_parser("ingest-perseus-canonical"); pc.add_argument("--max-header-fetches", type=int, default=400)
    oi = sub.add_parser("ingest-openiti-metadata"); oi.add_argument("--max-yaml-fetches", type=int, default=300)
    sub.add_parser("analyze")
    sub.add_parser("build-historical-presence")
    ui = sub.add_parser("ingest-unesco-ich"); ui.add_argument("--max-records", type=int, default=None)
    ms = sub.add_parser("serve-mobile"); ms.add_argument("--host", default="127.0.0.1"); ms.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if args.command == "serve-mobile":
        from gke.mobile_api import serve
        serve(args.host,args.port)
    elif args.command == "ingest": ingest(args.limit, args.from_year, args.to_year, mailto=args.mailto)
    elif args.command == "ingest-history":
        from gke.history_ingest import ingest_history
        ingest_history(args.max_pages, args.per_page, args.year_limit)
    elif args.command == "ingest-openalex-concept":
        from gke.crossref_ingest import ingest_openalex_concept
        print(json.dumps(ingest_openalex_concept(args.query,args.max_pages,args.per_page),ensure_ascii=False,indent=2))
    elif args.command == "ingest-crossref-concept":
        from gke.crossref_ingest import ingest_crossref_concept
        print(json.dumps(ingest_crossref_concept(args.query,args.max_pages,args.rows),ensure_ascii=False,indent=2))
    elif args.command == "ingest-crossref":
        from gke.crossref_ingest import ingest_crossref
        ingest_crossref(args.from_year, args.to_year, args.max_pages, args.rows)
    elif args.command == "build-corpus":
        from gke.corpus import build_unified_corpus
        build_unified_corpus()
    elif args.command == "analyze-corpus":
        from gke.knowledge_engine import analyze_corpus
        analyze_corpus()
    elif args.command == "concept-profile":
        from gke.concept_explorer import build_concept_profile
        aliases=[x.strip() for x in args.aliases.split(";") if x.strip()]
        result=build_concept_profile(args.term, aliases or None, args.top_k, args.max_expansion_rounds, args.min_candidate_frequency)
        print(json.dumps({"report":result["report"],"topology":result["topology"],"keyword_csv":result["keyword_csv"],"corpus_records_matching":result["profile"]["corpus_records_matching"],"top_keywords":result["profile"]["top_keywords"][:10]},ensure_ascii=False,indent=2))
    elif args.command == "concept-network":
        from gke.concept_network import build_concept_network
        print(json.dumps(build_concept_network(args.top_k,args.min_edge_frequency,args.max_edges,args.start_year,args.end_year),ensure_ascii=False,indent=2))
    elif args.command == "project-graph":
        from gke.project_graph import build_project_graph, build_project_timeline, load_project_records, write_project_graph
        records=load_project_records(args.input)
        aliases=json.loads(Path(args.aliases).read_text(encoding="utf-8")) if args.aliases else None
        graph=build_project_graph(records,min_candidate_frequency=args.min_candidate_frequency,max_nodes=args.max_nodes,max_edges=args.max_edges,alias_mapping=aliases,snapshot_path=args.snapshot or None)
        timeline=build_project_timeline(graph,records)
        outputs=write_project_graph(graph,args.output_dir,timeline)
        print(json.dumps({"summary":graph["summary"],"outputs":outputs},ensure_ascii=False,indent=2))
    elif args.command == "audit-coverage":
        from gke.coverage import audit_coverage
        audit_coverage(args.start_year, args.end_year, args.annual_minimum, args.annual_target)
    elif args.command == "ingest-chronicling-america":
        from gke.broad_sources import ingest_chronicling_america
        print(json.dumps(ingest_chronicling_america(args.query, args.max_pages, args.rows, args.start_date, args.end_date), ensure_ascii=False, indent=2))
    elif args.command == "run-broad-source-pilot":
        from gke.broad_sources import run_broad_source_pilot
        print(json.dumps(run_broad_source_pilot(), ensure_ascii=False, indent=2))
    elif args.command == "ingest-project-gutenberg":
        from gke.historical_catalogues import ingest_project_gutenberg_catalog
        print(json.dumps(ingest_project_gutenberg_catalog(args.max_records), ensure_ascii=False, indent=2))
    elif args.command == "audit-full-text-access":
        from gke.access_audit import build_full_text_access_audit
        print(json.dumps(build_full_text_access_audit(), indent=2))
    elif args.command == "build-religious-ontology":
        from gke.religious_ontology import write_seed_ontology
        print(json.dumps(write_seed_ontology(), ensure_ascii=False, indent=2))
    elif args.command == "init-religious-history":
        from gke.religious_history import initialize_tables, build_coverage_report
        print(json.dumps({"initialization": initialize_tables(), "coverage": build_coverage_report()}, ensure_ascii=False, indent=2))
    elif args.command == "audit-religious-history":
        from gke.religious_history import build_coverage_report
        print(json.dumps(build_coverage_report(), ensure_ascii=False, indent=2))
    elif args.command == "ingest-drh-sccsr":
        from gke.religious_history import ingest_drh_sccsr_v1, build_coverage_report
        result = ingest_drh_sccsr_v1()
        print(json.dumps({"ingestion": result, "coverage": build_coverage_report()}, ensure_ascii=False, indent=2))
    elif args.command == "run-local-model-pilot":
        from gke.model_ensemble import run_pilot
        result = run_pilot()
        print(json.dumps({"models_succeeded": result["models_succeeded"], "models_failed": result["models_failed"], "candidate_consensus": result["candidate_consensus"], "report": "reports/local_model_ensemble_pilot.json"}, ensure_ascii=False, indent=2))
    elif args.command == "run-local-model-batch":
        from gke.model_ensemble import run_batch
        result = run_batch(args.limit)
        print(json.dumps({"records_completed": result["records_completed"], "record_errors": result["record_errors"], "per_model_diagnostics": result["per_model_diagnostics"], "aggregate_candidates": result["aggregate_candidates"], "report": "reports/local_model_ensemble_batch.json"}, ensure_ascii=False, indent=2))
    elif args.command == "analyze-discipline-keywords":
        from gke.discipline_reception import analyze_discipline_keywords
        result = analyze_discipline_keywords()
        print(json.dumps({"documents_scanned":result["documents_scanned"],"documents_without_keyword_match":result["documents_without_keyword_match"],"disciplines":len(result["disciplines"]),"report":"reports/discipline_keyword_coverage.json"},ensure_ascii=False,indent=2))
    elif args.command == "init-acceptance-use-register":
        from gke.discipline_reception import initialize_adoption_register
        print(json.dumps(initialize_adoption_register(),ensure_ascii=False,indent=2))
    elif args.command == "build-persian-translation-queue":
        from gke.multilingual import build_persian_translation_queue
        build_persian_translation_queue(args.limit)
    elif args.command == "build-review-queues":
        from gke.evidence_engine import build_review_queues
        build_review_queues()
    elif args.command == "ingest-historical-catalogues":
        from gke.historical_catalogues import ingest_historical_catalogues
        ingest_historical_catalogues(args.max_pages, args.page_size, args.loc_query, args.openlibrary_query, args.archive_query)
    elif args.command == "ingest-loc-marcxml":
        from gke.historical_catalogues import ingest_loc_marcxml
        ingest_loc_marcxml(args.input, args.max_records)
    elif args.command == "ingest-openlibrary-dump":
        from gke.historical_catalogues import ingest_openlibrary_dump
        ingest_openlibrary_dump(args.input, args.max_records)
    elif args.command == "ingest-scaife-atlas":
        from gke.historical_catalogues import ingest_scaife_atlas
        print(json.dumps(ingest_scaife_atlas(args.max_groups, args.max_works), ensure_ascii=False, indent=2))
    elif args.command == "ingest-papyri-dclp":
        from gke.historical_catalogues import ingest_papyri_dclp
        print(json.dumps(ingest_papyri_dclp(max_xml_downloads=args.max_xml_downloads), ensure_ascii=False, indent=2))
    elif args.command == "ingest-perseus-canonical":
        from gke.historical_catalogues import ingest_perseus_canonical
        print(json.dumps(ingest_perseus_canonical(args.max_header_fetches), ensure_ascii=False, indent=2))
    elif args.command == "ingest-openiti-metadata":
        from gke.historical_catalogues import ingest_openiti_metadata
        print(json.dumps(ingest_openiti_metadata(args.max_yaml_fetches), ensure_ascii=False, indent=2))
    elif args.command == "ingest-unesco-ich":
        from gke.unesco_ich import ingest_unesco_ich
        print(json.dumps(ingest_unesco_ich(args.max_records), ensure_ascii=False, indent=2))
    elif args.command == "build-historical-presence":
        from gke.historical_presence import build_historical_presence
        print(json.dumps(build_historical_presence(), ensure_ascii=False, indent=2))
    elif args.command == "analyze": analyze()

if __name__ == "__main__":
    main()
