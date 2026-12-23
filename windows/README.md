# GKE Windows Native Application 1.8.0

**Standalone native Win32 application.** The Windows client does not open a browser, WebView, local web server, HTML, CSS or JavaScript workspace.

## User workflow

The interface is organized around a first-time user's tasks:

1. **Overview** — explains where to begin and shows the current project status.
2. **Bring in data** — import a file or enter a source manually.
3. **Explore** — inspect the bundled knowledge graph, historical atlas, source coverage and evidence-review status.
4. **Review project records** — search imported records, inspect their metadata and remove records with confirmation.
5. **Save and exchange** — save a portable GKE project, recover autosaved work and export to formats used by spreadsheets and reference managers.
6. **Configure** — set the startup page, autosave, close confirmation, graph size and default export folder.

The persistent native toolbar includes New, Open, Save, Import, Export, Settings and Help. Keyboard shortcuts: Ctrl+N, Ctrl+O, Ctrl+S, Ctrl+I, Ctrl+E and F1. Files may also be dropped onto the main window.

## Project knowledge graph

The separate Project Knowledge Graph page rebuilds from imported/manual records on explicit user action. It runs on a background thread, rejects stale results if the project changes mid-build, and shows record-level evidence links in the inspector.

- Source-provided topics/keywords and phrases from titles/abstracts are labeled separately.
- Text phrases are candidates, promoted only after appearing in at least two project records.
- A small reviewed multilingual alias map covers selected concepts; unreviewed synonyms remain distinct.
- Nodes report record frequency, source-keyword frequency and title/abstract candidate frequency separately.
- Edges report record-level co-occurrence, Jaccard and supporting record IDs.
- Exact normalized-label matches to the bundled snapshot are highlighted; project and snapshot frequencies are not pooled. The Python CLI uses the committed public dashboard snapshot when a local full report is absent; passing an explicit snapshot path disables that fallback.
- Project graph output supports CSV, TSV, JSON and JSONL with provenance.

The native phrase miner considers at most 32 source keywords and 32 text-derived phrase candidates per record. A rebuild accepts at most 50,000 project records and is limited to 500 nodes / 10,000 edges. This is a transparent discovery graph, not an evidence-synthesis engine or reviewed multilingual ontology.

## Data input

Supported file imports:
- CSV and TSV — first row must contain column headers; English and Persian title/author/year aliases are accepted.
- JSON — a single record, array of records, or common object wrappers with nested records.
- JSONL / NDJSON — one JSON record per line.
- RIS and BibTeX — bibliographic interchange formats.
- TXT — each non-empty line becomes a note/title record.

The app previews the number of records recognized before import, reports added/duplicate/untitled rows, and uses DOI or normalized title+year as heuristic duplicate keys. The duplicate check is not a guarantee of bibliographic identity resolution. Maximum input file size is 200 MB.

A manual source-entry form is also provided. Title is required; authors, year, source type, DOI, URL and abstract/notes are optional.

## Project records and save

Imported records are browsable on the **Project Records** page. Users can search title, authors, year, DOI, keywords and abstract; inspect the source and metadata; and delete a record with confirmation.

Projects use the portable .gkeproj format and contain imported/manual records. Project files do not contain personal model API keys or the GKE gateway token.

Saving options:
- Save / Save As / Open / New.
- Optional autosave after import and changes.
- An autosave recovery file in the user's AppData GKE folder.
- Startup recovery prompt when an autosave is newer than the last explicitly saved project.
- Explicit project saves use a temporary file followed by atomic replacement.

Personal settings and model/API tokens are stored separately in the user's AppData GKE settings file, encrypted using Windows DPAPI for the current Windows user.

## Export formats

The native Export action uses the current page:
- **Imported project records:** CSV, TSV, JSON, JSONL, RIS and BibTeX.
- **Bundled knowledge graph:** CSV, TSV, JSON with nodes and edges arrays, JSONL.
- **Project knowledge graph:** provenance-aware CSV, TSV, JSON and JSONL; record IDs supporting nodes and edges are retained.
- **Historical atlas:** CSV, TSV, JSON and JSONL.
- **Source coverage:** CSV, TSV, JSON and JSONL.
- **Evidence status:** CSV/TSV or a JSON summary.

CSV/TSV can be opened in spreadsheet applications such as Excel and LibreOffice Calc. RIS/BibTeX are for reference managers such as Zotero and EndNote. This release does not provide XLSX or PDF export.

