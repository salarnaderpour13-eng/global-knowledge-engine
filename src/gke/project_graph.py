"""Build an auditable project-level concept network from imported research records.

The module deliberately keeps source-provided keywords separate from text-derived
candidate phrases. Document co-occurrence is a descriptive relation, not evidence
of causality, theoretical equivalence, acceptance, or historical influence.
"""
from __future__ import annotations

import csv
import hashlib
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SNAPSHOT = ROOT / "reports" / "global_concept_network.json"

# This seed is intentionally small and reviewable. Project owners may supply their
# own mapping file with the same {canonical_label: [aliases...]} shape.
DEFAULT_ALIASES: dict[str, list[str]] = {
    "general relativity": [
        "general relativity", "general theory of relativity",
        "نسبیت عام", "نظریه نسبیت عام", "relatividad general",
        "relativité générale", "allgemeine relativität",
    ],
    "quantum mechanics": [
        "quantum mechanics", "quantum theory", "mechanics quantum",
        "مکانیک کوانتومی", "نظریه کوانتومی", "mécanique quantique",
        "quantenmechanik",
    ],
    "artificial intelligence": [
        "artificial intelligence", "ai", "هوش مصنوعی",
        "intelligence artificielle", "künstliche intelligenz",
    ],
    "machine learning": [
        "machine learning", "یادگیری ماشین", "apprentissage automatique",
        "maschinelles lernen",
    ],
    "neuroscience": [
        "neuroscience", "neurosciences", "علوم اعصاب",
        "علم الأعصاب", "neurociencia",
    ],
    "complex systems": [
        "complex systems", "complex system", "سیستم های پیچیده",
        "سیستم‌های پیچیده", "systèmes complexes", "komplexe systeme",
    ],
    "philosophy of science": [
        "philosophy of science", "فلسفه علم", "فلسفهٔ علم",
        "philosophie des sciences", "wissenschaftsphilosophie",
    ],
}

STOPWORDS = set("""
a an the and or but if then else for to of in on at by with from into through
between about over under is are was were be been being this that these those
as it its their our your we they he she them his her you i my me us not no nor
can could may might must should would will do does did done have has had having
use used using based study studies research paper article result results method
methods model models approach approaches analysis analyses evidence data
new one two three first second third also more most less many several various
""".split()) | set("""
و یا از به در بر با برای که این آن آن‌ها آنها یک است هستند بود بودند شده
شود می های ها را راى به‌عنوان درباره بین ازطریق انجام روش پژوهش مطالعه مقاله
نتایج مدل مدل‌ها تحلیل داده شواهد یکدیگر
""".split()) | set("""
في من على إلى عن مع هذا هذه ذلك التي الذي كان كانت يكون تكون دراسة بحث
منهج طرق نتائج نموذج نماذج تحليل بيانات
""".split()) | set("""
de la le les des du un une et en dans pour avec sur par est sont être
der die das und von zu mit für auf im am ein eine ist sind
el la los las de del y en para con por es son
""".split())


def normalize_concept(value: Any) -> str:
    """Unicode-aware key normalization; keeps scripts, removes punctuation/marks."""
    if value is None:
        return ""
    text = unicodedata.normalize("NFKC", str(value)).casefold()
    text = text.replace("ي", "ی").replace("ك", "ک").replace("ۀ", "ه")
    text = re.sub(r"[\u064b-\u065f\u0670\u200c\u200d\ufeff]", " ", text)
    text = re.sub(r"[\u2010-\u2015_]+", " ", text)
    chars: list[str] = []
    for char in text:
        category = unicodedata.category(char)
        if category[0] in {"L", "N"}:
            chars.append(char)
        elif char.isspace():
            chars.append(" ")
        else:
            chars.append(" ")
    return re.sub(r"\s+", " ", "".join(chars)).strip()


def _tokens(value: str) -> list[str]:
    # Unicode letters/digits; underscores/punctuation are boundaries.
    words = re.findall(r"[^\W_]+", normalize_concept(value), flags=re.UNICODE)
    return [
        w for w in words
        if len(w) >= 2 and w not in STOPWORDS and not w.isdigit()
    ]


