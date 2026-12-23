# Data dictionary (MVP)

## Document record
- `work_id`: OpenAlex work identifier.
- `doi`: normalized DOI when available; preferred cross-source deduplication key.
- `title`, `publication_year`, `type`: bibliographic descriptors.
- `cited_by_count`: raw citation count; age/field biased.
- `primary_topic`, `topics`, `keywords`: source-assigned concept metadata; kept distinct from model-extracted phrases.
- `abstract`: reconstructed abstract when the inverted index is available.
- `authorship_count`, `is_retracted`, `landing_page_url`: supporting metadata.

## Planned claim/evidence record
Each claim/evidence row must retain source document ID, exact text span, location, extraction version, reviewer state, claim/evidence relation, study design, population, context, outcome, effect estimate, uncertainty, and risk-of-bias assessment.

## Unified corpus fields
- `canonical_id`: normalized DOI key when available; otherwise source-specific key.
- `sources`: source catalogues contributing metadata to the canonical record.
- `source_ids`: original identifiers retained by source.
- `source_locations`: raw partition path and line number for auditability.
- `license_metadata`: source-supplied license metadata where available; presence is not itself a redistribution permission.
- `topics` / `keywords`: merged, deduplicated source-provided concept labels; they are not ontology-equivalent by default.

## Claim candidate fields
- `sentence`: candidate proposition extracted from an abstract.
- `candidate_rule`: versioned lexical heuristic.
- `review_status`: `unreviewed_candidate`; human adjudication is required before claim-level synthesis.


## Historical and review fields

- `document_family`: coarse grouping of source `type`; never replaces the original type.
- `claim_id`: stable hash-based identifier for an abstract sentence candidate.
- `exact_text`, `abstract_char_start`, `abstract_char_end`: verbatim candidate and its character span in the normalized abstract.
- `claim_type_candidate`: lexical heuristic only; requires human review.
- `review_status`: workflow state; candidates are not validated claims.
- `result_relation`: remains `unassessed` until evidence is manually evaluated.
- `quality_or_risk_of_bias`: remains `not_assessed` until a suitable validated instrument is applied.
- `source_locations_json`: paths and line numbers for source-level audit.


## Historical catalogue fields

- `record_level`: source-specific level such as `work_record`, `digital_item_record`, `digitized_collection_record`, or `marc_bibliographic_record`.
- `languages`: source-provided language codes; absence does not imply a language.
- `date_metadata.date_expression`: original source-native date expression.
- `date_metadata.date_start_year`, `date_end_year`: signed historical interval; BCE negative, CE positive; zero is invalid/unknown.
- `date_metadata.date_precision`: year, day, range, century, unparsed, or invalid/unknown.
- `date_metadata.validation_status`: source catalogue date has not been historically verified.
- `catalogue_metadata`: source-specific identifiers, edition links, related-record fields, and original metadata.
- `edition_relationship`: unresolved unless a future authority-resolution stage verifies the relation.

- `date_metadata.date_basis`: identifies whether a date is a work-creation date, first-publication date, edition publication date, catalogue item date, or archive-item date; these must not be conflated.


## Historical text and reception fields

- `historical_year_start`, `historical_year_end`: signed-year interval; BCE negative, CE positive; no year zero. Keep the original date expression and calendar system.
- `date_basis`: composition, first attestation, manuscript witness, edition, translation, issue/publication, archival registration, or other source-native basis.
- `date_precision`: exact day, year, interval, century, approximate, inferred, or unknown.
- `document_family` and `source_native_document_type`: broad analytic grouping and original source classification, respectively.
- `textual_assertions`: claims or teachings expressed by the text, preserved separately from later interpretations.
- `authorial_warrant`: the grounds the author/text invokes (e.g. observation, demonstration, testimony, revelation, authority, tradition, legal precedent, practical efficacy), when identifiable.
- `historical_reception_status`: accepted/authoritative, widely taught/practiced, contested, minority, rejected, speculative, ritual/doctrinal, literary/mythic, administrative/legal, or unknown. These are contextual descriptors, not truth values.
- `reception_community`, `reception_region`, `reception_period`: the group/place/period to which a reception description applies. Multiple records may be needed for divergent communities.
- `reception_evidence`: citations, commentaries, teaching records, institutional endorsements, circulation, manuscript transmission, polemics, enforcement, or documented practice supporting the reception label.
- `later_reception`: later reinterpretations or changes in authority, kept separate from contemporary reception.
- `work_id`, `manifestation_id`, `edition_id`, `translation_id`, `issue_id`: distinguish intellectual work from its surviving witnesses and publications.
- `source_provenance`: repository/catalogue identifier, URL or shelfmark, retrieval date, rights/access metadata, and raw-source location.

No field above asserts that a proposition is true or false. Absence of reception evidence must be represented as unknown, not as rejection or acceptance.


## Multilingual source and translation fields

