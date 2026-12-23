from gke.religious_history import (create_entity, create_event, create_relation,
    validate_entity, validate_event, validate_relation, ENTITY_TYPES, RELATION_TYPES)


def test_entity_requires_source_provenance_for_religious_identity():
    x=create_entity("tradition","Example tradition",source_ids=[])
    assert not x["validation"]["valid"]
    assert "religious_identity_requires_source_provenance" in x["validation"]["errors"]


def test_source_backed_community_entity_is_valid():
    x=create_entity("community","Community A",source_ids=["src_1"],confidence="medium",classification_status="community_self_identified")
    assert validate_entity(x)["valid"]


def test_event_requires_sources_and_never_infers_dates():
    x=create_event("first_attestation","First attestation of a text",date_expression="circa 400 BCE",date_precision="approximate",source_ids=["src_1"])
    assert validate_event(x)["valid"]
    assert x["date_expression"]=="circa 400 BCE"
    assert x.get("date_start_year") is None


def test_relation_is_many_to_many_and_source_backed():
    x=create_relation("ent_a","influenced_by","ent_b",source_ids=["src_1"])
    assert validate_relation(x)["valid"]
    assert "influenced_by" in RELATION_TYPES


def test_schema_has_multiple_entity_and_event_types():
    assert len(ENTITY_TYPES)>=10
