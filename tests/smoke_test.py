import json, tempfile
from pathlib import Path
from collections import Counter

fixture = Path(__file__).parent / 'fixtures' / 'sample.jsonl'
rows = [json.loads(x) for x in fixture.read_text(encoding='utf-8').splitlines()]
assert len(rows) == 2
assert len({r['doi'] for r in rows}) == 2
freq = Counter(c for r in rows for c in set(r['topics'] + r['keywords']))
assert freq['Adaptation'] == 2
assert freq['Feedback'] == 2
assert freq['Complex systems'] == 1
print('GKE smoke test passed: 2 fixture documents, concept frequencies validated.')
