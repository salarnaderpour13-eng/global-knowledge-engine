# Global Knowledge Engine (GKE)

[![CI](https://github.com/salarnaderpour13-eng/global-knowledge-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/salarnaderpour13-eng/global-knowledge-engine/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/salarnaderpour13-eng/global-knowledge-engine)](https://github.com/salarnaderpour13-eng/global-knowledge-engine/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](#license)
[![Web app](https://img.shields.io/badge/demo-live%20web%20app-brightgreen)](https://salarnaderpour13-eng.github.io/global-knowledge-engine/)
[![GitHub stars](https://img.shields.io/github/stars/salarnaderpour13-eng/global-knowledge-engine?style=social)](https://github.com/salarnaderpour13-eng/global-knowledge-engine/stargazers)

**Explore the live app:** [Open GKE in your browser](https://salarnaderpour13-eng.github.io/global-knowledge-engine/) · **[Browse the source](https://github.com/salarnaderpour13-eng/global-knowledge-engine/tree/main)** · **[Get the v1.8.0 release](https://github.com/salarnaderpour13-eng/global-knowledge-engine/releases/tag/v1.8.0)** · **[Contribute or share feedback](https://github.com/salarnaderpour13-eng/global-knowledge-engine/issues/new/choose)

**Global Knowledge Engine (GKE)** is a research workspace for collecting, organizing, exploring, and comparing scholarly and historical information across disciplines, languages, periods, and source collections.

Its long-term objective is to help researchers discover connections between concepts, historical transformations, and gaps in the available research record—while preserving source provenance and making analytical limitations visible.

> **Research caution:** GKE is a discovery and research-support tool. Frequency, co-occurrence, similarity, and automatically extracted text are not proof of truth, causation, influence, consensus, or theoretical equivalence. Verify important claims against their original sources.

## Contents

- [What GKE does](#what-gke-does)
- [Repository layout](#repository-layout)
- [Windows application](#windows-application)
- [Getting started](#getting-started)
- [Importing and managing a project](#importing-and-managing-a-project)
- [Knowledge graph](#knowledge-graph)
- [AI model connections](#ai-model-connections)
- [Research pipeline](#research-pipeline)
- [Exports](#exports)
- [Data sources and historical coverage](#data-sources-and-historical-coverage)
- [Privacy and security](#privacy-and-security)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Citation](#citation)
- [Donations](#donations)
- [License](#license)

## Why explore GKE?

GKE is an open-source experiment in cross-disciplinary, multilingual and historically aware research infrastructure. It aims to make it easier to inspect how concepts appear across sources and periods, while keeping the underlying evidence and limitations visible.

- **Cross-disciplinary discovery:** explore topics across fields instead of staying inside one subject catalogue.
- **Historical perspective:** inspect how concepts and source coverage change across time.
- **Multilingual workflows:** work with metadata and translation-review processes across languages.
- **Traceable research:** retain source identifiers and provenance so findings can be checked.
- **Open development:** inspect the implementation, report issues, and propose improvements under the MIT license.

GKE is an evolving research tool, not an authoritative knowledge base. The live demo illustrates the current interface; some analytical views use bundled reference snapshots rather than a continuously refreshed global corpus.

## What GKE does

GKE combines a desktop research workspace with a source-aware data pipeline.

- Collects bibliographic metadata from supported public scholarly and cultural catalogues.
- Normalizes records while preserving provider identifiers and source provenance.
- Explores concepts, metadata topics, keywords, and text-derived candidate phrases.
- Inspects concept frequency, yearly prevalence, and record-level co-occurrence.
- Compares a user's project graph with a separately bundled reference snapshot.
- Explores historical presence, source coverage, languages, regions, and evidence-review status.
- Maintains review queues for claim candidates and supporting source material.
- Supports multilingual metadata and translation-review workflows.

## Repository layout

The repository contains the working source tree directly; the project is no longer available only as a ZIP archive.

| Path | Purpose |
| --- | --- |
| `src/gke/` | Python research pipeline, ingestion, analysis, evidence and graph engines. |
| `tests/` | Unit tests, connector tests and test fixtures. |
| `web/` | Browser-based GKE interface and dashboard data. |
| `android/` | Android client and its bundled web assets. |
| `windows/` | Native Windows application source and resources. |
| `data/reference/` | Reviewed public reference taxonomies and metadata snapshots. |
| `docs/` | Architecture, research protocol, historical coverage and data dictionary. |
| `scripts/` | Build, validation, packaging and maintenance utilities. |
| `.github/workflows/` | Continuous integration, release builds and Pages deployment. |

For Python development, start with `pyproject.toml`, `requirements.txt`, and [CONTRIBUTING.md](CONTRIBUTING.md). The web application can be inspected from `web/index.html`; its live deployment is available through [GitHub Pages](https://salarnaderpour13-eng.github.io/global-knowledge-engine/).

## Windows application

The current Windows client is a **standalone native Win32 application**. It does not redirect users to a browser and does not depend on a WebView or a local web server.

- **Version:** 1.8.0
- **Architecture:** x86 (32-bit PE; intended for 32-bit and 64-bit Windows)
- **Compatibility baseline:** Windows 7 SP1 and later

The v1.8.0 GitHub Release includes the prebuilt Windows executable, a sanitized source archive, and SHA-256 checksums. Download the EXE from the [Releases page](https://github.com/salarnaderpour13-eng/global-knowledge-engine/releases/tag/v1.8.0).

| Application area | Purpose |
| --- | --- |
| Overview | Understand project status and the next recommended action. |
| Bring in data | Import supported files or add a source manually. |
| Explore | Browse the bundled concept graph, historical atlas, source coverage, and evidence summaries. |
| Project Records | Search, inspect, and—with confirmation—remove project records. |
| Project Knowledge Graph | Build and inspect a provenance-aware network from the current project. |
| Save and Export | Save/recover a project and export records or analysis data. |
| Settings | Configure startup behavior, autosave, close confirmation, graph limits, and export defaults. |
| AI Models | Configure provider profiles, test connections, and use the prompt playground. |
| Help | Read page-specific instructions inside the application. |

### First run

1. Download the latest Windows executable from Releases.
2. Run the executable. No browser setup is required.
3. Start with **Overview** and follow the in-app guide.
4. Choose **New** to create a project, or **Import** to load research records.
5. Save the project as a portable GKE project file.
6. Open **Project Knowledge Graph** and choose **Rebuild** after importing records.
7. Use **Export** to save results in a format suitable for your next research step.

Windows 7 network connectivity may require current servicing updates and TLS 1.2 support. The declared Windows 7 baseline does not guarantee that an unpatched Windows 7 installation can connect to modern HTTPS services.

## Getting started

### Windows

Download `GKE-Windows-v1.8.0.exe` from the [v1.8.0 Release](https://github.com/salarnaderpour13-eng/global-knowledge-engine/releases/tag/v1.8.0). For build instructions and compatibility details, see [windows/README.md](windows/README.md).

### Python research pipeline

Requirements: Python 3.10 or newer. Internet access is required for live public-source collection. Some providers offer optional API credentials.

Create an isolated environment:

~~~bash
python -m venv .venv
~~~

Windows PowerShell:

~~~powershell
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
~~~

macOS/Linux:

~~~bash
source .venv/bin/activate
python -m pip install -r requirements.txt
~~~

Run a small OpenAlex collection and analyze it:

~~~bash
PYTHONPATH=src python -m gke.cli ingest --limit 1000
PYTHONPATH=src python -m gke.cli analyze
~~~

The initial bounded collection is a connectivity and workflow test—not a representative sample of global scholarship.

## Importing and managing a project

The Windows application supports these input formats:

| Format | Notes |
| --- | --- |
| CSV | First row must contain column headers. |
| TSV | Tab-separated table with a header row. |
| JSON | One record, an array of records, or supported record wrappers. |
| JSONL / NDJSON | One JSON record per line. |
| RIS | Bibliographic interchange format used by reference managers. |
| BibTeX | Bibliographic interchange format used by reference managers. |
| TXT | Each non-empty line is imported as a note/title record. |

The importer previews recognized records and reports added, duplicate, and untitled rows. DOI or normalized title-plus-year checks are heuristic duplicate indicators; they do not guarantee bibliographic identity resolution. The current maximum input file size is 200 MB.

A manual-entry form is also available. A title is required; author, year, source type, DOI, URL, and abstract/notes can be added when available.

### Project files and autosave

- The portable project format is GKE project.
- Use **New**, **Open**, **Save**, and **Save As** from the native toolbar.
- Autosave and recovery are available through application settings.
- Project files contain project records; personal model API keys and the GKE gateway token are stored separately.
- Personal settings and provider tokens are encrypted using Windows DPAPI for the current Windows user.

Keep a backup of important project files. Do not share a project file if it contains material you are not permitted to disclose.

## Knowledge graph

The **Project Knowledge Graph** is built from records in the currently open project. It is separate from the bundled reference graph.

The graph distinguishes:

- **Source keywords/topics:** metadata explicitly supplied by a source or record.
- **Text-derived candidates:** phrases extracted from titles and abstracts for discovery.
- **Reviewed aliases:** selected mappings that have been explicitly reviewed.
- **Snapshot matches:** exact normalized-label matches against the bundled reference snapshot.

Nodes and edges retain supporting project record IDs. The graph reports record frequency, source-keyword frequency, candidate frequency, co-occurrence, and Jaccard similarity where applicable.

Current implementation bounds:
- Up to 50,000 project records per rebuild.
- Up to 500 graph concepts and 10,000 edges.
- Up to 32 source keywords and 32 text-derived phrase candidates per record.

A co-occurrence edge means that concepts appeared in the same record. Jaccard similarity describes overlap in observed record sets. Neither metric establishes causation, historical influence, proof, or semantic equivalence.

Project counts and bundled-snapshot counts are kept separate and are not added together.

## AI model connections

The hosted GKE gateway supports self-service personal access tokens, account usage checks, token rotation, and account revocation. New accounts have a 25-job monthly cloud quota; see [API setup](docs/API_SETUP.md) for the workflow and endpoint reference.

The native **AI Models** page supports multiple named provider profiles and a prompt playground.

Supported API styles:
- OpenAI-compatible Chat Completions endpoints, including compatible hosted services and local endpoints such as Ollama or LM Studio.
- Anthropic Messages API.
- Google Gemini REST API.
- Custom endpoint URL, model identifier, and provider API key.

Typical setup:

1. Open **AI Models**.
2. Create a provider profile.
3. Select the provider/API style.
4. Enter the endpoint URL and exact model identifier required by that provider.
5. Enter the API key in the protected key field.
6. Save the profile and use **Test** where available.
7. Select the profile in the prompt playground and send a non-sensitive test prompt.

Remote endpoints must use HTTPS. HTTP is accepted only for localhost/127.0.0.1. API calls may incur provider charges and are governed by each provider's terms, rate limits, privacy policy, and data-retention settings.

**API keys are private credentials.** Never commit them to Git, include them in screenshots, or paste them into public issue reports. Do not send confidential or personal data to a model provider unless you are authorized and have reviewed its data-handling terms.

## Research pipeline

The Python pipeline supports source collection, normalization, analysis, and audit reporting.

### OpenAlex

~~~bash
PYTHONPATH=src python -m gke.cli ingest --limit 1000
PYTHONPATH=src python -m gke.cli analyze
~~~

For resumable year-partitioned collection:

~~~bash
PYTHONPATH=src python -m gke.cli ingest-history --max-pages 10 --per-page 100
~~~

### Crossref

Set CROSSREF_MAILTO (or OPENALEX_MAILTO) to identify a polite contact address, then choose an explicit date range:

~~~bash
PYTHONPATH=src python -m gke.cli ingest-crossref --from-year 1500 --to-year 2026 --max-pages 10 --rows 500
PYTHONPATH=src python -m gke.cli build-corpus
PYTHONPATH=src python -m gke.cli analyze-corpus
~~~

### Historical catalogue discovery

~~~bash
PYTHONPATH=src python -m gke.cli ingest-historical-catalogues \
  --max-pages 2 --page-size 50 \
  --loc-query "ancient manuscripts" \
  --openlibrary-query "subject:philosophy" \
  --archive-query "mediatype:texts"
~~~

Additional source-specific instructions are documented in:
- docs/ARCHITECTURE.md
- docs/RESEARCH_PROTOCOL.md
- docs/HISTORICAL_SOURCE_EXPANSION.md
- docs/DATA_DICTIONARY.md
- windows/README.md
- web/README.md

Optional provider configuration:
- OPENALEX_API_KEY — authenticated OpenAlex API access, if available.
- OPENALEX_MAILTO — contact email for polite API use.
- CROSSREF_MAILTO — contact email for Crossref polite pool.

Use environment variables or a local, untracked configuration file. Never commit secrets.

## Exports

The Windows application exports:

| Data | Available formats |
| --- | --- |
| Project records | CSV, TSV, JSON, JSONL, RIS, BibTeX |
| Bundled knowledge graph | CSV, TSV, JSON, JSONL |
| Project knowledge graph | CSV, TSV, JSON, JSONL |
| Historical atlas | CSV, TSV, JSON, JSONL |
| Source coverage | CSV, TSV, JSON, JSONL |
| Evidence status | CSV/TSV or JSON summary |

CSV/TSV files can be opened in Excel or LibreOffice Calc. RIS and BibTeX can be imported into reference managers such as Zotero and EndNote. XLSX and PDF export are not currently provided by the Windows application.

## Data sources and historical coverage

GKE integrates or provides adapters for public scholarly, bibliographic, historical, and cultural sources. The current codebase includes workflows for sources such as OpenAlex, Crossref, Open Library, Internet Archive, Library of Congress, Chronicling America, Project Gutenberg, selected classical-text repositories, and UNESCO-related cultural heritage metadata.

Availability, coverage, API limits, licensing, and completeness differ by provider. A connector in the code does not mean that the complete provider catalogue has been imported. Some source workflows are bounded pilots; others require local bulk files or additional configuration.

The intended historical research scope includes BCE and CE periods and multiple language traditions. Current metadata coverage is uneven and cannot be treated as a complete or representative record of all human knowledge. Pre-modern, non-Western, oral, manuscript, and poorly digitized traditions are especially vulnerable to catalogue and language gaps.

Historical dates must be interpreted by their date basis. The date of a modern edition or catalogue record is not automatically the composition date or origin of an ancient work.

## Privacy and security

- Do not commit API keys, access tokens, private keys, passwords, personal data, or local configuration files.
- Keep raw/private research harvests and local checkpoints outside public releases unless redistribution rights have been checked.
- Windows model credentials and personal settings are stored separately from project files and protected with DPAPI.
- Review provider privacy and retention policies before submitting research content to external AI services.
- Report suspected security issues privately using SECURITY.md; do not publish credentials or exploit details in an issue.

## Known limitations

- The bundled atlas, graph, source-coverage, and evidence summaries are snapshots, not continuously updated global indexes.
- Search and ingestion coverage depend on provider APIs, indexing, language support, metadata quality, and access rights.
- Automatic phrase extraction and claim-candidate generation are heuristic; human review is required.
- Similar labels are not automatically treated as synonyms.
- Co-occurrence does not prove causality, influence, or agreement.
- No complete multilingual ontology or universal historical chronology is claimed.
- The native executable has passed static build checks, but runtime behavior still needs validation on actual Windows 7, Windows 10, and Windows 11 installations.
- This release does not provide XLSX or PDF export.
- AI integrations require the user's own provider credentials and may incur charges.

## Roadmap

Planned development areas include:
- Improve onboarding and in-app guidance.
- Expand import validation and source provenance.
- Add more historical, multilingual, and regional catalogues with documented rights.
- Improve concept normalization and reviewed multilingual mappings.
- Add graph filtering, comparison, and evidence inspection.
- Improve research-gap indicators with explicit coverage and uncertainty measures.
- Expand export formats and reproducible analysis reports.
- Strengthen automated tests and cross-version Windows runtime validation.

Roadmap items are goals, not promises of availability in the current release. Contributions and documented issue reports are welcome.

## Community and project feedback

GKE is being developed in the open. Useful contributions include:

- Reproducible bug reports with operating system, Python version, steps, and expected versus actual behavior.
- New public catalogue or repository connectors, with rate-limit and licensing notes.
- Tests for parsing, multilingual text, provenance, and historical date handling.
- Documentation corrections, accessibility improvements, and translations.
- Research-method reviews that identify where a metric could be misleading.

Please search existing issues before opening a new one. Keep discussions specific, respectful, and evidence-based. Do not upload private datasets, credentials, or copyrighted material without permission.

**Start here:** [Open a feature request or report a bug](https://github.com/salarnaderpour13-eng/global-knowledge-engine/issues/new/choose).

## Contributing

Before opening a pull request:

1. Search existing issues to avoid duplicates.
2. Describe the problem or proposed change and its research impact.
3. Include reproducible steps and a small, non-sensitive sample where possible.
4. Add or update tests for behavior changes.
5. Run the test suite:

~~~bash
PYTHONPATH=src python -m unittest discover -s tests -v
bash -n scripts/*.sh
~~~

6. Do not include API keys, private datasets, raw harvests, or personal information.

Please read CONTRIBUTING.md and CODE_OF_CONDUCT.md.

## Citation

If GKE contributes to published research, cite the software and identify the exact version used. The repository includes CITATION.cff; GitHub can use it to display a **Cite this repository** option.

Please also cite the original datasets, catalogues, and scholarly works used in an analysis. Citing GKE does not replace source citations.

## Donations

If you find GKE useful and would like to support its continued development, voluntary donations are appreciated. Donations are optional and do not provide privileged access, research endorsement, or guaranteed features.

The following public EVM address is designated by the project maintainer for the assets and networks listed below. The same address string is used on both networks; **the networks are not interchangeable**.

**Receiving address (Ethereum / BNB Smart Chain):**

`0xc476F5e40b68ad74FC932c1f513e477988f8EEe6`

| Network | Accepted asset | Token standard / notes | Receiving address |
| --- | --- | --- | --- |
| Ethereum Mainnet | USDT | ERC-20 USDT on Ethereum only | `0xc476F5e40b68ad74FC932c1f513e477988f8EEe6` |
| BNB Smart Chain | USDT | BEP-20 USDT on BNB Smart Chain only | `0xc476F5e40b68ad74FC932c1f513e477988f8EEe6` |
| BNB Smart Chain | BNB | Native BNB on BNB Smart Chain | `0xc476F5e40b68ad74FC932c1f513e477988f8EEe6` |

**Important:** Select the correct network and asset in your wallet before sending. Sending an asset on an unsupported network or using a different token contract may result in permanent loss. The address format alone does not prove ownership or confirm that a particular token is supported by the receiving wallet. Verify the address and token/network details independently in the receiving wallet before making any transfer. Do not send ETH to this address under this donation listing; ETH is not currently listed as an accepted asset.

Never publish a seed phrase, private key, recovery phrase, or wallet login credential. No donation is required to use GKE. Donations are voluntary and are not represented as tax-deductible.

## License

The GKE source code in this repository is released under the **MIT License**. See [LICENSE](LICENSE) for the complete terms. The downloadable source package is [GKE v1.8.0 source package](https://github.com/salarnaderpour13-eng/global-knowledge-engine/releases/tag/v1.8.0).

The MIT License applies to the project software. Bundled datasets, snapshots, and third-party materials may be subject to separate provider or source terms; the software license does not grant additional rights to redistribute those materials.

---

Built by **unboxDevelopersClub**.
