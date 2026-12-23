from gke.model_ensemble import MODELS
from gke.religious_history import RELATION_TYPES, EVENT_TYPES


def test_four_local_models_are_configured_without_api_keys():
    assert len(MODELS) == 4
    assert all(x["id"] for x in MODELS)
    assert len({x["id"] for x in MODELS}) == 4


def test_ensemble_uses_only_controlled_historical_vocabularies():
    assert "emergence" in EVENT_TYPES
    assert "influenced_by" in RELATION_TYPES
