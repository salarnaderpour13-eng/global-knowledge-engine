"""Transparent corpus-level concept and unvalidated claim-candidate analysis."""
import csv
import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CORPUS = ROOT / "data" / "processed" / "unified_corpus.jsonl"
PROCESSED = ROOT / "data" / "processed"
REPORTS = ROOT / "reports"

CLAIM_CUES = re.compile(r"\b(we found|results? (show|suggest|indicat)|was associated with|were associated with|increased|decreased|predicts?|causes?|caused|leads? to|is consistent with|demonstrat(?:e|es|ed))\b", re.I)


def sentences(text):
    return [x.strip() for x in re.split(r"(?<=[.!?])\s+", text or "") if len(x.strip()) >= 45]


def analyze_corpus():
    if not CORPUS.exists(): raise SystemExit("Build the unified corpus first: python -m gke.cli build-corpus")
    with CORPUS.open(encoding="utf-8") as source:
        docs = [json.loads(line) for line in source if line.strip()]
    freq, yearly, co = Counter(), Counter(), Counter()
    claim_rows = []
    for d in docs:
        concepts = set(x.strip() for x in (d.get("topics", []) + d.get("keywords", [])) if x and x.strip())
        for c in concepts:
            freq[c] += 1
            if d.get("publication_year"): yearly[(c, d["publication_year"])] += 1
        ordered = sorted(concepts)
        for i, a in enumerate(ordered):
            for b in ordered[i+1:]: co[(a,b)] += 1
        for sent in sentences(d.get("abstract", "")):
            if CLAIM_CUES.search(sent):
                claim_rows.append({"canonical_id": d["canonical_id"], "doi": d.get("doi", ""),
                    "publication_year": d.get("publication_year"), "sentence": sent,
                    "candidate_rule": "claim_cue_lexicon_v1", "review_status": "unreviewed_candidate"})
    PROCESSED.mkdir(parents=True, exist_ok=True); REPORTS.mkdir(parents=True, exist_ok=True)
    def write(name, headers, rows):
        with (PROCESSED / name).open("w", newline="", encoding="utf-8") as f:
            w=csv.DictWriter(f, fieldnames=headers); w.writeheader(); w.writerows(rows)
    write("unified_concept_frequency.csv", ["concept","document_frequency","corpus_prevalence_pct"],
          [{"concept":c,"document_frequency":n,"corpus_prevalence_pct":round(100*n/max(len(docs),1),4)} for c,n in freq.most_common()])
    write("unified_concept_yearly.csv", ["concept","year","document_frequency"],
          [{"concept":c,"year":y,"document_frequency":n} for (c,y),n in sorted(yearly.items())])
    write("unified_concept_cooccurrence.csv", ["concept_a","concept_b","cooccurring_documents"],
          [{"concept_a":a,"concept_b":b,"cooccurring_documents":n} for (a,b),n in co.most_common()])
    write("claim_candidates.csv", ["canonical_id","doi","publication_year","sentence","candidate_rule","review_status"], claim_rows)
    summary = {"documents":len(docs),"unique_concepts":len(freq),"cooccurrence_edges":len(co),"unreviewed_claim_candidates":len(claim_rows),
        "analysis_at_utc":datetime.now(timezone.utc).isoformat(),
        "interpretation":"Concept counts are corpus prevalence, not truth. Claim candidates are heuristic sentence extractions and require human validation; they are not evidence assessments."}
    (REPORTS / "knowledge_analysis_summary.json").write_text(json.dumps(summary,indent=2),encoding="utf-8")
    print(json.dumps(summary,indent=2)); return summary
