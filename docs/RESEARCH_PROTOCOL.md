# Research Protocol v0.1

## 1. Objective
Reconstruct the recorded history of human knowledge, belief, argument, communication, and textual production from 600 BCE through the present. The corpus is not restricted to modern scholarship or to propositions accepted by present-day science. It includes scientific, philosophical, religious, mythic, legal, medical, literary, educational, administrative, journalistic, epistolary, epigraphic, manuscript, oral-transcription, and other textual materials whenever a traceable record or witness is available. The project studies what communities recorded, taught, debated, practiced, transmitted, accepted, rejected, or treated as authoritative in their own historical contexts.

## 2. Research questions
RQ1: Which concepts appear in the largest number of distinct works in the defined corpus?
RQ2: How do concept prevalence and prominence change over time and discipline?
RQ3: Which concepts co-occur, bridge disciplinary clusters, or form stable thematic communities?
RQ4: Which explicit claims are made, under what populations/conditions, and with what evidence?
RQ5: Where are findings consistent, mixed, contradictory, or insufficient?

## 3. Scope and corpus

### 3.1 Historical window and annual collection target
The requested analysis window is 600 BCE through the current year. Use signed historical years (600 BCE = -600; 1 BCE = -1; 1 CE = +1); there is no year zero. The number of annual slots is 2,626 when the current year is 2026. The operational collection target is 20–50 distinct document/work records per year, equivalent to 52,520–131,300 records over 2,626 annual slots. This is a collection target, not a claim that every year has 20–50 surviving, datable texts. For years with fewer traceable records, record the shortfall, source coverage and date uncertainty; never invent, duplicate, or force-date records to fill a quota. Records with date intervals must be retained as intervals and must not be arbitrarily assigned to one exact year. A record may be discoverable through several catalogues but should count once as a work for quota reporting; editions, translations, newspaper issues and individual documents can additionally be counted in their own manifestation/document series.

### 3.2 Broad document inclusion
Include, where traceable: books and chapters; scholarly and non-scholarly articles; newspapers, gazettes, magazines and newsletters; pamphlets, broadsides and leaflets; religious scriptures, commentaries, sermons, liturgies and doctrinal texts; philosophical and scientific treatises; medical, technical and craft manuals; laws, court records, contracts and administrative documents; letters, diaries, travelogues and memoirs; chronicles, histories, biographies and genealogies; poems, plays, stories and oral-literature transcriptions; inscriptions, papyri, tablets, manuscripts, archival descriptions and catalogues; educational texts, curricula and lecture notes; maps with textual matter; and digital-native publications. Preserve source-native classifications rather than forcing all material into a modern scholarly taxonomy.

### 3.3 Historical epistemic contextualization (not modern truth adjudication)
Do not require every historical proposition to pass present-day scientific validation for inclusion. The primary unit of analysis is a historically situated textual claim, teaching, narrative, rule, or account. Describe its epistemic and social standing relative to the relevant community and period: accepted/authoritative, widely taught or practiced, contested, minority, rejected, speculative, ritual/doctrinal, literary/mythic, administrative/legal, or status unknown. These labels describe historical reception and function, not whether the proposition is objectively true. Support reception labels only with contemporaneous or historically appropriate evidence such as citations, commentaries, institutional endorsement, teaching use, legal enforcement, manuscript transmission, print circulation, polemics, or documented practice. Where reception evidence is absent, use `historical_reception_status=unknown`; do not infer acceptance from the mere survival of a text. Record multiple communities separately where views differ. Religious texts and traditions are included on the same documentary basis as other textual traditions, without privileging or dismissing them through a modern truth test.

Use the source's own standards of proof and argument as historical data: e.g. testimony, revelation, commentary, authority, observation, experiment, demonstration, jurisprudence, tradition, debate, or practical efficacy. Do not assume these standards were uniform within a society or static across time. Preserve the distinction between (a) what a text asserts, (b) what its author/community appears to regard as warranted, and (c) what later communities accepted or rejected.

Historical scope: 600 BCE through the present. The target is the broadest recoverable textual record across document families and traditions, not only scholarly indexes. Each source has different historical coverage; missing records, ancient works, manuscripts, oral knowledge, non-indexed regional scholarship, and pre-modern knowledge traditions must be explicitly described rather than treated as absent. Metadata, catalogue descriptions, transcriptions, and full text are distinct evidence layers. Full-text analysis is restricted to legally accessible material and its license terms. Current-year records are reported separately because indexing is incomplete.

