# Historical source expansion register

This is a source-discovery and integration register, not a claim that every listed repository is already connected or exhaustively harvested. Each connector must record query, retrieval time, native identifier, record level, date expression and basis, language, rights statement, and source URL/shelfmark.

| Source | Primary contribution | Integration status | Main caveat |
|---|---|---|---|
| OpenAlex | Cross-disciplinary scholarly metadata | Connected | Indexed scholarly literature, not a world bibliography |
| Crossref | DOI and publication metadata | Connected | Member deposits and retrospective coverage vary |
| Open Library / dumps | Work and edition catalogue records | Connected/importer available | Work/edition links need entity resolution |
| Internet Archive | Digitized items and serial metadata | Connected | Digital item dates are not composition dates |
| Library of Congress JSON / MARC | Collection and bibliographic records | Connected/importer available | MARC snapshot is not the complete current catalogue |
| Europeana | Aggregated books, manuscripts, newspapers and cultural objects | Excluded from active pipeline by user direction | Requires API key for the relevant API; not part of no-key collection plan |
| Chronicling America | Historic US newspaper page metadata | Public API connector implemented | Digitized subset; page-level date only; no full-text harvesting by this connector |
| Papyri.info APIS | Documentary papyri and related artefacts | Registered; connector pending | Object date and text composition date differ; unpublished metadata can be sparse |
| Papyri.info DCLP | Literary and sub-literary papyri | Public GitHub tree connector implemented; metadata path index + bounded EpiDoc XML sampling | Fragmentary corpus; only a minority of records contain transcriptions; object date differs from composition date |
| Scaife ATLAS | Greek/Latin and selected other-language CTS texts | Public CTS hierarchy metadata connector implemented; resumable group/work/edition indexing | No bulk text download; composition dates and edition rights require independent review |
| Perseus canonical Greek/Latin | Greek and Latin canonical CTS repositories | GitHub XML path index + bounded CTS header extraction implemented | XML text bodies are not imported; project warns component rights may vary despite repository CC BY-SA 4.0 |
| OpenITI | Premodern Islamicate texts, predominantly Arabic with a smaller Persian component | GitHub metadata-sidecar path index + bounded YAML inspection implemented | API tree response is truncated; no blanket license assumed; full text not imported |

## Integration queue

1. Europeana is intentionally excluded. Do not request, configure, or depend on its API key.
2. Chronicling America page-level metadata ingestion is implemented through the public loc.gov collection API. Full-text OCR ingestion is not yet implemented.
3. Expand no-key sources first: Crossref REST, Library of Congress JSON/MARC open data, Open Library public search and dumps, Internet Archive public metadata, arXiv export API, PubMed/PMC public services, Project Gutenberg catalogues/texts, and public OAI-PMH institutional repositories. Confirm each endpoint and rate limit before bulk ingestion.
4. DCLP: public `papyri/idp.data` GitHub repository documents CC BY 3.0; the connector indexes DCLP XML paths and samples a bounded number of XML records. Preserve papyrus/witness identity separately from the work represented on it; retain attribution. APIS remains pending a separately verified bulk interface.
5. Scaife ATLAS: connector indexes public CTS group/work/edition hierarchy and records text/XML endpoint references without bulk downloading text. Do not infer composition dates from catalogue hierarchy; verify edition-level reuse rights before text retrieval.
5. Add region- and language-specific national library catalogues, manuscript catalogues, newspaper archives, epigraphic corpora, legal-document repositories, and religious-text repositories as separately documented connectors.
6. Add community-governed and Indigenous knowledge collections only under their stated access, attribution, consent, and cultural-protocol requirements.

## Acceptance criteria for a connector

- Source-specific terms and access permissions recorded before bulk harvesting.
- Stable source-native IDs and raw provenance retained.
- Works, editions, translations, issues, manuscripts, fragments, and digital surrogates represented as distinct record levels.
- Original date expression and calendar retained; composition, first attestation, witness, edition, translation, issue, and archival dates remain separate.
- Rights metadata retained per item; metadata presence is not treated as permission to redistribute full text.
- Incremental/resumable ingestion, rate limiting, deduplication, and tests for date/identity edge cases.

## Official source documentation

- Library of Congress API documentation: https://www.loc.gov/apis/json-and-yaml/ (public, no API key; rate limits apply).
- OpenAlex data access: https://openalex.org/ (open metadata; current API usage tiers may require an account/key, so prefer public website or bulk snapshot for strict no-key workflows).
- Crossref REST API: https://www.crossref.org/documentation/retrieve-metadata/rest-api/ (public metadata API).
- arXiv API: https://info.arxiv.org/help/api/index.html (public export API).
- PubMed E-utilities: https://www.ncbi.nlm.nih.gov/books/NBK25501/ (public basic access; key optional for higher throughput).
- Project Gutenberg: https://www.gutenberg.org/ (public catalogue and eligible downloadable texts; observe robot and rights guidance).
- Papyri.info APIS documentation: https://papyri.info/docs/apis.
- Papyri.info Digital Corpus of Literary Papyri: https://papyri.info/docs/dclp.

These documentation pages describe source scope and access pathways; they do not grant blanket rights to redistribute source full text.


## Implemented commands

- `PYTHONPATH=src python3 -m gke.cli ingest-chronicling-america --query "*" --max-pages 1 --rows 25`
- `PYTHONPATH=src python3 -m gke.cli run-broad-source-pilot` runs a small public LOC query only; Europeana is excluded.

## Full-text access and rights triage

