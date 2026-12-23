"""Contextualize historical reception without adjudicating modern truth."""
from datetime import datetime, timezone

RECEPTION_STATUSES = {
    "accepted_or_authoritative", "widely_taught_or_practiced", "contested",
    "minority", "rejected", "speculative", "ritual_or_doctrinal",
    "literary_or_mythic", "administrative_or_legal", "unknown",
}
WARRANT_TYPES = {
    "observation", "demonstration", "experiment", "testimony", "revelation",
    "authority", "tradition", "legal_precedent", "practical_efficacy",
    "analogy", "scriptural_interpretation", "other", "unknown",
}
DATE_BASES = {
    "composition", "first_attestation", "manuscript_witness", "edition",
    "translation", "issue_or_publication", "archival_registration", "other",
}


def validate_reception_record(record):
    """Return structured validation errors; never infer reception from survival."""
    errors = []
    status = record.get("historical_reception_status", "unknown")
    if status not in RECEPTION_STATUSES:
        errors.append("invalid_historical_reception_status")
    warrant = record.get("authorial_warrant", []) or []
    if isinstance(warrant, str):
        warrant = [warrant]
    if any(x not in WARRANT_TYPES for x in warrant):
        errors.append("invalid_authorial_warrant")
    start, end = record.get("historical_year_start"), record.get("historical_year_end")
    for value in (start, end):
        if value == 0:
            errors.append("year_zero_is_invalid")
            break
    if isinstance(start, int) and isinstance(end, int) and start > end:
        errors.append("historical_date_interval_reversed")
    if status != "unknown" and not record.get("reception_evidence"):
        errors.append("reception_status_requires_evidence")
    if status != "unknown" and not record.get("reception_community"):
        errors.append("reception_community_required")
    return {"valid": not errors, "errors": errors,
            "validation_scope": "schema_and_provenance_only_not_truth_or_historical_fact_verification"}


def make_reception_record(*, document_id, community=None, region=None, period=None,
                          status="unknown", evidence=None, warrants=None,
                          assertions=None, later_reception=None):
    record = {
        "document_id": document_id,
        "historical_reception_status": status,
        "reception_community": community,
        "reception_region": region,
        "reception_period": period,
        "reception_evidence": evidence or [],
        "authorial_warrant": warrants or ["unknown"],
        "textual_assertions": assertions or [],
        "later_reception": later_reception or [],
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
        "epistemic_note": "Reception labels describe historically situated communities and are not modern truth values.",
    }
    result = validate_reception_record(record)
    record["schema_validation"] = result
    return record
