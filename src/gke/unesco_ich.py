"""Import UNESCO intangible-heritage metadata as modern inscription events.

The inscription year is a safeguarding/listing event, NOT a tradition's origin,
first attestation, or historical start date. Metadata only; no media/text bodies.
"""
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
import json
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'data' / 'raw' / 'unesco_ich_records.jsonl'
OUT = ROOT / 'data' / 'processed' / 'cultural_heritage_records.jsonl'
REPORTS = ROOT / 'reports'
API = 'https://data.unesco.org/api/explore/v2.1/catalog/datasets/ich001/records/'
SOURCE_ID = 'src_unesco_ich001_cc_by_sa_4_0'


def _json_field(value):
    if isinstance(value, list):
        return value
    if not value:
        return []
    try:
        result = json.loads(value)
        return result if isinstance(result, list) else []
    except (TypeError, ValueError):
        return []


def normalize_record(item):
    year = None
    try:
        year = int(str(item.get('inscription_year', '')).strip())
    except (TypeError, ValueError):
        pass
    return {
        'entity_id': 'unesco_ich_' + str(item.get('uuid') or item.get('ich_public_ref')),
        'source_id': SOURCE_ID,
        'source_dataset': 'UNESCO Intangible Cultural Heritage List (ich001)',
        'source_native_id': item.get('ich_public_ref'),
        'uuid': item.get('uuid'),
        'name': item.get('title_en') or item.get('title_fr') or 'Untitled UNESCO element',
        'name_fr': item.get('title_fr'),
        'category': 'culture',
        'record_level': 'intangible_heritage_element',
        'event_type': 'unesco_inscription_or_safeguarding_listing',
        'event_year': year,
        'date_expression': str(item.get('inscription_year') or ''),
        'date_basis': 'UNESCO inscription/listing year only; not historical origin or first attestation',
        'description_en': item.get('description_en'),
        'countries': [str(x).strip('"') for x in (item.get('countries') or [])],
        'type_of_element': item.get('type_of_element_en'),
        'type_acronym': item.get('type_acronym'),
        'concepts_primary': _json_field(item.get('concepts_primary')),
        'concepts_secondary': _json_field(item.get('concepts_secondary')),
        'source_url': item.get('http_url_en'),
        'rights': 'CC BY-SA 4.0 (dataset metadata as declared by UNESCO DataHub; verify item/media-specific rights separately)',
        'retrieved_at_utc': datetime.now(timezone.utc).isoformat(),
        'interpretation': 'مدخل فرهنگی ثبت‌شده در فهرست یونسکو؛ سال فقط زمان ثبت/درج در فهرست است و قدمت تاریخی سنت را نشان نمی‌دهد.'
    }


def ingest_unesco_ich(max_records=None, page_size=100, pause_s=0.08):
    RAW.parent.mkdir(parents=True, exist_ok=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    rows, offset, total = [], 0, None
    seen = set()
    while total is None or offset < total:
        limit = min(page_size, 100, (max_records - len(rows)) if max_records is not None else 100)
        if limit <= 0:
            break
        url = API + '?' + urlencode({'lang': 'en', 'limit': limit, 'offset': offset})
        req = urllib.request.Request(url, headers={'User-Agent': 'GlobalKnowledgeEngine/0.2 (metadata research; contact: project)'} )
        with urllib.request.urlopen(req, timeout=45) as response:
            payload = json.loads(response.read().decode('utf-8'))
        total = int(payload.get('total_count') or 0)
        batch = payload.get('results') or []
        if not batch:
            break
        for item in batch:
            key = item.get('uuid') or item.get('ich_public_ref')
            if not key or key in seen:
                continue
            seen.add(key)
            rows.append((item, normalize_record(item)))
        offset += len(batch)
        if max_records is not None and len(rows) >= max_records:
            break
        if offset < total:
            time.sleep(pause_s)
    with RAW.open('w', encoding='utf-8') as fraw, OUT.open('w', encoding='utf-8') as fout:
        for raw, normalized in rows:
            fraw.write(json.dumps(raw, ensure_ascii=False) + '\n')
            fout.write(json.dumps(normalized, ensure_ascii=False) + '\n')
    REPORTS.mkdir(parents=True, exist_ok=True)
    summary = {
        'source': 'UNESCO Intangible Cultural Heritage List / DataHub dataset ich001',
        'source_id': SOURCE_ID,
        'source_url': 'https://data.unesco.org/explore/dataset/ich001/',
        'api_url': API,
        'license': 'CC BY-SA 4.0 (dataset-level declaration; individual media rights require review)',
        'records_retrieved': len(rows), 'source_total_count': total,
        'event_date_semantics': 'inscription/listing year, never interpreted as origin or first attestation',
        'raw_file': str(RAW.relative_to(ROOT)), 'processed_file': str(OUT.relative_to(ROOT)),
        'retrieved_at_utc': datetime.now(timezone.utc).isoformat()
    }
    (REPORTS / 'unesco_ich_ingest.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return summary
