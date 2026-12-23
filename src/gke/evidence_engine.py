"""Conservative claim/evidence review queues. No automated truth or quality ratings."""
import csv, hashlib, json, re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CORPUS = ROOT / 'data/processed/unified_corpus.jsonl'
PROCESSED = ROOT / 'data/processed'
REPORTS = ROOT / 'reports'
RULE_VERSION = 'claim_sentence_candidates_v2'
CUES = re.compile(r'\b(?:we (?:found|observed|show)|results? (?:show|suggest|indicat)|was associated with|were associated with|is associated with|increased|decreased|predicts?|causes?|caused|leads? to|is consistent with|demonstrat(?:e|es|ed)|correlat(?:es|ed) with)\b', re.I)


def split_sentences(value):
    # Keep offsets so every candidate can be traced to its exact abstract span.
    for m in re.finditer(r'[^.!?\n]+(?:[.!?]+|$)', value or ''):
        s = m.group(0).strip()
        if len(s) >= 45:
            start = m.start() + len(m.group(0)) - len(m.group(0).lstrip())
            yield s, start, start + len(s)


def classify_type(text):
    t = text.lower()
    if re.search(r'\b(causes?|caused|leads? to|effect of|impact of)\b', t): return 'causal_candidate'
    if re.search(r'\b(associated|correlat|relationship|linked to)\b', t): return 'association_candidate'
    if re.search(r'\b(predicts?|prediction|forecast)\b', t): return 'predictive_candidate'
    if re.search(r'\b(theory|theoretical|framework|model)\b', t): return 'theoretical_candidate'
    if re.search(r'\b(should|ought|must|recommend)\b', t): return 'normative_candidate'
    return 'descriptive_or_unknown'


def write_csv(path, fields, rows):
    with path.open('w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=fields); w.writeheader(); w.writerows(rows)


def build_review_queues():
    if not CORPUS.exists(): raise SystemExit('Build corpus first: python -m gke.cli build-corpus')
    with CORPUS.open(encoding='utf-8') as source:
        docs = [json.loads(x) for x in source if x.strip()]
    claims, evidence = [], []
    for d in docs:
        abstract = d.get('abstract') or ''
        for sentence, start, end in split_sentences(abstract):
            if not CUES.search(sentence): continue
            cid = 'clm_' + hashlib.sha256((d['canonical_id']+'|'+str(start)+'|'+sentence).encode()).hexdigest()[:16]
            ctype = classify_type(sentence)
            claims.append({'claim_id':cid,'canonical_id':d['canonical_id'],'doi':d.get('doi',''),'title':d.get('title',''),
                'publication_year':d.get('publication_year'),'document_type':d.get('type',''),'exact_text':sentence,
                'abstract_char_start':start,'abstract_char_end':end,'language':'unknown_not_inferred','claim_type_candidate':ctype,
                'polarity':'unknown','population':'','setting':'','variables':'','extraction_method':RULE_VERSION,
                'review_status':'unreviewed_candidate','validated_claim':False})
            evidence.append({'evidence_id':'ev_'+cid[4:],'claim_id':cid,'canonical_id':d['canonical_id'],'doi':d.get('doi',''),
                'publication_year':d.get('publication_year'),'document_type':d.get('type',''),'source_locations_json':json.dumps(d.get('source_locations',[]),ensure_ascii=False),
                'study_design':'not_assessed','sample_size':'','population':'','result_relation':'unassessed','quality_or_risk_of_bias':'not_assessed',
                'review_status':'awaiting_human_review','assessment_method':'none'})
    PROCESSED.mkdir(parents=True,exist_ok=True); REPORTS.mkdir(parents=True,exist_ok=True)
    write_csv(PROCESSED/'claim_review_queue.csv',list(claims[0]) if claims else ['claim_id','canonical_id','doi','title','publication_year','document_type','exact_text','abstract_char_start','abstract_char_end','language','claim_type_candidate','polarity','population','setting','variables','extraction_method','review_status','validated_claim'],claims)
    write_csv(PROCESSED/'evidence_assessment_queue.csv',list(evidence[0]) if evidence else ['evidence_id','claim_id','canonical_id','doi','publication_year','document_type','source_locations_json','study_design','sample_size','population','result_relation','quality_or_risk_of_bias','review_status','assessment_method'],evidence)
    type_counts=Counter((d.get('type') or 'unknown') for d in docs)
    summary={'documents':len(docs),'claim_candidates':len(claims),'evidence_review_rows':len(evidence),'document_type_counts':dict(type_counts),
      'claim_rule_version':RULE_VERSION,'automated_claim_linking':False,'automated_evidence_polarity':False,'quality_assessment':'not performed',
      'important_limit':'Each row is a sentence candidate from an abstract, not a validated proposition or independent evidence unit. No support/contradiction, study quality, or risk-of-bias rating is inferred.',
      'generated_at_utc':datetime.now(timezone.utc).isoformat()}
    (REPORTS/'evidence_review_queue_summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    print(json.dumps(summary,indent=2)); return summary