Include research articles, reviews, proceedings, books/chapters, and other scholarly work types when identifiable. Keep document types stratified. Exclude or separately flag non-scholarly records, duplicate manifestations, retracted works, corrections, editorials, and records with insufficient metadata. Do not silently discard low-quality studies from descriptive corpus counts; flag quality separately.

## 4. Search and sampling
Record the exact API endpoint, filters, sort, date/time, cursor, page size, API version, and total/returned counts. Pilot sampling must be stratified across OpenAlex top-level domains, document types, languages, and the entire historical timeline. A simple first-N sample is not representative. Full-scale collection should use year/period and domain partitions, documented cursor pagination, checkpointing, retries, and immutable snapshots. Historical periods should be defined with discipline-sensitive boundaries rather than one universal periodization.

## 5. Concept operationalization
Report at least: (a) source-provided topics, (b) author keywords, and (c) extracted phrases as separate concept families. Normalize case, Unicode, punctuation, and obvious morphological variants. Merge synonyms only through a versioned, reviewable mapping. Preserve broader/narrower and related-concept relations separately. Report document frequency (distinct works), not only raw term frequency.

## 6. Bibliometric measures
Document frequency, corpus prevalence, year-normalized trends, citation counts with age/field caveats, co-occurrence, network centrality, and community structure. Do not collapse these into one unvalidated importance score. Normalize for discipline, year, document type, and database coverage when making comparisons.

## 7. Claim extraction
A claim is an atomic, assessable proposition. Store verbatim span, page/section when available, source work ID, extraction method/model/version, claim type, polarity, population, context, variables, and uncertainty. Distinguish author conclusions from background citations and hypotheses. Require human review for high-impact or low-confidence claims.

## 8. Evidence assessment
Classify evidence as supporting, contradicting, mixed, null/inconclusive, or not directly testing the claim. Extract design, sample, measures, effect estimate, uncertainty, preregistration where available, limitations, and risk-of-bias assessment. Use design-appropriate tools; GRADE is not universal across all disciplines. Track retractions, corrections, and overlapping cohorts.

## 9. Synthesis rules
Meta-analysis only when question, estimand, population, intervention/exposure, comparator, outcome, and design are sufficiently compatible. Prefer random-effects models where between-study heterogeneity is substantively plausible; report heterogeneity and sensitivity analyses. Do not average p-values or vote-count significant vs non-significant results. For non-comparable work use structured narrative, thematic, realist, or theory synthesis. Keep disciplinary and contextual moderators visible.

## 10. Validation
Create gold-standard human-annotated samples for concept extraction, synonym decisions, claim extraction, evidence direction, and effect extraction. Report precision/recall/F1 and inter-rater agreement. Double-review a sample and adjudicate disagreements. Preserve audit trails.

## 11. Bias and limitations
Document database coverage, language bias, publication bias, citation bias, missing abstracts/full text, survivorship bias, field-specific conventions, temporal lag, archival survival, cataloguing bias, colonial/Eurocentric indexing bias, and the uneven transition from manuscript/print to digital publishing. High frequency is not truth; high citation is not quality; absence from the corpus is not evidence of absence.

## 12. Reproducibility
Version protocol, query, code, ontology, models, prompts, data snapshot, and run manifest. Store checksums and retrieval dates. Respect API terms, copyright, and full-text licenses. Never redistribute restricted full text.

## 13. Operational historical collection
The OpenAlex collector discovers available `publication_year` buckets through the API rather than hard-coding a start year. It stores one cursor checkpoint per year and appends immutable normalized records to a year-specific JSONL partition. Each run is bounded by a page budget; reruns resume from saved cursors. DOI is the preferred deduplication key, with OpenAlex work ID as fallback. The observed bucket range must be reported as source coverage, never as the beginning of human knowledge. In the first live discovery, OpenAlex returned buckets from 1800 through 2027; pre-1800 coverage must therefore be pursued through other bibliographic, archival, manuscript, library, and historical-text sources. Current/future-year records require temporal validation because indexing dates and publication dates may differ.


## Historical works and document types

The corpus target is pre-Common Era to present and includes books as well as articles. Preserve the source's original work type, title, language (when available), date expression, edition/translation relations, and identifiers. A book, a chapter, a review of a book, and a later edition are distinct bibliographic objects unless a reviewed relationship says otherwise. BCE dates and uncertain historical dates must be represented as intervals or source-native date expressions; year zero must not be introduced. Coverage reports must separate indexed metadata from full text and must state gaps by era, region, language, source, and work type.

## Claim/evidence triage