## Important data distinction

The bundled graph, historical atlas and source/evidence summaries are snapshot datasets compiled into the executable.

Newly imported or manually entered records are stored in the user's project and can be searched/exported. The new **Project Knowledge Graph** page explicitly builds a separate network from the current project's records. It uses source-provided keywords as metadata and title/abstract phrases as discovery candidates, keeps these evidence classes distinct, and attaches supporting record IDs to every node and co-occurrence edge. Rebuild runs on a background worker and stale results are discarded when the project changes during computation.

Exact normalized-label matches to the bundled graph are marked as snapshot matches. Project frequencies and bundled-snapshot frequencies remain separate; they are never added together. A matching label is not proof of full semantic equivalence. The original bundled graph, historical atlas and source/evidence summaries remain immutable snapshot datasets; the project graph does not overwrite them or recalculate historical/source coverage.

Text-derived phrases are candidates, not reviewed ontology entries. A graph edge means only that two metadata/candidate concepts occur in the same project record. It does not establish causality, proof, theoretical entailment, acceptance, refutation or historical influence. The graph is capped at 500 concepts and 10,000 edges; its phrase extraction is bounded per record.

An edge in the bundled graph indicates metadata co-occurrence in a corpus record. It does not establish causality, proof, theoretical entailment or historical influence. Source-reported historical dates are not automatically origins or uninterrupted continuity.

## Native UI and data

The executable embeds generated data tables for:
- 1,000 concept nodes and 1,125 metadata co-occurrence edges.
- 1,793 historical-presence records.
- Source counts, document-family counts, language counts, regional labels, taxonomy counts and 250-year density bins.
- Evidence-review summary metrics.

The UI uses Win32 controls and GDI. Native web/API networking uses WinINet. Model profiles/API keys use DPAPI encryption.

## AI provider connections

The AI model page supports multiple named profiles and a built-in prompt playground:
- OpenAI-compatible Chat Completions (including compatible providers and local endpoints such as Ollama/LM Studio).
- Anthropic Messages API.
- Google Gemini REST API.
- Custom endpoint URL, model identifier and per-provider API key.
- Test, save, select, edit, remove and send prompt.
- HTTP is accepted only for localhost / 127.0.0.1; remote endpoints must use HTTPS.

API calls may incur provider charges and are subject to the provider's rate limits, privacy and data-retention terms.

## GKE cloud analysis

The graph page accepts the GKE Worker API access token. The app submits a graph-analysis job, polls its status and downloads the latest graph JSON to the current user's Documents folder. This download does not automatically replace the snapshot compiled into this EXE.

Default gateway:

https://gke-mobile.gke-global-knowledge.workers.dev

## Compatibility and validation

- PE32 / x86; expected to run on 32-bit and 64-bit Windows.
- PE GUI subsystem baseline: Windows 7 (6.1).
- Designed for Windows 7 SP1 and later.
- Uses Win32, GDI, WinINet, DPAPI, Windows Common Controls and system Tahoma fonts.
- Windows 7 network access may require current servicing updates and TLS 1.2 enabled. A Windows 7 subsystem baseline does not guarantee that an unpatched Windows 7 installation can connect to current HTTPS endpoints.

The build runs static checks for PE architecture, GUI subsystem, version/manifest resources, libraries, browser-launch dependencies and source-level feature presence. **The executable has not been run on a physical Windows machine in this build environment.** Windows 7/10/11 runtime and end-to-end file-dialog behavior therefore remain to be verified on actual Windows installations.

## Build

From the repository root:

    bash scripts/build_windows_native.sh

The script rebuilds the dashboard report bundle, generates windows/gke_native_data.h, compiles the Win32 application and runs scripts/check_native_windows.py.

Output:

dist/GKE-Windows-v1.8.0.exe

## Source files

- GKE-Native.cpp — native UI, rendering, project management, import/export, project-level concept graph, DPAPI settings and native API requests.
- gke_native_data.h — generated data tables embedded in the EXE.
- gke-native.rc — executable version information and manifest resource.
- gke.manifest — Windows compatibility and Common Controls v6 manifest.
- scripts/generate_native_data.py — converts report snapshots into C++ arrays.
- scripts/build_windows_native.sh — reproducible native build.
- scripts/check_native_windows.py — static executable and source checks.
- GKE-Launcher.cpp — retained as the historical v1.4 browser-launcher source only; it is not compiled or used by v1.7.