def _split_values(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, (list, tuple, set)):
        raw = [str(x).strip() for x in value if x is not None and str(x).strip()]
    else:
        text = str(value).strip()
        if not text:
            return []
        raw = [x.strip() for x in re.split(r"[;\n|]+", text) if x.strip()]
    # Keep commas inside phrases. Strip wrapping punctuation only.
    out: list[str] = []
    seen: set[str] = set()
    for item in raw:
        cleaned = item.strip(" \t\r\n,;|")
        key = normalize_concept(cleaned)
        if key and key not in seen:
            seen.add(key)
            out.append(cleaned)
    return out


def _normalise_record(record: dict[str, Any], index: int) -> dict[str, Any]:
    rec = dict(record)
    rec_id = rec.get("id") or rec.get("canonical_id") or rec.get("work_id") or f"project-record-{index + 1}"
    keywords = []
    for field in ("keywords", "topics", "tags", "subjects", "primary_topic"):
        keywords.extend(_split_values(rec.get(field)))
    # Normalized import formats may use authors as either a scalar or a list.
    authors = rec.get("authors") or rec.get("author") or []
    if isinstance(authors, (list, tuple)):
        authors_text = "; ".join(str(x) for x in authors if x)
    else:
        authors_text = str(authors or "")
    year = rec.get("year", rec.get("publication_year"))
    try:
        year = int(year) if year not in (None, "") else None
    except (ValueError, TypeError):
        year = None
    if year is not None and not -5000 <= year <= 3000:
        year = None
    return {
        "id": str(rec_id),
        "title": str(rec.get("title") or rec.get("name") or "").strip(),
        "authors": authors_text,
        "year": year,
        "doi": str(rec.get("doi") or "").strip(),
        "url": str(rec.get("url") or rec.get("landing_page_url") or "").strip(),
        "abstract": str(rec.get("abstract") or rec.get("abstractText") or rec.get("summary") or "").strip(),
        "type": str(rec.get("type") or rec.get("document_type") or "").strip(),
        "keywords": keywords,
        "language": str(rec.get("language") or "").strip(),
        "source": str(rec.get("source") or rec.get("source_name") or "project-import").strip(),
    }


def _build_alias_lookup(alias_mapping: dict[str, list[str]] | None) -> tuple[dict[str, str], dict[str, str]]:
    mapping = dict(DEFAULT_ALIASES)
    if alias_mapping:
        for canonical, aliases in alias_mapping.items():
            mapping[str(canonical)] = list(aliases or [])
    lookup: dict[str, str] = {}
    labels: dict[str, str] = {}
    for canonical, aliases in mapping.items():
        canonical_key = normalize_concept(canonical)
        if not canonical_key:
            continue
        labels[canonical_key] = str(canonical)
        for alias in [canonical, *aliases]:
            key = normalize_concept(alias)
            if key:
                lookup[key] = canonical_key
    return lookup, labels


def _record_candidates(record: dict[str, Any], max_phrases: int = 32) -> tuple[dict[str, set[str]], dict[str, int]]:
    """Return phrase -> provenance classes; candidate extraction is non-ontological."""
    result: dict[str, set[str]] = defaultdict(set)
    explicit = record["keywords"]
    for value in explicit[:32]:
        key = normalize_concept(value)
        if key and key not in STOPWORDS and len(key) >= 2:
            result[key].add("source_keyword")

    counts: Counter[str] = Counter()
    candidate_keys: set[str] = set()
    for field, weight in (("title", 3), ("abstract", 1)):
        tokens = _tokens(record[field])
        # Only 2- and 3-token noun-like spans are emitted as candidates.
        for n in (2, 3):
            for start in range(0, max(0, len(tokens) - n + 1)):
                phrase_tokens = tokens[start:start + n]
                if not phrase_tokens or any(t in STOPWORDS for t in phrase_tokens):
                    continue
                phrase = " ".join(phrase_tokens)
                if len(phrase) < 5 or len(phrase) > 80:
                    continue
                if phrase not in result and phrase not in candidate_keys:
                    if len(candidate_keys) >= max_phrases:
                        continue
                    candidate_keys.add(phrase)
                counts[phrase] += weight
                result[phrase].add(f"{field}_candidate")
    return result, counts


