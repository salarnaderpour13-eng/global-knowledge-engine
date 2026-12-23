from gke.date_calendars import enrich_date_metadata


def test_bce_to_astronomical_year_mapping():
    x = enrich_date_metadata({"date_expression":"1 BCE","date_start_year":-1,"date_end_year":-1,"date_precision":"year"})
    assert x["astronomical_year_start"] == 0
    assert x["date_start_year_gregorian"] is None


def test_hijri_year_is_not_misrepresented_as_gregorian():
    x = enrich_date_metadata({"date_expression":"1445 AH","date_start_year":1445,"date_end_year":1445}, "1445 AH")
    assert x["calendar_system"] == "islamic_hijri"
    assert x["date_native_year_start"] == 1445
    assert x["date_start_year"] is None
    assert x["date_start_year_gregorian"] is None
    assert x["calendar_conversion_status"] == "native_calendar_preserved_no_gregorian_conversion"


def test_julian_and_gregorian_are_distinguished():
    julian = enrich_date_metadata({"date_expression":"1500 Julian"}, "1500 Julian")
    gregorian = enrich_date_metadata({"date_expression":"1500 Gregorian"}, "1500 Gregorian")
    assert julian["calendar_system"] == "julian"
    assert julian["date_start_year_gregorian"] is None
    assert gregorian["calendar_system"] == "gregorian"
    assert gregorian["date_start_year_gregorian"] == 1500


def test_unknown_native_calendar_is_preserved():
    x = enrich_date_metadata({"date_expression":"year of the reign, year 7"}, "year of the reign, year 7")
    assert x["calendar_original_expression"] == "year of the reign, year 7"
    assert x["calendar_conversion_method"] is None