- Preserve source-native language codes and labels; do not overwrite original titles, abstracts, transcriptions, scripts, or date expressions with translations.
- Distinguish Ancient Greek (`grc`) from Modern Greek (`el`), Latin (`la`) from modern Romance languages, Avestan (`ave`) from Middle Persian/Pahlavi (`pal`), and Old Persian (`peo`) from New Persian (`fa`).
- “Zoroastrian” is a religious/textual tradition, not a language. Include Avestan, Middle Persian/Pahlavi, and later Persian transmission, while recording the language actually used by each witness.
- For each translation, store `translation_id`, `canonical_id`, `source_languages`, `target_language`, `source_text_type`, `source_text`, `translated_text`, `translation_status`, `translation_method`, `translator_or_model`, `review_status`, `terminology_notes`, and `source_provenance`.
- Persian is the initial target language (`fa`). Original text and translation are parallel linked manifestations; translation never replaces the source.
- Translation statuses include `pending_translation`, `machine_translated_unreviewed`, `human_translated`, `reviewed`, and `blocked_rights_or_missing_text`. Never mark an item translated unless translated text exists.
- Preserve historical terminology, transliteration conventions, uncertainty, damaged/illegible spans, and translator notes. Do not silently modernize historical concepts.

## Calendar-aware date fields

- `calendar_system`: source calendar identifier (e.g. `julian`, `gregorian`, `islamic_hijri`, `hebrew`, `persian_solar_hijri`, `chinese_traditional`, `japanese_era`) or explicit unspecified/unknown value.
- `calendar_original_expression`: immutable source-native date string.
- `date_native_year_start`, `date_native_year_end`, `date_native_year_era`: numeric native-calendar year components and their calendar identifier; not Gregorian years.
- `date_start_year_gregorian`, `date_end_year_gregorian`: normalized Gregorian bounds only when the source explicitly identifies Gregorian dating or a documented conversion has been performed; otherwise null. An unqualified year is not presumed Gregorian.
- `calendar_conversion_status`, `calendar_conversion_method`, `calendar_conversion_source`: conversion state and auditable method/provenance.
- `astronomical_year_start`, `astronomical_year_end`, `astronomical_year_convention`: astronomical numbering, where applicable; 1 BCE maps to astronomical year 0. Never use astronomical numbering to overwrite historical signed-year fields.

## Religious-tradition records (discovery ontology)

- `tradition_id`, `preferred_name`, `self_designation`, `historical_names`, `alternative_names`: identity and naming with emic/etic distinction.
- `parent_tradition_id`, `branch_or_movement`, `tradition_type`, `related_traditions`, `syncretic_relations`: non-exclusive relationships; avoid implying a single tree where history is networked.
- `community_or_people`, `region`, `language_and_script`: local and historical context; do not assume a tradition maps one-to-one to an ethnicity or language.
- `start_date_expression`, `end_date_expression`, `date_basis`, `continuity_status`: temporal evidence and uncertainty.
- `primary_sources`, `secondary_sources`, `evidence_for_identification`, `source_provenance`, `confidence`, `contested_classification`: auditable evidence and scholarly disagreement.
- `community_protocols`: access, consent, cultural restrictions, Indigenous data sovereignty, and sacred/restricted knowledge handling.


## Discipline and acceptance/use evidence

- `discipline_id`, `discipline_fa`: versioned broad discipline vocabulary and Persian display label.
- `matched_terms`: exact normalized seed phrases found in source-provided topics/keywords, title, or abstract; discovery signal only.
- `matched_distinct_works`: number of distinct corpus records matching at least one seed phrase; multi-label classification is allowed.
- `corpus_prevalence_pct`: share of corpus records matched; it is not a measure of disciplinary importance.
- `acceptance_use_evidence`: a separate evidence register for dated adoption/use claims. Each row should identify the concept/work/theory, indicator type, adopting community or institution, region, period, evidence citation/URL, source provenance, scope, counterevidence, and review status.
- `acceptance_use_status`: `documented`, `contested`, `mixed`, `not_assessed`, or `unknown`; never infer it from citations or keyword frequency alone.
- `scholarly_citation`, `teaching_curriculum`, `institutional_adoption`, `professional_practice`, `clinical_use`, `technology_implementation`, `policy_law`, `replication_extension`, `community_practice`, `commercial_adoption`: separate observable uptake dimensions. Applicability varies by field.

Acceptance/use describes reception and uptake, not truth or scientific validity. Keep evidence of adoption distinct from evidence of efficacy, explanatory support, criticism, or refutation.


### Impact, acceptance, rejection, and popular culture

An impact observation is a sourced, time- and community-bounded record. Do not infer impact from citation counts, search frequency, catalogue abundance, or present-day fame alone.

