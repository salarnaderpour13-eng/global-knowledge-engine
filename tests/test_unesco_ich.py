from gke.unesco_ich import normalize_record, _json_field


def test_unesco_inscription_is_not_historical_origin():
    row = normalize_record({
        'uuid': 'abc', 'ich_public_ref': '42', 'inscription_year': '2008',
        'title_en': 'Example living tradition', 'title_fr': 'Exemple',
        'description_en': 'An example.', 'countries': ['"IR"'],
        'type_of_element_en': 'Oral traditions', 'type_acronym': 'RL',
        'concepts_primary': '[{"name_en":"Oral tradition","name_fr":"Tradition orale","uri":""}]',
        'http_url_en': 'https://ich.unesco.org/en/RL/00042'
    })
    assert row['event_year'] == 2008
    assert row['event_type'] == 'unesco_inscription_or_safeguarding_listing'
    assert 'not historical origin' in row['date_basis']
    assert row['category'] == 'culture'
    assert row['countries'] == ['IR']
    assert row['concepts_primary'][0]['name_en'] == 'Oral tradition'


def test_bad_or_missing_year_stays_unknown():
    row = normalize_record({'uuid': 'abc', 'title_en': 'Unknown date', 'inscription_year': 'unknown'})
    assert row['event_year'] is None


def test_json_field_handles_invalid_values():
    assert _json_field('not-json') == []
    assert _json_field('[1,2]') == [1, 2]