The claim queue extracts candidate sentences from abstracts only and stores exact offsets. Cue-based type labels are hypotheses for review, not validated semantic classifications. No proposition equivalence, support/contradiction, evidence certainty, risk-of-bias, or study-design label is assigned automatically. Human reviewers must verify the full source and context. Review methodology must be selected by discipline and study design; no universal score is applied across all fields.


## 14. Annual coverage and historical reception

Maintain a year-by-year coverage matrix for every signed year from -600 through the current year. Each year reports distinct works, editions/manifestations, source families, languages, document families, date precision, and whether the 20-record minimum target has been met. The 50-record figure is a stretch target, not a hard cap. Sparse or undocumented years remain explicit gaps. Date ranges spanning several years are not counted as exact-year records unless a source provides a defensible year-specific event/date.

Each record should preserve separate fields for textual assertion, authorial warrant (if recoverable), contemporary reception, later reception, community/region, and evidence supporting those reception descriptions. `historical_reception_status` is descriptive, not a truth label. Do not collapse the beliefs or standards of proof of different communities into one supposedly universal contemporary consensus. The system does not perform modern scientific fact-checking as an inclusion gate; it does preserve provenance, date uncertainty, conflicting accounts, and source criticism needed to understand the historical record.

## 15. Source expansion strategy

Use a federated source strategy rather than relying on a single global catalogue. Combine cross-disciplinary scholarly indexes, national and university library catalogues, manuscript repositories, newspaper archives, epigraphic/papyrological corpora, religious-text collections, regional bibliographies, historical newspapers, archival finding aids, and open digital humanities projects. Maintain a source registry with geographical, linguistic, chronological, document-type, rights, and known-exclusion fields. Respect copyright, privacy, cultural protocols, API terms, and repository access restrictions; broad inclusion in the catalogue does not imply permission to redistribute full text.

## Historical reception is not modern truth adjudication

Record the propositions a text advances, the warrants it invokes, and the reception documented for each relevant community, region, and period. Reception labels must be supported by evidence such as commentary, teaching, institutional endorsement, circulation, polemic, legal enforcement, or documented practice. A text's survival alone is not evidence that it was accepted. If reception is not evidenced, use `unknown`. Different communities and periods may have conflicting reception records. Religious, mythic, philosophical, legal, scientific, literary, and administrative texts are included under the same provenance and contextualization rules; their inclusion does not imply endorsement or rejection.

Annual coverage reports must keep publication, composition, first-attestation, manuscript-witness, edition, translation, issue, and archival-registration dates in separate matrices. Uncertain date intervals are counted as intervals, not assigned to a single year.


## 16. Multilingual collection and Persian translation

The initial language scope includes Ancient and Modern Greek; Latin (Roman textual tradition); Avestan and Middle Persian/Pahlavi plus Old and New Persian; Chinese (Classical/Literary/modern); English; German; French; and Arabic. “Zoroastrian” is a religious tradition, not a language: classify each text by its actual language and script, and record its religious/cultural tradition separately. Preserve historical stages, dialects, scripts, transliteration, and language uncertainty rather than collapsing them into modern language labels.

Persian (`fa`) is the initial translation target. Keep the original-language record immutable and link a separate translation manifestation to it. Translate only text actually available and legally accessible; metadata-only records are not translation candidates. Retain source text, translated text, method/model or human translator, review state, terminology notes, difficult or damaged spans, and provenance. Machine output must be labelled unreviewed until checked by a qualified reviewer, especially for historical, religious, philosophical, scientific, and legal terminology. No translation service is currently assumed or silently invoked.

Coverage reports must show records by original language, historical language stage, script where known, and translation status. Missing language metadata is unknown, not evidence that a source is monolingual or irrelevant.

## Full-text access triage

Full-text retrieval is a separate stage from bibliographic ingestion. Each candidate must retain the exact edition, source URL, item-level rights statement, jurisdiction where relevant, and access method. `audit-full-text-access` is a conservative metadata triage only; it does not establish legal status or fetch text. Unknown rights remain unknown. No full text may be redistributed or translated at scale until access and applicable reuse permissions are checked.

## 17. Global religious-tradition coverage (including minor and local traditions)

Religious-history coverage must not be restricted to traditions conventionally called world religions. Discover and document major and minor traditions; local, household, village, ethnic, Indigenous, diasporic, regional, and place-based traditions; ancient and extinct traditions; revived and reconstructed traditions; new religious movements; denominations, schools, lineages, reform movements, esoteric currents, ritual complexes, and syncretic formations. Include oral and performative traditions when they are documented through community-authorized records, fieldwork, archival evidence, material culture, inscriptions, or other traceable witnesses. Include traditions with small populations or no centralized institution.