def _load_snapshot(snapshot_path: str | Path | None) -> dict[str, Any] | None:
    """Load the generated graph snapshot, falling back to the public dashboard bundle.

    An explicit caller-supplied path is authoritative. The fallback is only used
    when no path was supplied, so a deliberately isolated project graph remains
    possible with snapshot_path set to a non-existent path.
    """
    if snapshot_path is not None:
        candidates = [Path(snapshot_path)]
    else:
        candidates = [
            DEFAULT_SNAPSHOT,
            ROOT / "web" / "data" / "gke-dashboard.json",
        ]
    for path in candidates:
        if not path.exists():
            continue
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if not isinstance(data, dict):
            continue
        # Full dashboard snapshots wrap the graph under "network".
        network = data.get("network")
        if isinstance(network, dict) and isinstance(network.get("nodes"), list):
            return network
        if isinstance(data.get("nodes"), list):
            return data
    return None


def build_project_graph(
    records: Iterable[dict[str, Any]],
    *,
    min_candidate_frequency: int = 2,
    max_nodes: int = 500,
    max_edges: int = 10000,
    alias_mapping: dict[str, list[str]] | None = None,
    snapshot_path: str | Path | None = None,
) -> dict[str, Any]:
    """Create a combined, provenance-preserving snapshot + project concept graph."""
    if not 1 <= min_candidate_frequency <= 10000:
        raise ValueError("min_candidate_frequency must be between 1 and 10000")
    if not 1 <= max_nodes <= 5000 or not 1 <= max_edges <= 100000:
        raise ValueError("max_nodes must be 1..5000 and max_edges 1..100000")

    normalized: list[dict[str, Any]] = []
    id_occurrences: Counter[str] = Counter()
    for i, record in enumerate(records):
        if not isinstance(record, dict) or not (record.get("title") or record.get("name")):
            continue
        rec = _normalise_record(record, i)
        source_id = rec["id"]
        id_occurrences[source_id] += 1
        rec["source_record_id"] = source_id
        if id_occurrences[source_id] > 1:
            rec["id"] = f"{source_id}#duplicate-{id_occurrences[source_id]}"
        normalized.append(rec)
    alias_lookup, canonical_labels = _build_alias_lookup(alias_mapping)
    per_record: list[dict[str, Any]] = []
    node_records: dict[str, set[str]] = defaultdict(set)
    node_provenance: dict[str, Counter[str]] = defaultdict(Counter)
    node_labels: dict[str, Counter[str]] = defaultdict(Counter)
    node_sources: dict[str, set[str]] = defaultdict(set)
    node_years: dict[str, list[int]] = defaultdict(list)
    node_titles: dict[str, list[dict[str, Any]]] = defaultdict(list)
    pair_records: dict[tuple[str, str], set[str]] = defaultdict(set)
    pair_provenance: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
    explicit_keys: set[str] = set()
    candidate_keys: set[str] = set()

    for rec in normalized:
        candidates, _ = _record_candidates(rec)
        chosen: dict[str, set[str]] = {}
        for raw_key, provenance in candidates.items():
            canonical_key = alias_lookup.get(raw_key, raw_key)
            # A source-provided alias is canonicalized only by the reviewed seed/map.
            if "source_keyword" in provenance:
                chosen.setdefault(canonical_key, set()).update(provenance)
            else:
                chosen.setdefault(canonical_key, set()).update(provenance)
        per_record.append({"record": rec, "concepts": chosen})

        for key, provenance in chosen.items():
            node_records[key].add(rec["id"])
            node_provenance[key].update(provenance)
            node_sources[key].add(rec["source"])
            if rec["year"] is not None:
                node_years[key].append(rec["year"])
            raw_display = canonical_labels.get(key, next((v for v in rec["keywords"] if alias_lookup.get(normalize_concept(v), normalize_concept(v)) == key), key))
            if raw_display:
                node_labels[key][raw_display] += 1
            if len(node_titles[key]) < 12:
                node_titles[key].append({"record_id": rec["id"], "source_record_id": rec["source_record_id"], "title": rec["title"], "year": rec["year"], "source": rec["source"]})
            if "source_keyword" in provenance:
                explicit_keys.add(key)
            if any(x.endswith("_candidate") for x in provenance):
                candidate_keys.add(key)

        keys = sorted(chosen)
        for i, left in enumerate(keys):
            for right in keys[i + 1:]:
                pair_records[(left, right)].add(rec["id"])
                pair_provenance[(left, right)].update(chosen[left] | chosen[right])

    # Count candidate frequency separately and only promote those that meet the
    # threshold. Explicit source keywords remain available even when rare.
    candidate_frequency = Counter()
    for item in per_record:
        rec_id = item["record"]["id"]
        for key, provenance in item["concepts"].items():
            if any(x.endswith("_candidate") for x in provenance):
                candidate_frequency[key] += 1

    eligible = set(explicit_keys) | {
        key for key in candidate_keys
        if candidate_frequency[key] >= min_candidate_frequency
    }
    ranked_keys = sorted(
        eligible,
        key=lambda key: (
            -len(node_records[key]),
            -node_provenance[key]["source_keyword"],
            key,
        ),
    )[:max_nodes]
    selected = set(ranked_keys)

    # If a key only occurred as a candidate below threshold, or falls outside the
    # node cap, remove it from the exported network. Candidate counts remain in the
    # summary so truncation is visible rather than silently interpreted as absence.
    filtered_per_record: list[dict[str, Any]] = []
    filtered_pairs: dict[tuple[str, str], set[str]] = defaultdict(set)
    filtered_pair_provenance: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
    for item in per_record:
        kept = {k: p for k, p in item["concepts"].items() if k in selected}
        keys = sorted(kept)
        filtered_per_record.append({"record": item["record"], "concepts": kept})
        for i, left in enumerate(keys):
            for right in keys[i + 1:]:
                filtered_pairs[(left, right)].add(item["record"]["id"])
                filtered_pair_provenance[(left, right)].update(kept[left] | kept[right])

    snapshot = _load_snapshot(snapshot_path)
    snapshot_by_key: dict[str, dict[str, Any]] = {}
    if snapshot:
        for node in snapshot["nodes"]:
            label = str(node.get("label") or node.get("concept_key") or "")
            key = normalize_concept(label)
            if key and key not in snapshot_by_key:
                snapshot_by_key[key] = node

    nodes: list[dict[str, Any]] = []
    id_by_key: dict[str, str] = {}
    for key in ranked_keys:
        global_node = snapshot_by_key.get(key)
        node_id = str(global_node.get("id")) if global_node and global_node.get("id") else "p_" + hashlib.sha1(key.encode("utf-8")).hexdigest()[:12]
        id_by_key[key] = node_id
        projects = len(node_records[key])
        labels = node_labels[key]
        label = canonical_labels.get(key) or (labels.most_common(1)[0][0] if labels else key)
        years = node_years[key]
        nodes.append({
            "id": node_id,
            "label": label,
            "concept_key": key,
            "scope": "project_and_snapshot" if global_node else "project_only",
            "project_document_frequency": projects,
            "project_source_count": len(node_sources[key]),
            "source_keyword_document_frequency": sum(
                1 for item in filtered_per_record
                if key in item["concepts"] and "source_keyword" in item["concepts"][key]
            ),
            "candidate_document_frequency": candidate_frequency[key],
            "evidence_class": (
                "source_provided_keyword" if key in explicit_keys else "text_derived_candidate"
            ),
            "global_snapshot_node_id": global_node.get("id") if global_node else None,
            "global_document_frequency": global_node.get("document_frequency") if global_node else None,
            "global_source_coverage_count": global_node.get("source_coverage_count") if global_node else None,
            "publication_year_min": min(years) if years else None,
            "publication_year_max": max(years) if years else None,
            "source_names": sorted(node_sources[key]),
            "supporting_record_ids": sorted(node_records[key]),
            "sample_records": node_titles[key],
        })

    edges: list[dict[str, Any]] = []
    for (left, right), ids in filtered_pairs.items():
        if left not in selected or right not in selected:
            continue
        left_count = len(node_records[left])
        right_count = len(node_records[right])
        both = len(ids)
        denominator = left_count + right_count - both
        edges.append({
            "id": "pe_" + hashlib.sha1((left + "\0" + right).encode("utf-8")).hexdigest()[:12],
            "source": id_by_key[left],
            "target": id_by_key[right],
            "relation": "document_level_cooccurrence",
            "evidence_class": "project_record_metadata_or_text_candidate",
            "project_document_frequency": both,
            "project_jaccard": round(both / denominator, 6) if denominator else 0.0,
            "supporting_record_ids": sorted(ids),
            "provenance_classes": sorted(pair_provenance[(left, right)]),
            "claim_boundary": "Co-occurrence only; no causal, evidential, or historical-influence claim is made.",
        })
    edges.sort(key=lambda edge: (-edge["project_document_frequency"], -edge["project_jaccard"], edge["id"]))
    edges = edges[:max_edges]

    global_edges_added = 0
    if snapshot:
        by_id = {node["id"] for node in nodes}
        matched_ids = {node["global_snapshot_node_id"] for node in nodes if node.get("global_snapshot_node_id")}
        for base_edge in snapshot.get("edges", []):
            if base_edge.get("source") in matched_ids and base_edge.get("target") in matched_ids:
                source = str(base_edge["source"])
                target = str(base_edge["target"])
                if source in by_id and target in by_id:
                    edges.append({
                        "id": "ge_" + str(base_edge.get("id", "")),
                        "source": source,
                        "target": target,
                        "relation": "snapshot_document_level_cooccurrence",
                        "evidence_class": "bundled_corpus_snapshot",
                        "project_document_frequency": 0,
                        "global_document_frequency": base_edge.get("document_frequency"),
                        "global_jaccard": base_edge.get("normalized_jaccard"),
                        "supporting_record_ids": [],
                        "provenance_classes": ["bundled_global_snapshot"],
                        "claim_boundary": "Independent bundled snapshot relation; not recalculated from project records.",
                    })
                    global_edges_added += 1

    project_edge_count = sum(1 for edge in edges if edge["relation"] == "document_level_cooccurrence")
    global_edge_count = global_edges_added
    sources = Counter(rec["source"] for rec in normalized)
    years = Counter(str(rec["year"]) for rec in normalized if rec["year"] is not None)
    summary = {
        "project_records": len(normalized),
        "records_with_source_keywords": sum(1 for item in filtered_per_record if any("source_keyword" in p for p in item["concepts"].values())),
        "project_concepts": len(nodes),
        "project_edges": project_edge_count,
        "matched_global_snapshot_concepts": sum(1 for node in nodes if node.get("global_snapshot_node_id")),
        "global_snapshot_edges_included": global_edge_count,
        "sources": dict(sources),
        "publication_years": dict(sorted(years.items())),
        "omitted_candidates_below_threshold": sum(1 for key in candidate_keys if candidate_frequency[key] < min_candidate_frequency),
        "min_candidate_frequency": min_candidate_frequency,
        "max_nodes": max_nodes,
        "max_edges": max_edges,
        "max_source_keywords_per_record": 32,
        "max_text_candidate_phrases_per_record": 32,
        "nodes_truncated_by_cap": max(0, len(eligible) - len(ranked_keys)),
    }
    return {
        "schema_version": "1.0",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "project_graph_version": "1.0",
        "nodes": nodes,
        "edges": edges,
        "summary": summary,
        "method": {
            "source_keywords": "Explicit source-provided topics/keywords are treated as source metadata, not independently verified concepts.",
            "text_candidates": "Two- and three-token phrases from title/abstract are candidates; they remain labeled as candidates and are thresholded by record frequency.",
            "alias_policy": "Only reviewed alias mappings are canonicalized. Unmapped synonyms remain separate.",
            "snapshot_merge": "An exact normalized-label match overlays project counts on an existing bundled snapshot node; snapshot edges are separately typed and their counts are not pooled with project counts.",
            "edge_semantics": "Document-level co-occurrence only. No causality, proof, entailment, acceptance, refutation, or historical influence is inferred.",
            "provenance": "Every project edge lists the record IDs that support that co-occurrence; every node lists record IDs and example record metadata.",
        },
        "limitations": [
            "Quality is bounded by source metadata and imported text quality.",
            "Text-derived phrases are discovery candidates, not an ontology.",
            "Exact-label snapshot matching does not resolve broader semantic equivalence.",
            "The bundled snapshot and project corpus are separate populations and their frequencies must not be summed.",
            "Publication-year timelines are omitted for records without a valid explicit year.",
        ],
    }


