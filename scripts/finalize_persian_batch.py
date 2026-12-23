#!/usr/bin/env python3
"""Validate and freeze the current Persian metadata-translation batch."""
import collections, hashlib, json
from datetime import datetime, timezone
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'data/processed/persian_translation_queue.jsonl'
OUTPUT=ROOT/'data/processed/persian_translation_batch_001.jsonl'
REPORT=ROOT/'reports/persian_translation_batch_001.json'

def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''): h.update(chunk)
    return h.hexdigest()

def main():
    rows=[json.loads(line) for line in SOURCE.read_text(encoding='utf-8').splitlines() if line.strip()]
    ids=[r.get('translation_id') for r in rows]
    if len(ids)!=len(set(ids)): raise SystemExit('Duplicate translation_id detected')
    allowed={'translated_metadata','partially_translated_metadata','blocked_source_text_insufficient'}
    for r in rows:
        if r.get('translation_status') not in allowed: raise SystemExit('Unfinalized status: '+str(r.get('translation_id')))
        if not r.get('translated_text','').strip(): raise SystemExit('Missing translated_text: '+str(r.get('translation_id')))
        if not r.get('source_provenance'): raise SystemExit('Missing provenance: '+str(r.get('translation_id')))
    OUTPUT.write_text(''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in rows),encoding='utf-8')
    counts=collections.Counter(r['translation_status'] for r in rows)
    report={'batch_id':'persian_translation_batch_001','created_at_utc':datetime.now(timezone.utc).isoformat(),'target_language':'fa','record_count':len(rows),'status_counts':dict(counts),'unique_translation_ids':len(set(ids)),'source_file':str(SOURCE.relative_to(ROOT)),'source_sha256':digest(SOURCE),'deliverable_file':str(OUTPUT.relative_to(ROOT)),'deliverable_sha256':digest(OUTPUT),'quality_gates':{'unique_ids':True,'translated_text_present':True,'provenance_present':True,'status_classified':True},'limitations':['This batch translates catalogue descriptions/metadata only, not the underlying books or manuscripts.','Three records are partial translations of multilingual catalogue metadata.','One source record contains only the ambiguous text “hm”; no substantive translation was inferred.','All machine-assisted translations remain unreviewed by a qualified human specialist.','This batch is a pilot and does not establish complete multilingual or historical coverage.']}
    REPORT.parent.mkdir(parents=True,exist_ok=True)
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=='__main__': main()
