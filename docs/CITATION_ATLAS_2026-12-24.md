# Persian interface and scholarly citation atlas

## User-facing changes

- Persian (`fa`) is the default interface language, with right-to-left layout. The persisted language preference uses a versioned key so a stale English preference from an older UI does not override the new default.
- Graph labels, node summaries, inspection metrics, comparison labels, and guidance use the localization layer. Technical identifiers and scholarly vocabulary such as DOI, PDF, API, Crossref, OpenAlex, BibTeX, RIS and PageRank remain in their conventional form.
- The global search first checks the currently loaded concept graph and historical records. If no local match is found, it opens the scholarly search atlas with the entered query.

## Citation atlas workflow

1. Search for a paper by title, author, subject, or DOI. Search queries are sent to the public Crossref and OpenAlex APIs; no user API key is required.
2. Inspect the title, author list, publication date, venue and DOI in the result list. Select the matching work to build its reference map.
3. The root node represents the selected work. Connected nodes represent references that the metadata provider has associated with that work. OpenAlex `referenced_works` are batch-resolved to their bibliographic records. Crossref deposited references are also supported; references without a resolved record remain visible as raw/unmatched references rather than being silently dropped.
4. Selecting a reference opens its available author, publication date, journal/publisher, type, subject tags, abstract, DOI and access routes. A PDF link is displayed only when a provider reports a PDF URL. A DOI landing page is not presented as a guaranteed PDF.
5. The map is a metadata navigation aid. A citation does not imply endorsement, agreement, scientific validity, causality or historical influence. Reference coverage depends on the records deposited by the provider/publisher; a missing reference list does not prove that the paper has no references.

## Local file import

- PDF files are parsed in the browser with the vendored PDF.js 6.5.438 library. The parser examines the document metadata and text from the opening pages to identify a DOI or plausible title. Large PDFs are capped at 50 MB and page reading is limited to the opening 12 pages.
- The PDF bytes are not sent to GKE or uploaded to this project. The extracted DOI or title is used to search Crossref/OpenAlex. The selected local PDF remains available as a browser-local `blob:` link during that session.
- BibTeX, RIS, JSON and text records are read locally and used to extract an identifier or title. CSV is not currently supported.
- If a DOI/title cannot be extracted confidently, the app asks the user to enter a title or DOI instead of launching a guessed search.

## Data sources and limitations

- Crossref: deposited bibliographic metadata, including a reference list when present, DOI, authors, publication dates, venue, subjects and publisher-declared links.
- OpenAlex: scholarly work metadata, authorships, topics/keywords, abstract inverted index, cited-by count, referenced-work IDs and available open-access locations.
- Providers can disagree, omit fields, or link different manifestations (for example an arXiv preprint and a publisher version). Users should compare title, authors, venue, date and DOI before treating records as the same work.
- Search result order is a relevance heuristic, not a peer-review or quality ranking. The user must select the correct result.
- Open-access status and a reported PDF URL are metadata claims; access may still depend on the host. The app does not bypass paywalls or access controls.
- The source list is bounded to 60 references per map in the current interface. The total deposited count is shown separately when larger.

## Implementation and QA

- `web/atlas.js`: Crossref/OpenAlex query, DOI resolution, reference map, detail panel, local file import.
- `web/vendor/pdfjs/`: the PDF.js 6.5.438 module and worker, gzip-compressed and stored as Base64 parts, plus its license. The parts are reconstructed locally with `DecompressionStream` and imported through Blob URLs.
- `web/i18n.js`: Persian default, language persistence, bilingual translation map and preservation of DOI/URL/code fragments.
- `web/app.js`: global-search fallback and dynamic graph label localization.
- `scripts/sync_workspace_assets.py`: mirrors all web assets into Android WebView assets.
- Automated tests verify the atlas, provider routes, PDF.js presence, language asset parity and Android CI configuration. These tests do not replace a real device test or a content-by-content review of every UI string.
