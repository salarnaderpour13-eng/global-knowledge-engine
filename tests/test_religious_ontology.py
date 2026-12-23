from gke.religious_ontology import build_seed_ontology


def test_seed_ontology_is_broad_and_explicitly_non_exhaustive():
    x = build_seed_ontology()
    assert len(x["families"]) >= 10
    assert sum(len(f["examples"]) for f in x["families"]) >= 80
    assert "not mutually exclusive or exhaustive" in x["classification_policy"]
    assert "not proof" in x["evidence_policy"]
    assert "community_protocols" in x["fields"]
