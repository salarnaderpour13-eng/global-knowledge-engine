"""Evidence-aware relational data model and reports for comparative religious history.

This module builds research scaffolding, not a verified global census or a theology ranking.
"""
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
import csv, hashlib, json

ROOT = Path(__file__).resolve().parents[2]
PROCESSED = ROOT / "data" / "processed"
REPORTS = ROOT / "reports"
REFERENCE = ROOT / "data" / "reference"
SCHEMA_VERSION = "0.1.0"

ENTITY_TYPES = {
    "tradition", "branch", "movement", "community", "institution", "place",
    "text", "ritual_complex", "historical_person", "event", "concept", "source_collection"
}
RELATION_TYPES = {
    "branch_of", "emerged_from", "influenced_by", "influenced", "syncretized_with",
    "opposed", "reformed", "split_from", "merged_into", "practiced_in",
    "migrated_to", "institutionalized_by", "suppressed_by", "revived_as",
    "attested_in", "text_used_by", "ritual_associated_with", "related_to"
}
EVENT_TYPES = {
    "emergence", "first_attestation", "reform", "schism", "migration", "conversion",
    "institutionalization", "patronage", "persecution", "suppression", "revival",
    "syncretism", "translation", "canonization", "ritual_change", "other"
}
EVIDENCE_TYPES = {
    "primary_text", "inscription", "manuscript", "archaeology", "material_culture",
    "epigraphy", "oral_history", "ethnography", "archival_record", "historical_chronicle",
    "administrative_record", "secondary_scholarship", "community_statement", "other"
}

ENTITY_FIELDS = [
    "entity_id", "entity_type", "preferred_name", "self_designation", "historical_names",
    "alternative_names", "description", "community_or_people", "region", "place_ids",
    "languages", "scripts", "start_date_expression", "end_date_expression", "date_basis",
    "calendar_system", "continuity_status", "classification_status", "source_ids",
    "confidence", "contested_notes", "community_protocols", "created_at_utc"
]
EVENT_FIELDS = [
    "event_id", "event_type", "label", "description", "date_expression", "calendar_system",
    "date_basis", "date_precision", "date_uncertainty", "place_ids", "participant_entity_ids",
    "affected_entity_ids", "claimed_causes", "documented_context", "consequences",
    "source_ids", "confidence", "contested_interpretations"
]
RELATION_FIELDS = [
    "relation_id", "subject_entity_id", "relation_type", "object_entity_id", "date_start_expression",
    "date_end_expression", "region", "mechanism_or_context", "directionality_basis", "source_ids",
    "confidence", "contested_status"
]
SOURCE_FIELDS = [
    "source_id", "title", "creator", "date_expression", "calendar_system", "date_basis",
    "source_type", "language", "script", "repository_or_community", "stable_url_or_shelfmark",
    "edition_or_witness_id", "rights_status", "access_status", "community_access_protocol",
    "source_provenance", "notes"
]
EVIDENCE_FIELDS = [
    "evidence_id", "source_id", "target_entity_or_event_id", "evidence_type", "exact_reference",
    "supports_which_description", "evidence_scope", "limitations", "source_provenance",
    "independent_corroboration", "review_status", "reviewer_notes"
]


def stable_id(prefix, *parts):
    raw = "|".join(str(x or "") for x in parts)
    return prefix + "_" + hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def validate_entity(record):
    errors=[]
    if record.get("entity_type") not in ENTITY_TYPES: errors.append("invalid_entity_type")
    if not record.get("preferred_name"): errors.append("preferred_name_required")
    if record.get("confidence") not in (None, "high", "medium", "low", "disputed", "unknown"): errors.append("invalid_confidence")
    if record.get("classification_status") not in (None, "proposed", "attested", "contested", "community_self_identified", "scholarly_category", "unknown"): errors.append("invalid_classification_status")
    if record.get("entity_type") in {"tradition", "branch", "movement", "community"} and not record.get("source_ids"):
        errors.append("religious_identity_requires_source_provenance")
    return {"valid":not errors,"errors":errors}


def validate_event(record):
    errors=[]
    if record.get("event_type") not in EVENT_TYPES: errors.append("invalid_event_type")
    if not record.get("label"): errors.append("event_label_required")
    if record.get("date_precision") not in (None,"day","month","year","decade","century","range","approximate","unknown"): errors.append("invalid_date_precision")
    if not record.get("source_ids"): errors.append("event_requires_source_provenance")
    return {"valid":not errors,"errors":errors}