def build_project_timeline(graph: dict[str, Any], records: Iterable[dict[str, Any]]) -> dict[str, Any]:
    """Create a publication-year series using explicit years only."""
    year_sources: dict[int, Counter[str]] = defaultdict(Counter)
    year_types: dict[int, Counter[str]] = defaultdict(Counter)
    year_records: dict[int, list[str]] = defaultdict(list)
    for i, raw in enumerate(records):
        if not isinstance(raw, dict):
            continue
        rec = _normalise_record(raw, i)
        year = rec["year"]
        if year is None:
            continue
        year_sources[year][rec["source"]] += 1
        year_types[year][rec["type"] or "unspecified"] += 1
        year_records[year].append(rec["id"])
    return {
        "schema_version": "1.0",
        "date_basis": "explicit publication_year/year field only; no inferred historical dates",
        "years": [
            {
                "year": year,
                "record_count": len(year_records[year]),
                "source_counts": dict(year_sources[year]),
                "document_type_counts": dict(year_types[year]),
                "record_ids": sorted(year_records[year]),
            }
            for year in sorted(year_records)
        ],
        "warning": "Publication year is not automatically an origin date, date of influence, or date of historical presence.",
    }


def _unescape_project_field(text: str) -> str:
    result: list[str] = []
    escape = False
    for char in text:
        if escape:
            result.append({"t": "\t", "n": "\n", "r": "\r", "\\": "\\"}.get(char, char))
            escape = False
        elif char == "\\":
            escape = True
        else:
            result.append(char)
    if escape:
        result.append("\\")
    return "".join(result)