The `audit-full-text-access` command creates `data/processed/full_text_access_queue.jsonl` and `reports/full_text_access_audit.json`. It classifies only metadata already present in the unified corpus into open-license/public-domain candidates, links with unknown rights, restricted/closed statements, abstract-only metadata, or no full-text evidence. It does not download text and never treats a landing-page URL as proof of full-text availability. Item-level rights, edition/jurisdiction, and actual text availability must be checked before any retrieval or translation. The first run on the current 1,949-record corpus found 1,949 links with unknown rights and zero independently verified full texts; this reflects sparse rights metadata, not proof that all records are closed.


## Project Gutenberg catalogue connector

The official weekly CSV catalogue is now ingested by `ingest-project-gutenberg`. It uses the machine-readable catalogue recommended by Project Gutenberg rather than crawling the website. The `Issued` field is recorded strictly as the digital edition release date; it is not treated as original composition or print date. The connector imports metadata only and does not assume that every item is public domain in every jurisdiction. The first full catalogue run imported 78,572 textual ebook records. Official documentation: https://www.gutenberg.org/ebooks/offline_catalogs.html.

Papyri.info APIS remains pending a verified bulk interface. DCLP is now indexed from the public `papyri/idp.data` GitHub repository, whose project documentation states CC BY 3.0; the connector samples XML rather than claiming all 14k+ records have been fully parsed. See https://github.com/papyri/idp.data and https://www.papyri.info/docs/dclp. Scaife ATLAS hierarchy metadata is collected from https://atlas.perseus.tufts.edu/library/; text endpoints are recorded but not bulk downloaded.


## Implemented classical-text connectors

- `PYTHONPATH=src python3 -m gke.cli ingest-scaife-atlas --max-groups 30 --max-works 250`
- `PYTHONPATH=src python3 -m gke.cli ingest-papyri-dclp --max-xml-downloads 300`

Both commands are resumable. Scaife records CTS group, work and edition identities and text/XML endpoint URLs; it does not download text or assume reuse rights. DCLP indexes the repository XML paths and inspects a bounded, resumable sample for titles, dates, languages and transcription indicators. Missing dates remain unknown. The DCLP repository documentation states CC BY 3.0; attribution and source provenance are retained.


## Perseus canonical repository connector

Run `PYTHONPATH=src python3 -m gke.cli ingest-perseus-canonical --max-header-fetches 400`. The connector indexes XML paths from the official `PerseusDL/canonical-greekLit` and `canonical-latinLit` repositories, records language and repository license, and samples CTS container headers for titles and references. It does not ingest the text bodies. Repository-level CC BY-SA 4.0 is retained with the project warning that rights may vary by component.


## OpenITI metadata connector

Run `PYTHONPATH=src python3 -m gke.cli ingest-openiti-metadata --max-yaml-fetches 300`. This indexes YAML sidecar paths returned by the public OpenITI release repository tree and samples a bounded number for structured metadata. The GitHub tree endpoint reports truncation, so the result is explicitly partial. The README describes a predominantly Arabic corpus and a smaller Persian component; it does not establish a blanket license for every item. No text bodies are downloaded.


## Database of Religious History (DRH) import

The official SCCSR v1 data dump is imported from https://zenodo.org/records/12572187 under CC BY 4.0. The import preserves group/place/text entries, source dataset attribution, poll version, expert/editor attribution, region metadata, hierarchical tags and individual expert answers. The v1 upstream snapshot is dated 2024-06-23. It is not a complete census and has known temporal/geographic biases. The importer does not scrape the live DRH site. See `reports/drh_sccsr_ingest.json` and `reports/religious_history_coverage.json`.


## Cultural heritage and philosophy reference sources (historical-presence extension)

- UNESCO Intangible Cultural Heritage List / DataHub dataset `ich001` is ingested through its public Explore API. The current import contains 903 records. Dataset-level license is declared as CC BY-SA 4.0. The `inscription_year` is modeled only as a modern inscription/safeguarding event; it is never used as the tradition's origin, first attestation, or historical-presence start. Media rights remain item-specific. Official dataset: https://data.unesco.org/explore/dataset/ich001/; open-data description: https://ich.unesco.org/en/open-access-to-dive-data-01218.
- Stanford Encyclopedia of Philosophy (SEP) and Internet Encyclopedia of Philosophy (IEP) are registered as scholarly reference sources for curated philosophy research. Neither article publication dates nor revision dates are treated as the historical dates of a school or idea. No bulk article text is imported; SEP distribution rights are limited and IEP free access is not assumed to grant republication rights. SEP: https://plato.stanford.edu/about.html; IEP: https://iep.utm.edu/home/about/.
- Machine-readable source and date-type register: `data/reference/historical_presence_sources.json`.
- Commands: `PYTHONPATH=src python3 -m gke.cli ingest-unesco-ich` and `PYTHONPATH=src python3 -m gke.cli build-historical-presence`.
- The dashboard distinguishes source-reported temporal intervals (bars) from modern UNESCO inscription events (points). Temporal-density bins count intervals and inscription events separately.


## Mobile dashboard delivery

The historical-presence dashboard is now available through the authenticated mobile API at `/api/historical-presence/dashboard`. The Box cloud agent transfers the static HTML in bounded chunks to the Cloudflare D1 `historical_dashboard_chunks` table; the Worker verifies chunk completeness and serves the assembled HTML with a restrictive Content-Security-Policy. The Android 1.2.0 app displays it in an isolated WebView (file/content access disabled; mixed content blocked). Agent-side SHA-256 verification checks the served bytes against the local dashboard before reporting synchronization success. This route serves the generated dashboard only; it does not expose full-text source articles.