def validate_relation(record):
    errors=[]
    if record.get("relation_type") not in RELATION_TYPES: errors.append("invalid_relation_type")
    if not record.get("subject_entity_id") or not record.get("object_entity_id"): errors.append("relation_endpoints_required")
    if record.get("subject_entity_id")==record.get("object_entity_id") and record.get("relation_type") not in {"related_to"}: errors.append("self_relation_not_allowed")
    if not record.get("source_ids"): errors.append("relation_requires_source_provenance")
    return {"valid":not errors,"errors":errors}


def create_entity(entity_type, preferred_name, **kwargs):
    row={"entity_id":stable_id("ent",entity_type,preferred_name,kwargs.get("community_or_people"),kwargs.get("region")),"entity_type":entity_type,"preferred_name":preferred_name,"created_at_utc":datetime.now(timezone.utc).isoformat(),**kwargs}
    row.setdefault("source_ids",[]); row.setdefault("confidence","unknown"); row.setdefault("classification_status","proposed")
    row["validation"]=validate_entity(row)
    return row


def create_event(event_type, label, **kwargs):
    row={"event_id":stable_id("evt",event_type,label,kwargs.get("date_expression"),kwargs.get("place_ids")),"event_type":event_type,"label":label,**kwargs}
    row.setdefault("source_ids",[]); row.setdefault("date_precision","unknown"); row.setdefault("confidence","unknown")
    row["validation"]=validate_event(row)
    return row


def create_relation(subject_entity_id, relation_type, object_entity_id, **kwargs):
    row={"relation_id":stable_id("rel",subject_entity_id,relation_type,object_entity_id,kwargs.get("date_start_expression")),"subject_entity_id":subject_entity_id,"relation_type":relation_type,"object_entity_id":object_entity_id,**kwargs}
    row.setdefault("source_ids",[]); row.setdefault("confidence","unknown")
    row["validation"]=validate_relation(row)
    return row


def _write_jsonl(path, rows):
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open("w",encoding="utf-8") as out:
        for row in rows: out.write(json.dumps(row,ensure_ascii=False)+"\n")


