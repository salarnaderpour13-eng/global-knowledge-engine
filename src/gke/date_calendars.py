"""Calendar-aware date metadata. Never silently convert source-native calendars."""
import re

CALENDAR_PATTERNS = [
    ("islamic_hijri", r"\b(?:ah|hijri|hijr[iy]|هـ|هجري)\b"),
    ("julian", r"\b(?:julian|o\.s\.|old style)\b"),
    ("gregorian", r"\b(?:gregorian|n\.s\.|new style)\b"),
    ("hebrew", r"\b(?:am\s*\d+|anno mundi|hebrew calendar)\b"),
    ("persian_solar_hijri", r"\b(?:sh|solar hijri|jalali|persian calendar)\b|شمسی|هجری شمسی"),
    ("iranian_zoroastrian", r"\b(?:yazdegerd|zoroastrian calendar)\b"),
    ("saka", r"\b(?:saka|shaka)\b"),
    ("buddhist_era", r"\b(?:buddhist era|be\s*\d+)\b"),
    ("chinese_traditional", r"\b(?:huangdi|sexagenary|chinese reign|regnal year)\b"),
    ("japanese_era", r"\b(?:meiji|taisho|showa|heisei|reiwa)\b"),
    ("ethiopian", r"\bethiopian calendar\b"),
    ("coptic", r"\bcoptic calendar\b"),
    ("indian_national", r"\bindian national calendar\b"),
    ("maya_long_count", r"\blong count\b"),
]


def enrich_date_metadata(date_meta, source_expression=None):
    """Add calendar, era, precision and astronomical-year fields without lossy conversion."""
    result = dict(date_meta or {})
    raw = str(source_expression if source_expression is not None else result.get("date_expression", ""))
    low = raw.lower()
    calendar = "unspecified_calendar_unknown"
    for name, pattern in CALENDAR_PATTERNS:
        if re.search(pattern, low, re.I):
            calendar = name
            break
    if calendar == "unspecified_calendar_unknown" and re.search(r"\b(?:bce|bc|ce|ad)\b", low):
        calendar = "unspecified_historical_era"
    result["calendar_system"] = calendar
    result["calendar_original_expression"] = raw
    result["calendar_conversion_status"] = "calendar_not_identified_no_conversion" if calendar in ("unspecified_calendar_unknown", "unspecified_historical_era") else "preserved_native_calendar_conversion_not_attempted"
    result["calendar_conversion_method"] = None
    result["calendar_conversion_source"] = None
    start, end = result.get("date_start_year"), result.get("date_end_year")
    if calendar in ("julian", "gregorian", "unspecified_historical_era") and isinstance(start, int) and isinstance(end, int) and start != 0 and end != 0:
        result["astronomical_year_start"] = start + 1 if start < 0 else start
        result["astronomical_year_end"] = end + 1 if end < 0 else end
        result["astronomical_year_convention"] = "astronomical_year_numbering_bce_minus_one_maps_to_zero"
    else:
        result["astronomical_year_start"] = None
        result["astronomical_year_end"] = None
        result["astronomical_year_convention"] = "not_computed"
    if calendar not in ("unspecified_calendar_unknown", "unspecified_historical_era", "gregorian", "julian"):
        # Parsed numerals belong to the native calendar; never expose them as Gregorian years.
        result["date_native_year_start"] = start
        result["date_native_year_end"] = end
        result["date_native_year_era"] = calendar
        result["date_start_year"] = None
        result["date_end_year"] = None
        result["date_start_year_gregorian"] = None
        result["date_end_year_gregorian"] = None
        result["calendar_conversion_status"] = "native_calendar_preserved_no_gregorian_conversion"
        result["astronomical_year_start"] = None
        result["astronomical_year_end"] = None
        result["astronomical_year_convention"] = "not_applicable_until_calendar_conversion"
    else:
        result["date_start_year_gregorian"] = start if calendar == "gregorian" else None
        result["date_end_year_gregorian"] = end if calendar == "gregorian" else None
        if calendar == "unspecified_calendar_unknown":
            result["astronomical_year_start"] = None
            result["astronomical_year_end"] = None
            result["astronomical_year_convention"] = "not_computed_calendar_unknown"
    return result