def load_project_records(path: str | Path) -> list[dict[str, Any]]:
    """Load the native .gkeproj format and common exported JSON/CSV/TSV formats."""
    path = Path(path)
    suffix = path.suffix.casefold()
    if suffix == ".gkeproj":
        lines = path.read_text(encoding="utf-8-sig").splitlines()
        if not lines or lines[0] != "GKE_PROJECT\t1":
            raise ValueError("Not a supported GKE project file (expected GKE_PROJECT v1).")
        records: list[dict[str, Any]] = []
        for line in lines[1:]:
            fields = [_unescape_project_field(x) for x in line.split("\t")]
            if fields and fields[0] == "RECORD":
                if len(fields) < 12:
                    continue
                records.append({
                    "id": fields[1], "title": fields[2], "authors": fields[3],
                    "year": fields[4], "doi": fields[5], "url": fields[6],
                    "abstract": fields[7], "type": fields[8],
                    "keywords": fields[9], "language": fields[10], "source": fields[11],
                })
        return records
    if suffix in {".json", ".jsonl", ".ndjson"}:
        raw = path.read_text(encoding="utf-8-sig")
        if suffix == ".json":
            payload = json.loads(raw)
            if isinstance(payload, list):
                return payload
            if isinstance(payload, dict):
                for field in ("records", "items", "data"):
                    if isinstance(payload.get(field), list):
                        return payload[field]
                if payload.get("title") or payload.get("name"):
                    return [payload]
            raise ValueError("JSON must contain one record, an array, or a records/items/data array.")
        rows = []
        for line_no, line in enumerate(raw.splitlines(), 1):
            if line.strip():
                try:
                    rows.append(json.loads(line))
                except json.JSONDecodeError as exc:
                    raise ValueError(f"Invalid JSONL on line {line_no}: {exc}") from exc
        return rows
    if suffix in {".csv", ".tsv"}:
        delimiter = "\t" if suffix == ".tsv" else ","
        with path.open(encoding="utf-8-sig", newline="") as stream:
            sample = stream.read(4096)
            stream.seek(0)
            if suffix == ".csv" and sample.count(";") > sample.count(","):
                delimiter = ";"
            return list(csv.DictReader(stream, delimiter=delimiter))
    raise ValueError("Input format must be .gkeproj, .json, .jsonl, .ndjson, .csv, or .tsv.")