- `subject_id`: stable identifier for the work, theory, concept, person, movement, or practice being assessed.
- `impact_direction`: `acceptance`, `rejection`, `contestation`, `suppression`, `reinterpretation`, or `mixed`. This records the direction/form of reception, not truth.
- `community_or_institution`, `region`, `period`: who, where, and when; create separate observations for different groups or periods.
- `indicator_type`: e.g. scholarly citation, teaching/curriculum, institutional adoption, professional practice, public controversy, censorship, protest, media representation, policy response, or everyday cultural practice.
- `disciplinary_impact`: ordinal 0–5 magnitude of documented effect within a discipline or professional field.
- `popular_culture_impact`: ordinal 0–5 magnitude of documented effect on public discourse, everyday practice, media, education, symbols, or collective identity.
- `reach`, `intensity`, `duration`: separate 0–5 supporting dimensions; score definitions and evidence must be retained.
- `evidence_url`, `evidence_summary`, `source_provenance`, `counterevidence`, `review_status`: audit trail and contrary evidence.
- `disciplinary_impact_score`, `popular_culture_impact_score`: 0–100 rescaling of the corresponding ordinal magnitude; never combine them into a single universal ranking by default.

A highly influential rejection receives a high impact magnitude just as a highly influential acceptance does. Rejection is not coded as zero, failure, or low value. Suppression and controversy may also be influential. Report direction and magnitude side by side. Popular-culture influence and disciplinary influence are independent: a concept can be central in a field but obscure to the public, or culturally prominent but marginal in specialist research.

Scale anchors: 0 no documented impact; 1 limited; 2 local/niche; 3 regional or substantial disciplinary; 4 wide institutional/public reach; 5 transformative or enduring cross-regional reach. These are ordinal anchors, not objective physical units. Every nonzero assessment requires attributable evidence; uncertainty and disagreement must remain visible. No record means `unknown/not assessed`, not no impact.

## Concept profile and topology exports

- `corpus_records_matching`: number of corpus records whose available title, abstract, topics, or keywords contain the query term or a configured alias.
- `aliases`: normalized query variants; multilingual variants should be supplied explicitly until a reviewed multilingual concept authority is connected.
- `top_keywords`: configurable top-K source-provided topics/keywords co-occurring in matching records, each with document frequency and share of the selected corpus subset.
- `seed_records_matching`: records matched by the original query and aliases before expansion.
- `adaptive_expansion`: iterative discovery through source-provided topics/keywords from matched records; new records are added only when they contain candidate terms meeting the minimum document-frequency threshold. Expansion stops at no eligible terms, no new records, or the configured round limit. Expansion increases discovery breadth but can introduce topical drift; inspect provenance and sample records.
- `impact_comparison_percent`: separate 0–100 disciplinary and popular-culture indices calculated only from explicitly entered, sourced impact observations. Each 0–5 ordinal score is linearly rescaled by ×20 and averaged within its dimension; zero values are treated as no claim in that dimension and excluded from its mean. With no observations the value is `null` and status is `unknown_not_assessed`; never substitute corpus frequency or citations. Model-coded candidate evidence is marked `provisional_candidate_estimate` and must not be presented as settled expert assessment. This is a hypothetical comparison scale, not an objective physical unit or truth score.
- `impact_evidence_candidates.jsonl`: model-reviewed provisional evidence candidates, separate from the verified/curated acceptance-use register. Each candidate preserves source URLs, scope, counterevidence, and a review status.
- `discipline_or_topic_distribution`, `year_distribution`, `source_distribution`, `document_type_distribution`: descriptive distributions within the matched subset.
- `abstract_cue_document_counts`: heuristic counts of abstracts containing support/confirmation, challenge/refutation, application/use, or public-culture vocabulary. These are search leads only and do not establish proof, refutation, adoption, or cultural impact.
- `concept_topology`: graph whose nodes are the query and its most frequent co-occurring keywords; edges mean co-occurrence in matched records only. They do not encode causation, entailment, or evidentiary support.
- `sample_records`: auditable sample of matching records with source identifiers and landing pages where available.

CLI: `python -m gke.cli concept-profile --term "general relativity" --aliases "general theory of relativity;Einstein field equations" --top-k 100 --max-expansion-rounds 4 --min-candidate-frequency 2`. `--top-k` is configurable from 1 to 1000; expansion rounds from 0 to 12; minimum candidate frequency must be at least 2. Outputs are written to `reports/concept_profile_<slug>.json`, `reports/concept_topology_<slug>.json`, and `data/processed/concept_top_keywords_<slug>.csv`.

### Adaptive concept discovery and provenance

Concept expansion is bounded and relevance-constrained. It begins with exact phrase matches to the query and aliases, then considers only co-occurring terms that contain a controlled concept-anchor vocabulary. Expansion stops when no eligible terms remain, no new records are found, or the configured maximum number of rounds is reached. The report separates seed matches from expansion-added records. This reduces, but does not eliminate, topical drift. Source-specific relevance ranking is not an exhaustive census; reported API result totals are not counts of unique relevant works.

Targeted metadata connectors: `ingest-crossref-concept` and `ingest-openalex-concept`. Crossref is public metadata access. OpenAlex may permit a limited unauthenticated request but can return HTTP 401 for subsequent pagination; this is reported as a source-access boundary, not silently bypassed. Neither connector downloads full text.