def initialize_tables():
    """Create empty, documented append-only tables and a relational schema manifest."""
    tables={
      "religious_entities.jsonl":ENTITY_FIELDS,
      "religious_events.jsonl":EVENT_FIELDS,
      "religious_relations.jsonl":RELATION_FIELDS,
      "religious_sources.jsonl":SOURCE_FIELDS,
      "religious_evidence.jsonl":EVIDENCE_FIELDS,
      "religious_reception.jsonl":["document_id","historical_reception_status","reception_community","reception_region","reception_period","reception_evidence","authorial_warrant","textual_assertions","later_reception"]
    }
    PROCESSED.mkdir(parents=True,exist_ok=True)
    for filename,fields in tables.items():
        path=PROCESSED/filename
        if not path.exists(): path.touch()
    manifest={"schema_version":SCHEMA_VERSION,"generated_at_utc":datetime.now(timezone.utc).isoformat(),"tables":tables,
      "entity_types":sorted(ENTITY_TYPES),"event_types":sorted(EVENT_TYPES),"relation_types":sorted(RELATION_TYPES),"evidence_types":sorted(EVIDENCE_TYPES),
      "design_principles":["many-to-many relations; no single-tree assumption","all claims trace to source IDs","date expression and calendar remain source-native","distinguish first attestation from origin or emergence","multiple communities and reception states can coexist","community protocols and restricted knowledge are first-class fields","unknown and disputed are valid states"]}
    (REFERENCE/"religious_history_schema.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return {"tables_created_or_verified":len(tables),"manifest":str((REFERENCE/"religious_history_schema.json").relative_to(ROOT)),"schema_version":SCHEMA_VERSION}


def build_temporal_scope_index():
    """Create a timeline index of source-reported entry scopes, not inferred historical events."""
    entities_path=PROCESSED/"religious_entities.jsonl"
    output=PROCESSED/"religious_temporal_scopes.jsonl"
    rows=[]
    if entities_path.exists():
        with entities_path.open(encoding="utf-8") as stream:
            for line in stream:
                if not line.strip(): continue
                e=json.loads(line)
                start=e.get("start_date_expression"); end=e.get("end_date_expression")
                if start is None and end is None: continue
                rows.append({"scope_id":stable_id("scope",e.get("entity_id"),start,end),"entity_id":e.get("entity_id"),"entity_name":e.get("preferred_name"),"entity_type":e.get("entity_type"),"start_year_expression":start,"end_year_expression":end,"date_range_status":"source_year_zero_requires_interpretation" if str(start)=="0" or str(end)=="0" else "source_interval_preserved","date_basis":"DRH entry temporal scope; not origin, emergence or first attestation","source_ids":e.get("source_ids",[]),"upstream_entry_id":e.get("drh_entry_id"),"upstream_poll":e.get("drh_poll_name"),"region":e.get("region"),"region_metadata":e.get("drh_region_metadata"),"confidence":"source_reported_scope_not_independently_reassessed","timeline_semantics":"interval_context_only_not_event"})
    _write_jsonl(output,rows)
    return {"temporal_scope_rows":len(rows),"path":str(output.relative_to(ROOT)),"semantics":"entry coverage intervals only; no event dates inferred"}


def build_coverage_report():
    """Report source-backed religious-history coverage and gaps without inventing coverage."""
    paths={"entities":PROCESSED/"religious_entities.jsonl","events":PROCESSED/"religious_events.jsonl","relations":PROCESSED/"religious_relations.jsonl","sources":PROCESSED/"religious_sources.jsonl","evidence":PROCESSED/"religious_evidence.jsonl"}
    loaded={}; counts={}
    for name,path in paths.items():
        records=[]
        if path.exists():
            with path.open(encoding="utf-8") as stream:
                for line in stream:
                    if line.strip():
                        try: records.append(json.loads(line))
                        except json.JSONDecodeError: pass
        loaded[name]=records; counts[name]=len(records)
    temporal_scope=build_temporal_scope_index()
    seed=REFERENCE/"religious_tradition_ontology_seed.json"
    seed_data=json.loads(seed.read_text(encoding="utf-8")) if seed.exists() else {"families":[]}
    entity_types=Counter(x.get("entity_type","unknown") for x in loaded["entities"])
    regions=Counter(x.get("region") or "unknown" for x in loaded["entities"])
    polls=Counter(x.get("drh_poll_name") or "unknown" for x in loaded["entities"])
    tags=Counter(t.get("entrytag_name") for x in loaded["entities"] for t in x.get("drh_tags",[]) if t.get("entrytag_name"))
    data_sources=Counter(x.get("drh_data_source") or "unknown" for x in loaded["entities"])
    year_ranges=[]
    for x in loaded["entities"]:
        try:
            lo=int(x["start_date_expression"]); hi=int(x["end_date_expression"])
            if lo != 0 and hi != 0 and lo <= hi: year_ranges.append((lo,hi))
        except (TypeError,ValueError): pass
    buckets=Counter()
    for lo,hi in year_ranges:
        if hi < -500: bucket="before_500_BCE"
        elif hi < 0: bucket="500_to_1_BCE"
        elif lo > 0 and lo < 500: bucket="1_to_499_CE"
        elif lo >= 500 and lo < 1500: bucket="500_to_1499_CE"
        elif lo >= 1500 and lo < 1900: bucket="1500_to_1899_CE"
        elif lo >= 1900: bucket="1900_CE_onward"
        else: bucket="crosses_period_boundaries"
        buckets[bucket]+=1
    # Count conflicting expert answers only where their scope keys align.
    scoped=defaultdict(set)
    for x in loaded["evidence"]:
        key=(x.get("target_entity_or_event_id"),x.get("supports_which_description"),x.get("year_from"),x.get("year_to"),x.get("region_id"),x.get("branching_question"))
        ans=(x.get("answer") or "").strip().casefold()
        if ans: scoped[key].add(ans)
    conflict_groups=sum(1 for vals in scoped.values() if len(vals)>1)
    report={"generated_at_utc":datetime.now(timezone.utc).isoformat(),"schema_version":SCHEMA_VERSION,"verified_record_counts":counts,
      "discovery_seed":{"families":len(seed_data.get("families",[])),"example_labels":sum(len(x.get("examples",[])) for x in seed_data.get("families",[])),"is_verified_entity_count":False},
      "temporal_scope_index":temporal_scope,"imported_source_coverage":{"entity_type_counts":dict(entity_types),"poll_counts":dict(polls),"region_counts_top_40":dict(regions.most_common(40)),"tag_counts_top_60":dict(tags.most_common(60)),"upstream_data_sources":dict(data_sources),"entries_with_temporal_ranges":len(year_ranges),"temporal_scope_buckets":dict(buckets),"aligned_answer_groups_with_multiple_answer_values":conflict_groups},
      "coverage_dimensions":["period","region","community_or_people","language_and_script","tradition_type","source_type","continuity_status","colonial_or_external_labeling","diaspora_and_migration","gender_and_social_roles","ritual_and_material_culture","historical_reception","source_rights_and_community_protocols"],
      "current_status":"official_expert_curated_dataset_imported_schema_ready_for_additional_sources" if counts["entities"] else "schema_initialized_no_religious_history_entities_or_events_imported_yet",
      "known_gaps":["SCCSR v1 is an expert-curated sample, not a complete census; time and region coverage are uneven.","Entry temporal ranges are not necessarily dates of origin or first attestation.","Event timelines and relation edges have not yet been populated as independently evidenced records.","Source-level religious bibliography is represented only at dataset level in this import; individual cited references need separate extraction and review.","Oral and community-held knowledge requires community-led protocols and cannot be presumed open for collection.","The imported SCCSR snapshot is dated 2024-06-23; it is not the live DRH database."],
      "quality_rule":"Do not equate catalogue labels, survival of a text, present-day identity, or a seed-list label with proof of an ancient continuous religion. Preserve conflicting expert answers and their temporal, regional and population scope."}
    REPORTS.mkdir(parents=True,exist_ok=True)
    (REPORTS/"religious_history_coverage.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return report


def ingest_drh_sccsr_v1(archive_path=None, include_answers=True):
    """Import the official DRH/SCCSR v1 Zenodo dump (CC BY 4.0), not website scraping."""
    import io, zipfile, sys
    csv.field_size_limit(2147483647)
    archive_path=Path(archive_path) if archive_path else ROOT/"data/raw/religious_history/SCCSR-1.zip"
    if not archive_path.exists():
        raise FileNotFoundError(f"Official DRH archive not found: {archive_path}")
    outer=zipfile.ZipFile(archive_path)
    inner_bytes=outer.read("SCCSR-1/data_clean/drh_tables.zip")
    inner=zipfile.ZipFile(io.BytesIO(inner_bytes))
    def rows(name):
        with inner.open(name) as stream:
            reader=csv.DictReader(io.TextIOWrapper(stream,encoding="utf-8-sig",newline=""))
            for row in reader: yield row
    # Large geometry fields exist in region_data.csv; keep region descriptors and identifiers only.
    regions={r["region_id"]:{k:v for k,v in r.items() if k!="gis_region"} for r in rows("region_data.csv")}
    tags=defaultdict(list)
    for t in rows("entity_tags.csv"):
        tags[t["entry_id"]].append({k:t.get(k) for k in ("entrytag_id","entrytag_name","entrytag_level","entrytag_path","parent_entrytag_id")})
    source_id="src_drh_sccsr_v1_zenodo_12572187"
    source={"source_id":source_id,"title":"Standard Cross-Cultural Sample of Religion (SCCSR v1)","creator":"Database of Religious History / religionhistory project","date_expression":"database backup 2024-06-23","calendar_system":"gregorian","date_basis":"dataset_snapshot","source_type":"expert-authored structured historical religious database dump","language":"primarily English; entry-specific languages retained where present","repository_or_community":"Zenodo record 12572187; Database of Religious History","stable_url_or_shelfmark":"https://zenodo.org/records/12572187","edition_or_witness_id":"SCCSR-1.zip / SCCSR.v1","rights_status":"CC BY 4.0","access_status":"public official dataset dump","community_access_protocol":"Dataset license applies to this release; it does not override restrictions on sensitive Indigenous or community-held knowledge elsewhere.","source_provenance":"Downloaded from official Zenodo record 12572187; nested data_clean/drh_tables.zip; upstream README states SCCSR.v1 CC-BY-4.0 and backup date 2024-06-23.","notes":"Expert contributions and source datasets may be unevenly distributed across time and regions; preserve disagreement and source attribution."}
    _write_jsonl(PROCESSED/"religious_sources.jsonl",[source])
    entity_rows=[]; entry_ids={}; entry_count=0
    for e in rows("entry_data.csv"):
        entry_id=e["entry_id"]; poll=e.get("poll_name","")
        if "Group" in poll: etype="tradition"
        elif "Place" in poll: etype="place"
        elif "Text" in poll: etype="text"
        else: etype="source_collection"
        eid=stable_id("drh",entry_id)
        entry_ids[entry_id]=eid
        reg=regions.get(e.get("region_id"),{})
        start=e.get("year_from") or None; end=e.get("year_to") or None
        entity={"entity_id":eid,"entity_type":etype,"preferred_name":e.get("entry_name"),"self_designation":None,"historical_names":[],"alternative_names":[],"description":e.get("description") or "","community_or_people":None,"region":reg.get("region_name"),"place_ids":[],"languages":[],"scripts":[],"start_date_expression":start,"end_date_expression":end,"date_basis":"DRH entry temporal scope; not necessarily origin date","calendar_system":"historical_year_convention_unknown_or_source_signed_year","continuity_status":"not_assessed","classification_status":"scholarly_database_entry_type","source_ids":[source_id],"confidence":"medium","contested_notes":"This is a database entry label and temporal scope, not proof of a single bounded or continuous religion.","community_protocols":"Use source-specific access and cultural protocols; do not infer permission for restricted knowledge.","drh_entry_id":entry_id,"drh_poll_name":poll,"drh_data_source":e.get("data_source"),"drh_expert_name":e.get("expert_name"),"drh_editor_name":e.get("editor_name"),"drh_tags":tags.get(entry_id,[]),"drh_region_metadata":reg,"drh_date_created":e.get("date_created"),"drh_date_modified":e.get("date_modified"),"validation":{"valid":True,"errors":[]}}
        entity_rows.append(entity); entry_count+=1
    _write_jsonl(PROCESSED/"religious_entities.jsonl",entity_rows)
    evidence_count=0
    if include_answers:
        evidence_path=PROCESSED/"religious_evidence.jsonl"
        with evidence_path.open("w",encoding="utf-8") as out:
            for a in rows("answerset.csv"):
                eid=entry_ids.get(a.get("entry_id"))
                if not eid: continue
                row={"evidence_id":stable_id("drhev",a.get("entry_id"),a.get("question_id"),a.get("expert_id"),a.get("year_from"),a.get("year_to"),a.get("branching_question"),a.get("answer"),a.get("notes")),"source_id":source_id,"target_entity_or_event_id":eid,"evidence_type":"expert_structured_answer","exact_reference":"DRH entry_id={}; question_id={}; expert_id={}; poll={}".format(a.get("entry_id"),a.get("question_id"),a.get("expert_id"),a.get("poll_name")),"supports_which_description":a.get("question_name"),"answer":a.get("answer"),"answer_value":a.get("answer_value"),"notes":a.get("notes"),"parent_question":a.get("parent_question"),"parent_answer":a.get("parent_answer"),"year_from":a.get("year_from"),"year_to":a.get("year_to"),"branching_question":a.get("branching_question"),"region_id":a.get("region_id"),"expert_id":a.get("expert_id"),"expert_name":a.get("expert_name"),"editor_id":a.get("editor_id"),"editor_name":a.get("editor_name"),"date_published":a.get("date_published"),"evidence_scope":"expert answer attached to the entry, question, time range, region and population segment shown; preserve multiple and conflicting answers","limitations":"Answer is an attributed expert-coded response, not a universal fact or consensus; consult notes, cited references and other experts.","source_provenance":"SCCSR v1 answerset.csv","independent_corroboration":"not_assessed","review_status":"imported_unreviewed_source_answer","reviewer_notes":"Do not collapse contradictory answers or convert unknown/field-does-not-know into No."}
                out.write(json.dumps(row,ensure_ascii=False)+"\n"); evidence_count+=1
    # Keep source metadata and the full dataset provenance separate from its individual expert answers.
    result={"source":"Database of Religious History / SCCSR v1","source_id":source_id,"license":"CC BY 4.0","official_record":"https://zenodo.org/records/12572187","upstream_snapshot":"2024-06-23","entities_imported":entry_count,"expert_answers_imported":evidence_count,"regions_indexed":len(regions),"tag_assignments_indexed":sum(len(v) for v in tags.values()),"entity_type_counts":dict(Counter(x["entity_type"] for x in entity_rows)),"poll_counts":dict(Counter(x["drh_poll_name"] for x in entity_rows)),"imported_at_utc":datetime.now(timezone.utc).isoformat(),"known_limitations":["SCCSR v1 is an expert-curated but geographically and temporally uneven sample, not a complete census of religions.","Entry date ranges describe the scope of the entry and must not be mistaken for a proven origin date.","Expert answers may disagree; each answer is preserved independently.","Some entries originate in external datasets; data_source is retained.","No ritual or full-text source content is reproduced by this import."]}
    REPORTS.mkdir(parents=True,exist_ok=True)
    (REPORTS/"drh_sccsr_ingest.json").write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return result
