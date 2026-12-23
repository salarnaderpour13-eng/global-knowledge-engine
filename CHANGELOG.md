## [1.8.0] - 2026-12-24

### Release
- Publish the current GKE workspace as version 1.8.0, including the explicit central-concept anchor and two-hop focus workflow.
- Add a version-matched native Windows executable, sanitized source archive, and SHA-256 checksums to the GitHub Release.
- Keep Web and Android workspace assets synchronized and advance the Android package version to 1.8.0.


### Added
- Semantic node colours for hubs, connector nodes, peripheral nodes and isolated nodes.
- Collision-aware graph labels with a zoom-sensitive label budget and stronger text contrast.
- Six preset graph layouts: force-directed, radial, circular, grid, hierarchical and concentric.
- Manual node positioning with device-local workspace persistence, explicit save and layout reset.
- A selected-node explanation panel based on available metadata, corpus frequency, source coverage and strongest co-occurrences; it clearly states when no sourced definition is available.
- A paired analysis view showing selected-node evidence beside a whole-network overview that updates with graph filters; separates corpus prevalence from structural centrality and reports strongest co-occurrences and visible network density.
- An explicit central-concept anchor, visually distinct from degree-based structural hubs; search establishes the anchor, and users can set the selected node as the centre.
- A two-hop neighbourhood focus mode with stronger visual emphasis for anchor-adjacent edges and weight-scaled edge thickness.
- Matching Web and Android graph workspace controls and styling.

### Research integrity
- Node colour represents network degree tiers, not a guessed scientific discipline or ontology category.
- Automatically generated node notes summarize corpus evidence and do not invent standalone definitions.

## [1.6.0] - 2026-12-23

### Added
- Local research notebook for saved concepts and per-concept private notes, with JSON import/export.
- Side-by-side comparison of two concepts using corpus measures, graph metrics and shared neighbours.
- Local weighted PageRank and local clustering coefficient metrics, explicitly labelled as descriptive graph structure.
- More minimal toolbar, compact inspector actions and a single research desk for personal workflow tools.

## [Unreleased] - 2026-12-23

### Added
- Limited offline demo entry without a GKE or AI-provider API key.
- Demo graph capped at 100 concepts and 250 links from the bundled snapshot; cloud graph jobs and external AI model requests are disabled in demo mode.
- Persistent demo-mode banner with a direct path to GKE connection settings.

# Changelog

Notable user-facing changes are recorded here. Dates use ISO 8601.

## Web and Android workspace 1.5.0 — 2026-12-23

### Added
- A 10-second unboxDevelopersClub startup splash with an animated loading indicator, followed by a GKE welcome and account-access screen.
- In-app guidance for creating or verifying a personal GKE gateway key, with a local-data-only entry option.
- English as the first-run interface language, a persistent English/Persian selector, and automatic LTR/RTL layout switching.
- A top toolbar with Save, Save as, Help and Donate actions.
- Graph exports to JPG, PDF and editable Canvas JSON containing node positions, links, filters and viewport state.
- Shared Web/Android UI assets and build-time parity checks.

### Changed
- Android companion app version advanced to 1.5.0 (version code 5).
- Workspace preferences can be saved locally or exported as a portable JSON file; API credentials are not included in workspace exports.

### Notes
- Donate is an informational, voluntary-support panel; it does not initiate payments.
- Cloud gateway access still uses the separate personal GKE key. AI-provider API keys remain configured in AI Models.

## 1.7.0 — 2026-12-23

### Added
- Project Knowledge Graph page in the native Windows application.
- Background graph rebuild from imported and manually entered project records.
- Separate provenance classes for source-provided keywords and text-derived title/abstract candidates.
- Supporting project record IDs on concept nodes and document-level co-occurrence edges.
- Exact normalized-label matching to the bundled graph snapshot without pooling project and snapshot frequencies.
- Project graph search, minimum edge-frequency filtering, node inspector and JSON/JSONL/CSV/TSV export.
- Stale-build revision guard: a result computed from an outdated project is not installed.
- Python project graph module and CLI export to JSON, CSV, GraphML and a publication-year timeline.
- GitHub Actions CI, tag-based Release workflow, issue templates, contribution/security guidance, source packaging and checksums.

### Changed
- Versioned Windows settings migrate old startup-page indices to the new navigation layout.
- Source archive excludes raw harvests, checkpoints, credentials, local configuration and compiled binaries.
- Native release builds from committed public snapshots when private/full research reports are intentionally absent from a clean checkout.

### Research integrity
- Text-derived phrases remain candidates rather than verified ontology entries.
- Co-occurrence remains descriptive and is not interpreted as causality, proof, acceptance or historical influence.
- Project and bundled snapshot frequency populations remain separate.

### Validation
- 60 Python unit tests passed in the release workspace.
- Native Windows PE/source static checks passed.
- The sanitized source archive was extracted into a clean temporary directory; its Windows executable build and 58-test suite both passed.
- The executable has not been runtime-tested on a physical Windows installation.