"""Language coverage and Persian translation queue; preserves source text and provenance."""
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CORPUS = ROOT / "data/processed/unified_corpus.jsonl"
PROCESSED = ROOT / "data/processed"
REPORTS = ROOT / "reports"

# Language families and historical stages are deliberately distinct. Zoroastrian
# denotes a religious tradition, not a language; its principal textual languages
# include Avestan and Middle Persian (Pahlavi), with related later transmission.
LANGUAGE_ALIASES = {
    "eng": "en", "english": "en", "deu": "de", "ger": "de", "german": "de",
    "fra": "fr", "fre": "fr", "french": "fr", "lat": "la", "latin": "la",
    "gre": "el", "ell": "el", "greek": "el", "grc": "grc",
    "ara": "ar", "arabic": "ar", "chi": "zh", "zho": "zh", "cmn": "zh", "chinese": "zh",
    "per": "fa", "fas": "fa", "prs": "fa", "persian": "fa",
    "ave": "ave", "pal": "pal", "peo": "peo"
}

LANGUAGE_SCOPE = {
    "grc": {"name": "Ancient Greek", "group": "Greek", "periods": "Ancient; dialects retained when source supplies them"},
    "el": {"name": "Modern Greek", "group": "Greek", "periods": "Modern"},
    "la": {"name": "Latin", "group": "Roman/Latin", "periods": "Classical, Late, Medieval and Neo-Latin"},
    "ave": {"name": "Avestan", "group": "Zoroastrian textual traditions", "periods": "Old Iranian liturgical language"},
    "pal": {"name": "Middle Persian (Pahlavi)", "group": "Zoroastrian and Persian textual traditions", "periods": "Middle Iranian"},
    "peo": {"name": "Old Persian", "group": "Persian", "periods": "Old Iranian"},
    "fa": {"name": "Persian", "group": "Persian", "periods": "New Persian; preserve Dari/Tajik and historical labels where available"},
    "zh": {"name": "Chinese", "group": "Chinese", "periods": "Classical, Literary and modern Chinese; distinguish script and period"},
    "en": {"name": "English", "group": "English", "periods": "Old, Middle and Modern English when identifiable"},
    "de": {"name": "German", "group": "German", "periods": "Historical stages where identifiable"},
    "fr": {"name": "French", "group": "French", "periods": "Old, Middle and Modern French where identifiable"},
    "ar": {"name": "Arabic", "group": "Arabic", "periods": "Classical, Middle and Modern Standard Arabic; dialects where identifiable"},
}


def build_persian_translation_queue(limit=None):
    if not CORPUS.exists():
        raise SystemExit("Build the unified corpus first")
    with CORPUS.open(encoding="utf-8") as source:
        docs = [json.loads(x) for x in source if x.strip()]
    queue, langs = [], Counter()
    for d in docs:
        raw_languages = d.get("languages", []) or []
        if isinstance(raw_languages, str):
            raw_languages = [raw_languages]
        source_langs = [str(x).strip().lower() for x in raw_languages if x and str(x).strip()]
        normalized_langs = [LANGUAGE_ALIASES.get(code, code) for code in source_langs]
        for code in source_langs:
            langs[code] += 1
        # Only queue records with actual source text/abstract. Metadata-only records
        # remain discoverable but are not falsely marked as translated.
        text = (d.get("abstract") or "").strip()
        if not text:
            continue
        supported = sorted(set(code for code in normalized_langs if code in LANGUAGE_SCOPE))
        if not supported:
            continue
        queue.append({
            "translation_id": f"{d.get('canonical_id','unknown')}::fa",
            "canonical_id": d.get("canonical_id"),
            "source_languages": supported,
            "source_language_metadata": source_langs,
            "language_normalization_map": {raw: LANGUAGE_ALIASES.get(raw, raw) for raw in source_langs},
            "target_language": "fa",
            "target_language_name": "Persian",
            "source_text_type": "abstract_or_description",
            "source_text": text,
            "translated_text": None,
            "translation_status": "pending_translation",
            "translation_method": None,
            "translator_or_model": None,
            "review_status": "not_reviewed",
            "terminology_notes": [],
            "source_provenance": {"sources": d.get("sources", []), "source_ids": d.get("source_ids", {}), "landing_page_url": d.get("landing_page_url", "")},
            "historical_language_warning": "Do not modernize or silently normalize historical concepts; retain ambiguous terms and provide translator notes."
        })
    if limit is not None:
        queue = queue[:max(0, limit)]
    PROCESSED.mkdir(parents=True, exist_ok=True); REPORTS.mkdir(parents=True, exist_ok=True)
    out = PROCESSED / "persian_translation_queue.jsonl"
    with out.open("w", encoding="utf-8") as f:
        for row in queue:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    summary = {
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "target_language": "fa", "target_language_name": "Persian",
        "language_scope": LANGUAGE_SCOPE,
        "source_language_metadata_counts": dict(langs.most_common()),
        "eligible_translation_items": len(queue),
        "translation_status": "queued_not_translated",
        "queue_file": str(out.relative_to(ROOT)),
        "important_limit": "This command prepares traceable source-text translation jobs; it does not claim machine translations were produced. Translation requires a translation model/service or human translator, neither of which is configured here."
    }
    (REPORTS / "multilingual_translation_summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return summary