def write_project_graph(
    graph: dict[str, Any],
    output_dir: str | Path,
    timeline: dict[str, Any] | None = None,
) -> dict[str, str]:
    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=True)
    files = {
        "graph_json": output / "project_knowledge_graph.json",
        "nodes_csv": output / "project_graph_nodes.csv",
        "edges_csv": output / "project_graph_edges.csv",
        "timeline_json": output / "project_publication_timeline.json",
        "summary_json": output / "project_graph_summary.json",
        "graphml": output / "project_knowledge_graph.graphml",
    }
    files["graph_json"].write_text(json.dumps(graph, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    nodes = graph["nodes"]
    with files["nodes_csv"].open("w", encoding="utf-8-sig", newline="") as stream:
        fields = ["id", "label", "concept_key", "scope", "project_document_frequency",
                  "source_keyword_document_frequency", "candidate_document_frequency",
                  "global_document_frequency", "evidence_class", "publication_year_min",
                  "publication_year_max", "source_names", "supporting_record_ids"]
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        for node in nodes:
            row = {key: node.get(key) for key in fields}
            row["source_names"] = "; ".join(node.get("source_names", []))
            row["supporting_record_ids"] = "; ".join(node.get("supporting_record_ids", []))
            writer.writerow(row)
    with files["edges_csv"].open("w", encoding="utf-8-sig", newline="") as stream:
        fields = ["id", "source", "target", "relation", "evidence_class",
                  "project_document_frequency", "global_document_frequency",
                  "project_jaccard", "global_jaccard", "provenance_classes",
                  "supporting_record_ids", "claim_boundary"]
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        for edge in graph["edges"]:
            row = {key: edge.get(key) for key in fields}
            row["provenance_classes"] = "; ".join(edge.get("provenance_classes", []))
            row["supporting_record_ids"] = "; ".join(edge.get("supporting_record_ids", []))
            writer.writerow(row)
    timeline = timeline or {"years": [], "warning": "No timeline supplied."}
    files["timeline_json"].write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    files["summary_json"].write_text(json.dumps({"summary": graph["summary"], "method": graph["method"],
                                                "limitations": graph["limitations"]}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # GraphML stores both project and snapshot edge counts as separate attributes.
    import xml.etree.ElementTree as ET
    ns = "http://graphml.graphdrawing.org/xmlns"
    ET.register_namespace("", ns)
    root = ET.Element(f"{{{ns}}}graphml")
    key_defs = [
        ("label", "node", "label", "string"),
        ("scope", "node", "scope", "string"),
        ("project_frequency", "node", "project_document_frequency", "int"),
        ("evidence_class", "node", "evidence_class", "string"),
        ("relation", "edge", "relation", "string"),
        ("project_frequency_edge", "edge", "project_document_frequency", "int"),
        ("global_frequency_edge", "edge", "global_document_frequency", "int"),
    ]
    for key_id, target, name, kind in key_defs:
        ET.SubElement(root, f"{{{ns}}}key", {"id": key_id, "for": target, "attr.name": name, "attr.type": kind})
    g = ET.SubElement(root, f"{{{ns}}}graph", {"id": "GKE_PROJECT", "edgedefault": "undirected"})
    for node in nodes:
        element = ET.SubElement(g, f"{{{ns}}}node", {"id": node["id"]})
        for key_id, value in (
            ("label", node["label"]), ("scope", node["scope"]),
            ("project_frequency", str(node["project_document_frequency"])),
            ("evidence_class", node["evidence_class"]),
        ):
            ET.SubElement(element, f"{{{ns}}}data", {"key": key_id}).text = value
    for edge in graph["edges"]:
        element = ET.SubElement(g, f"{{{ns}}}edge", {"id": edge["id"], "source": edge["source"], "target": edge["target"]})
        ET.SubElement(element, f"{{{ns}}}data", {"key": "relation"}).text = edge["relation"]
        ET.SubElement(element, f"{{{ns}}}data", {"key": "project_frequency_edge"}).text = str(edge.get("project_document_frequency", 0))
        ET.SubElement(element, f"{{{ns}}}data", {"key": "global_frequency_edge"}).text = str(edge.get("global_document_frequency", 0))
    ET.ElementTree(root).write(files["graphml"], encoding="utf-8", xml_declaration=True)
    return {key: str(path) for key, path in files.items()}
