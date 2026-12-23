# Persian Translation Batch 001 — Completion Record

## Scope
This batch contains the 14 eligible items in the current pilot queue. It translates only source text actually present in catalogue descriptions and metadata. It does not translate the underlying books, manuscripts, articles, or archival objects.

## Status
- 10 records: `translated_metadata`
- 3 records: `partially_translated_metadata` (multilingual metadata)
- 1 record: `blocked_source_text_insufficient` (the available source text is only `hm`)

## Quality gates
The finalization script checks unique translation IDs, non-empty Persian output, source provenance, and classified status. SHA-256 hashes are recorded in `reports/persian_translation_batch_001.json` for both the source queue and frozen deliverable.

## Review and limitations
All translations are ChatGPT-assisted and remain unreviewed by a qualified human specialist. Historical legal and bibliographic terminology requires subject review. This is a metadata-translation pilot, not a completed translation of the source works and not a claim of complete global historical coverage.

## Reproduction
Run from the repository root:

```bash
PYTHONPATH=src python3 scripts/finalize_persian_batch.py
PYTHONPATH=src python3 -m unittest discover -s tests -v
```