The seed ontology in `data/reference/religious_tradition_ontology_seed.json` is a discovery aid, not a complete census, final taxonomy, or proof that every listed label describes one bounded religion. Categories may overlap. Preserve community self-designations (emic terms), historical and outsider labels (etic terms), local names, language/script, region, temporal variation, internal diversity, and contested classifications. Do not collapse distinct peoples or practices into a single pan-ethnic religion merely for convenience. Distinguish religion, denomination, school, movement, cult, ritual complex, worldview, and practice where sources permit; leave the classification open when they do not.

For every tradition record, seek primary and secondary sources, provenance, dates, community/people, region, languages, continuity status, relationships to other traditions, and evidence for the identification. Record suppression, colonial renaming, forced conversion, diaspora, revival, and scholarly disagreement as contextual facts when documented. Respect Indigenous data sovereignty, sacred/restricted knowledge, community protocols, and limits on reproducing ritual or esoteric material. Public discoverability does not imply permission to reproduce or disclose restricted knowledge. A name in a seed list is only a search lead; it must not be converted into an asserted historical group without evidence.

Coverage audits should stratify religious materials by region, language, period, source type, community scale, continuity status, and evidence level. Report gaps explicitly; do not claim that a finite seed list exhausts the world's religious history.

## 18. Calendar-aware historical dating

Preserve every source-native date expression and identify its calendar system when possible. Distinguish Julian, Gregorian, Islamic Hijri, Hebrew, Persian Solar Hijri, Iranian/Zoroastrian, Saka, Buddhist, Chinese regnal/sexagenary, Japanese era, Ethiopian, Coptic, Indian national, Maya Long Count, and other local or regnal systems as separate calendar identifiers. Do not assume an unlabelled date is Gregorian unless the source/catalogue convention supports that assumption. An unqualified year remains calendar-unknown and must not populate normalized Gregorian bounds.

Never convert a non-Gregorian date with a fixed offset or silently reinterpret its year as a Gregorian year. Store native calendar year/date components separately from normalized Gregorian intervals. A conversion requires a documented calendar algorithm/library, explicit assumptions (including observational vs tabular lunar calendar where relevant), precision, provenance, and uncertainty. If conversion cannot be verified, retain the native date and leave Gregorian bounds null. Julian and Gregorian dates must remain distinguishable; do not silently apply a proleptic calendar.

Keep historical signed years (BCE negative, CE positive, no year zero) distinct from astronomical year numbering (1 BCE = astronomical year 0). Preserve composition, first attestation, manuscript witness, edition, translation, issue/publication, and archival-registration dates independently. Unknown calendar, regnal era, or epoch remains unknown rather than guessed.

## 19. Comparative religious-history subsystem

The relational subsystem is implemented in `src/gke/religious_history.py`. It separates entities (traditions, branches, movements, communities, institutions, places, texts, ritual complexes, people, events, concepts and source collections), events, many-to-many relations, sources, evidence and reception records. Relationships are not forced into a single family tree. Every identity classification and relation requires source provenance; `unknown`, `proposed` and `contested` are valid states.

The first imported external dataset is the official Database of Religious History (DRH) Standard Cross-Cultural Sample of Religion, version 1 (SCCSR v1), downloaded from Zenodo record 12572187 under CC BY 4.0. The upstream project states that this release is based on a database backup from 2024-06-23. It is a scholarly, expert-curated sample, not a complete census; the upstream project explicitly warns of uneven time/space coverage. Preserve the entry's own data source, poll, expert, editor, tags, region, temporal scope, answer notes, and multiple answers. Do not turn an entry's year range into a religion's origin date. Conflicting answers may reflect genuine scholarly disagreement, different experts, poll versions, regions, periods, or population branches; do not collapse them.

`religious_temporal_scopes.jsonl` is a timeline index of the intervals assigned to entries by the upstream database. It is not an event chronology. Events such as emergence, reform, schism, migration, conversion, suppression or revival must be separately sourced and represented only when evidence identifies the event and its date basis. No event is inferred from an entity's temporal range.

The SCCSR v1 import is available with `PYTHONPATH=src python3 -m gke.cli ingest-drh-sccsr`; its coverage report is generated by `PYTHONPATH=src python3 -m gke.cli audit-religious-history`. The source archive is retained under `data/raw/religious_history/` with its upstream attribution and license. Cite the DRH database and Slingerland, Monroe & Muthukrishna (2023), “The Database of Religious History (DRH): ontology, coding strategies and the future of cultural evolutionary analyses,” *Religion, Brain & Behavior* 14(2): 131–160, DOI 10.1080/2153599X.2023.2200825.

