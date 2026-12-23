"""Discipline keyword discovery and evidence-based acceptance/use indicators.

Popularity and uptake are measured descriptively; they are never treated as truth.
"""
import csv, json, re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
PROCESSED=ROOT/'data/processed'; REFERENCE=ROOT/'data/reference'; REPORTS=ROOT/'reports'
TAXONOMY=REFERENCE/'discipline_keyword_taxonomy.json'


def norm(s):
    s=(s or '').casefold().replace('ي','ی').replace('ك','ک')
    s=re.sub(r'[\u064b-\u065f\u0670]', '', s)
    s=re.sub(r'[^\w\s-]',' ',s,flags=re.UNICODE)
    return re.sub(r'\s+',' ',s).strip()


def analyze_discipline_keywords():
    corpus=PROCESSED/'unified_corpus.jsonl'
    if not corpus.exists(): raise SystemExit('Build corpus first: PYTHONPATH=src python3 -m gke.cli build-corpus')
    taxonomy=json.loads(TAXONOMY.read_text(encoding='utf-8'))
    entries=[]
    for discipline,meta in taxonomy['disciplines'].items():
        phrases=sorted({norm(x) for x in meta['keywords'] if norm(x)},key=len,reverse=True)
        entries.append((discipline,meta,phrases))
    counts=Counter(); citations=Counter(); matched_docs=defaultdict(list); unmatched=0; total=0
    for line in corpus.open(encoding='utf-8'):
        if not line.strip(): continue
        d=json.loads(line); total+=1
        source_terms=d.get('topics') or []; source_terms+=d.get('keywords') or []
        text=' '.join(str(x) for x in source_terms if x)+' '+str(d.get('title') or '')+' '+str(d.get('abstract') or '')
        text_norm=' '+norm(text)+' '
        hits=[]
        for key,meta,phrases in entries:
            found=[p for p in phrases if ' '+p+' ' in text_norm]
            if found:
                counts[key]+=1; citations[key]+=int(d.get('cited_by_count') or 0)
                if len(matched_docs[key])<10: matched_docs[key].append({"canonical_id":d.get('canonical_id'),"title":d.get('title'),"matched_terms":found[:12],"publication_year":d.get('publication_year')})
                hits.append(key)
        if not hits: unmatched+=1
    rows=[]
    for key,meta,_ in entries:
        rows.append({"discipline_id":key,"discipline_fa":meta['fa'],"matched_distinct_works":counts[key],"corpus_prevalence_pct":round(100*counts[key]/max(total,1),4),"sum_source_citation_counts":citations[key],"sample_matches":matched_docs[key],"acceptance_use_status":"not_assessed_from_metadata_alone"})
    PROCESSED.mkdir(exist_ok=True); REPORTS.mkdir(exist_ok=True)
    with (PROCESSED/'discipline_keyword_coverage.csv').open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=['discipline_id','discipline_fa','matched_distinct_works','corpus_prevalence_pct','sum_source_citation_counts','acceptance_use_status']); w.writeheader(); w.writerows([{k:v for k,v in x.items() if k!='sample_matches'} for x in rows])
    report={"created_at_utc":datetime.now(timezone.utc).isoformat(),"taxonomy_version":taxonomy['version'],"documents_scanned":total,"documents_without_keyword_match":unmatched,"disciplines":rows,"interpretation":"Keyword matches are discovery classifications only. Citation totals are raw source metadata and are age-, field-, language- and database-biased. Neither keyword frequency nor citations establish scientific validity, social acceptance, or practical use.","acceptance_use_indicators":taxonomy['acceptance_and_use_indicators'],"required_evidence":"For each indicator, record a dated, attributable source (curriculum, guideline, standard, policy, implementation, replication, documented practice, etc.), adopting community/institution, geography, scope, and counterevidence. Missing evidence is unknown, not non-acceptance."}
    (REPORTS/'discipline_keyword_coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return report


IMPACT_DIRECTIONS={"acceptance","rejection","contestation","suppression","reinterpretation","mixed"}
IMPACT_SCALE={"min":0,"max":5,"meaning":"0=no documented impact; 1=limited; 2=local/niche; 3=regional or substantial disciplinary; 4=wide institutional/public reach; 5=transformative or enduring cross-regional reach. A score requires cited evidence."}


def validate_impact_record(record):
    """Validate a sourced impact observation; never infer impact from popularity metadata."""
    required=("subject_id","impact_direction","community_or_institution","region","period","indicator_type","evidence_url","evidence_summary")
    missing=[k for k in required if not record.get(k)]
    if missing: raise ValueError("Missing required fields: "+", ".join(missing))
    if record["impact_direction"] not in IMPACT_DIRECTIONS:
        raise ValueError("impact_direction must be one of: "+", ".join(sorted(IMPACT_DIRECTIONS)))
    for field in ("disciplinary_impact", "popular_culture_impact", "reach", "intensity", "duration"):
        value=record.get(field)
        if not isinstance(value,int) or isinstance(value,bool) or not 0<=value<=5:
            raise ValueError(f"{field} must be an integer from 0 to 5")
    if record["disciplinary_impact"]==0 and record["popular_culture_impact"]==0:
        raise ValueError("At least one impact dimension must be above zero")
    return True


def score_impact_record(record):
    """Return separate impact magnitudes; polarity is retained, not treated as a penalty."""
    validate_impact_record(record)
    return {
        "disciplinary_impact_score": round(20*record["disciplinary_impact"],1),
        "popular_culture_impact_score": round(20*record["popular_culture_impact"],1),
        "impact_direction":record["impact_direction"],
        "interpretation":"Magnitude is separate from direction. Acceptance and rejection can both be highly influential; scores require documentary evidence and are not truth or quality scores."
    }


def initialize_adoption_register():
    path=PROCESSED/'acceptance_use_evidence.jsonl'
    if not path.exists(): path.write_text('',encoding='utf-8')
    return {"path":"data/processed/acceptance_use_evidence.jsonl","records":sum(1 for x in path.open(encoding='utf-8') if x.strip()),"note":"Empty register means no adoption evidence has yet been entered; it does not mean no use occurred."}
