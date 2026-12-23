# Architecture

## Two coupled engines, not one blended score

### A. Knowledge Mapping
1. Source connectors: OpenAlex first; Crossref, Semantic Scholar, PubMed/Europe PMC as supplementary sources.
2. Ingestion and provenance: preserve source IDs, DOI, retrieval timestamp, query/filter, source payload, and license/access status.
3. Normalization: deduplicate works, normalize years/venues/authors, reconstruct abstracts, retain original fields.
4. Concept layer: source-provided topics/keywords plus extracted phrases; curated ontology with synonym, broader/narrower, and related-to relations kept distinct.
5. Analytics: document frequency, prevalence, yearly trend, citation indicators, co-occurrence, community detection, centrality.
6. Reporting: coverage statements, uncertainty, and corpus definition accompany every chart/table.

### B. Evidence Synthesis
1. Extract atomic claims with exact source span and document ID.
2. Normalize claim type (descriptive, associational, causal, mechanistic, theoretical, normative), population, context, exposure/intervention, comparator, outcome, and time horizon.
3. Link primary studies, reviews, replications, corrections, and retractions to avoid evidence duplication.
4. Extract outcomes and effect estimates with units, variance/CI, sample size, design, and analysis population.
5. Assess risk of bias using design-appropriate tools; use GRADE only where applicable.
6. Pool only comparable estimands; otherwise use structured narrative/thematic/theory synthesis.
7. Publish support, null, mixed, and contradicting evidence separately with provenance.

## Data stores
- Raw immutable JSONL snapshots for source responses.
- Relational store (PostgreSQL in production) for documents, authors, venues, claims, outcomes, and provenance.
- Vector index (pgvector) for candidate semantic retrieval, never as sole authority for ontology merges.
- Graph store (Neo4j or equivalent) for concept/document/claim/evidence relations.

## Core entities
Document, Author, Venue, Concept, ConceptRelation, DocumentConcept, Claim, ClaimMention, Study, Outcome, EffectEstimate, EvidenceAssessment, RetractionOrCorrection, SourceSnapshot, ReviewDecision.

## Production controls
Versioned queries, immutable raw data, deduplication logs, API rate limits, license checks, extraction model/version tracking, human-reviewed validation sets, and reproducible run manifests.

## Historical ingestion extension
`gke.history_ingest` implements a resumable OpenAlex ingestion layer. It discovers publication-year buckets, writes `data/raw/history_partitions/works_<year>.jsonl`, and stores per-year cursor state in `data/state/openalex_<year>.json`. `--max-pages` bounds work per invocation so long crawls can be resumed and monitored. The collector does not claim that the OpenAlex index spans the complete history of knowledge; older historical sources are a separate connector family.

## Multi-source normalization and initial knowledge analysis
`gke.crossref_ingest` provides cursor-based year partitions for Crossref metadata. `gke.corpus` builds a DOI-keyed canonical corpus while retaining source identifiers and source file/line provenance. DOI-less records remain source-specific to avoid false merges. `gke.knowledge_engine` computes descriptive concept frequency, yearly prevalence, co-occurrence, and a separate heuristic queue of claim-like abstract sentences. Claim candidates are explicitly unreviewed and cannot be treated as validated propositions or evidence synthesis.


## Historical catalogue ingestion

The catalogue layer supplements DOI registries with Open Library work and edition records (both Search API and monthly dump), Internet Archive digital-item records, Library of Congress digitized collection records, and a streaming MARCXML importer for LOC MDSConnect retrospective files. Each connector retains its source record ID, raw source location, native date expression, identifiers, language, creator, subject, and record level. A digital item, work, edition, and translation are not collapsed into one entity without explicit relationship evidence.

Date normalization uses signed historical years (BCE negative, CE positive; no year zero), plus interval and precision fields. Normalized dates remain marked as unverified source metadata. This supports BCE representation without pretending that a date parser can validate the dating of an ancient text or distinguish composition date from surviving manuscript/edition date.

Open Library dump records are parsed as separate work and edition entities. Their `edition_of` links are retained for a later FRBR-style entity-resolution stage; no automatic work/edition collapse is performed.

The date model distinguishes work creation/composition dates from first-publication, edition-publication, catalogue-item, and digital-archive-item dates. A later printed edition of an ancient work must not be represented as the composition date of the work.


## Source registry and coverage audit

`gke.coverage` maintains a documented registry for each connected source, including its intended scope, record types, temporal characteristics, access model, and known gaps. `gke audit-coverage` writes `reports/source_coverage_audit.json` with counts for the currently ingested corpus, document-family distribution, language codes, publication-year buckets, and per-source metadata completeness. This is a corpus observability report, not a completeness score or a proxy for the total amount of human knowledge. Publication years and catalogue dates remain distinct from composition dates; suspiciously early or late date values are flagged for validation rather than silently promoted to historical facts.

## Historical reception and date-basis coverage

`gke.historical_reception` validates the structure of community- and period-specific reception records. It requires evidence and a named reception community for any non-unknown status. Its validation is schema/provenance validation only; it does not adjudicate the truth of a text or infer reception from survival. Authorial warrants (observation, demonstration, experiment, testimony, revelation, authority, tradition, legal precedent, practical efficacy, and others) are represented as historical data.

`gke.coverage` reports separate annual matrices for publication year and each source-supplied historical date basis. Exact single-year dates can be assigned to a year; intervals remain interval counts and are not arbitrarily assigned. Counts are distinct canonical records within each date-basis/year cell. Annual targets remain collection goals, not quotas to be fabricated.

See `docs/HISTORICAL_SOURCE_EXPANSION.md` for source candidates and connector status. Europeana is excluded from the active pipeline by user direction. Papyri.info APIS/DCLP remain pending verification of public bulk access; they are not represented as already-ingested sources.