## 20. Local multi-model review (no API keys)

The Box workspace now has a local Ollama runtime and four locally downloaded instruction models: `qwen3:0.6b`, `gemma3:1b`, `llama3.2:1b`, and `smollm2:1.7b`. They run sequentially against the local endpoint `127.0.0.1:11434`; no model-provider API key or external inference account is used. Model weights are stored outside the Git project under `/workspace/gke-tools/models` and are not committed. The Ollama runtime is also stored outside the project. The service is CPU-only in this Box session; performance and output quality are limited by small model sizes and available RAM.

The ensemble is an advisory extraction layer, not a vote that establishes historical truth. Its output is saved to `reports/local_model_ensemble_pilot.json`. A conservative gate rejects event candidates unless the model uses an allowed historical event type and provides an exact supporting quotation found in the source description; it rejects relations unless their type is in the controlled relation vocabulary and their supporting quotation is found in the description. Survey answers such as Yes/No are not events. Model outputs are never written directly into verified `religious_events.jsonl` or `religious_relations.jsonl`.

The first pilot used one DRH record (Late Shang Religion) and eight sampled expert answers. All four models executed successfully. The conservative gate accepted zero event candidates and zero relation candidates. This is a successful safety/grounding result, not a failure to find history: the sampled source material did not provide a description-grounded event narrative or relation meeting the strict rule. The model audit also found malformed JSON from one small model and unsupported event/relation types from others. Preserve those diagnostics; do not loosen the filter to force outputs.

To run again: start the local Ollama server with the configured model directory and run `PYTHONPATH=src python3 -m gke.cli run-local-model-pilot`. Local models are optional reviewers; source provenance, human review and independent evidence remain mandatory. Before redistributing model weights or outputs, review each model's current license and terms; Ollama's local execution does not make every model license identical.

## 21. Acceptance and use instead of a universal scientific-accuracy score

The project does not assign a universal numerical “scientific accuracy” score to theories, texts, concepts, or models. It measures historically and socially observable reception and use, with the unit of analysis explicitly stated (community, institution, discipline, region, and period). Acceptance/use indicators include scholarly citation, teaching and curriculum inclusion, institutional adoption, professional practice, clinical use where relevant, technology implementation, policy/law/standards, independent replication or extension, documented community practice, and commercial adoption. Each indicator requires dated, attributable evidence and a named adopting group or institution. Record scope, intensity, duration, counterevidence, and whether uptake is contested. A citation is not proof of endorsement; mention in a curriculum is not proof of current practice; commercial use is not proof of effectiveness. Missing evidence is `unknown`, not rejection or non-use.

Acceptance is not truth. A theory may be widely used and later superseded; a minority idea may be poorly represented in catalogues; use may be coercive, ritual, instrumental, or critical rather than endorsement. Preserve positive, negative, mixed, contested, and changing reception separately. Do not rank all disciplines using raw citation totals. Where available, normalize indicators by discipline, publication year, document type, language, and database coverage.

The initial cross-disciplinary discovery vocabulary is `data/reference/discipline_keyword_taxonomy.json`. It includes 20 broad scientific, professional, humanities, and interdisciplinary domains with English and Persian seed keywords. It is intentionally extensible, not exhaustive. Keyword matches classify discovery candidates only; ambiguous and interdisciplinary records may map to multiple domains. Original source topics and keywords remain immutable. Run `PYTHONPATH=src python3 -m gke.cli analyze-discipline-keywords` to produce `reports/discipline_keyword_coverage.json` and `data/processed/discipline_keyword_coverage.csv`. The evidence register `data/processed/acceptance_use_evidence.jsonl` is initialized separately; it must be populated only with traceable adoption evidence, never inferred from keyword counts.

## Global concept co-occurrence network

The `concept-network` command exports a configurable top-K graph from the current unified corpus. Node ranking uses source-balanced prevalence (sum of source-specific concept prevalence) to reduce domination by a single large catalogue; raw document frequency and source coverage remain visible. Edges mean only that two source-provided topic/keyword labels occur in the same corpus record. They are not proof, causation, entailment, citation, acceptance, or refutation. Exports are JSON, Mermaid, GraphML, and CSV. The Mermaid rendering is capped to the first 250 ranked edges for legibility; JSON/GraphML/CSV retain the configured edge set. This network is bounded by the indexed corpus and metadata availability, not a complete map of human knowledge.
