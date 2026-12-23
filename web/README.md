# GKE Web Workspace 1.6.0

English-first workspace for unboxDevelopersClub | Global Knowledge Engine, with a Persian interface option.

## Startup and toolbar

- The app opens with a 10-second unboxDevelopersClub splash screen, followed by the GKE account welcome gate.
- Users can create a personal GKE gateway account, verify an existing personal key, or continue in local-data mode.
- The top toolbar provides Save, Save as, Help, Donate and an English/Persian interface switcher.
- Save stores workspace view/filter preferences on the current device. Save as exports a portable `.gkeworkspace.json` file.
- Graph exports include network JSON plus JPG, PDF and Canvas JSON. Historical records remain exportable as CSV.
- Donate displays the project's supported receiving address and network/asset combinations; donations are voluntary and are not required to use GKE.

The 10-second splash is a minimum display period. The welcome gate appears immediately afterwards; local exploration remains available without a cloud account.
The English/Persian selector also controls dynamically rendered graph-inspector metrics, historical category labels, number formatting and snapshot-date locale. The English interface is left-to-right; Persian is right-to-left.


## Pages and in-app guides

The interface contains five pages: concept graph, historical atlas, source coverage, evidence review, and AI model connections. Each page has an expandable in-app guide describing its controls, intended workflow and interpretation limits.

## AI model connections

The model registry supports:
- OpenAI-compatible Chat Completions endpoints, including compatible third-party and local servers (for example OpenRouter, Groq, Together, Mistral, DeepSeek, Ollama or LM Studio, when configured with a compatible endpoint).
- Anthropic Messages API.
- Google Gemini REST API.

Each profile has a display name, protocol, full endpoint URL, model identifier and API key. Profiles can be tested, edited, selected and removed. The playground can send a prompt to the selected provider. For local OpenAI-compatible servers on `localhost` or `127.0.0.1`, an API key may be omitted.

On Web and Windows, model credentials remain in JavaScript memory for the active page session and are cleared when the page is closed or refreshed. They are never put into the source bundle or browser local storage. On Android, provider profiles are encrypted with AES-256-GCM using a key held by Android Keystore. API calls on Android are made through the native HTTPS client. Web/Windows providers must allow browser CORS requests from the workspace origin. Use HTTPS for remote providers; HTTP is accepted only for localhost endpoints.

Use API keys issued by the provider's official account. Provider usage can incur charges. The selected model's policies, rate limits and data-retention terms apply to prompts sent to it.

## Current verified data snapshot

The bundled graph currently has 1,000 concept nodes and 1,125 metadata co-occurrence edges, generated from 86,524 source records under the configured report filters. The unified-corpus summary lists 124,285 canonical works. The historical register contains 1,793 records; the catalogue summary lists 11 source feeds; the evidence queue contains 287 unreviewed claim candidates.

These metrics come from different reports and are not additive. The current graph is not a complete graph of all works or human knowledge.


## Personal research workflow (1.6)

- Save concepts from the inspector into a device-local research notebook.
- Add per-concept notes; notes and saved concepts remain in the browser/app storage and are not sent to GKE.
- Compare two concepts side-by-side using corpus frequency, source coverage, source-balanced score, graph degree, weighted PageRank, local clustering and shared neighbours.
- Import or export the notebook as JSON for backup or transfer.
- Graph metrics describe only the loaded network snapshot. They do not establish causal, historical or scientific influence. The existing edge semantics remain metadata co-occurrence, not evidence of causation.

## Run locally

    python3 scripts/build_dashboard_data.py
    python3 -m http.server 4173 --bind 127.0.0.1

Open http://127.0.0.1:4173/web/.

## Shared targets

- Web serves this directory directly.
- Android copies these same assets into the APK's `assets/gke` directory; Android adds the native credential store and API request bridge.
- Windows embeds the same HTML, CSS, JavaScript and data bundle into a PE32 launcher with a loopback-only server.

Rebuild data and platform assets with:

    python3 scripts/build_dashboard_data.py
    python3 scripts/sync_workspace_assets.py
    bash scripts/build_clients.sh

## Methodological limitations

- An edge indicates metadata concepts co-occurring in the same source record. It does not establish causality, proof, theoretical entailment or historical influence.
- The current graph includes 705 isolated nodes; these are hidden by default for readability and can be shown with the isolated-node toggle.
- The time filter is based on the source's `publication_year` field; this is not necessarily a work's composition, first-attestation, manuscript or translation date.
- Source-reported historical intervals do not automatically represent origin or uninterrupted continuity.
- Source/category counts may overlap; the regional panel uses source-provided labels, not geocoded coordinates.
- The 287 claim candidates are heuristic sentences, not validated propositions. Claim linking, evidence polarity and study-quality/risk-of-bias assessment are not yet performed.
- The workspace is not yet a full autonomous AI research agent. It has a provider registry and prompt playground, while multi-source research workflows, citations and systematic evidence synthesis remain future work.

## Graph workspace editing (1.7.0)

The central-concept anchor and two-hop focus mode are included in the 1.8.0 workspace release.

The graph canvas supports force-directed, radial, circular, grid, hierarchical and concentric presets. Choose a preset from the layout selector, then drag individual nodes to create a manual layout. Manual positions and the selected layout are stored locally in the browser on that device; use **Save workspace** to confirm, or **Reset layout** to discard manual positions.

Node colours indicate network-degree tiers (structural hub, connector, peripheral and isolated). The central-concept anchor is a separate role: searching a concept sets the anchor, or select any node and use **Set selected node as centre**. The anchor has its own gold halo and label, while structural hubs retain degree-based colours. **Focus neighbourhood** limits the view to the anchor and its one- and two-hop neighbours. Edge thickness and emphasis scale with recorded co-occurrence frequency. Selecting a node opens an evidence summary using its corpus frequency, source coverage and strongest co-occurring concepts. The paired analysis area shows the selected node beside an overview of the currently visible network; the overview refreshes with search and graph filters and distinguishes source-balanced corpus prevalence from structural hub position. Network density and strongest co-occurrences are descriptive metadata statistics, not proof of causality or conceptual influence. Where no source-provided definition exists, GKE states that limitation instead of generating a definition.
