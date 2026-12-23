# Contributing to Global Knowledge Engine

Thank you for helping improve GKE. The project values reproducible analysis, source provenance, multilingual coverage, accessibility, and clear research limitations.

## Before opening an issue

Use the Bug Report or Feature Request template. Share a minimal synthetic/public example where possible. Never post API keys, access tokens, passwords, private source collections, or personal data.

## Development setup

Requirements: Python 3.10+, Git, and Node.js for checking the web client. Building the native Windows executable on Linux additionally requires MinGW-w64.

    python -m venv .venv
    source .venv/bin/activate
    python -m pip install -e .
    PYTHONPATH=src python -m unittest discover -s tests -v

For a native Windows build on Ubuntu/Debian:

    sudo apt-get install mingw-w64
    bash scripts/build_windows_native.sh

## Pull request expectations

- Keep changes focused and explain the user-facing problem.
- Add or update automated tests.
- Preserve source IDs, data provenance, date basis, and evidence class.
- Treat source-provided metadata, text-derived candidates, and human-reviewed ontology mappings as different classes.
- Never infer causality, proof, acceptance, or historical influence from co-occurrence alone.
- Document limits, assumptions, and data licensing.
- Do not commit local configuration, runtime data, secrets, model weights, API credentials, or restricted full text.

## Data and source requirements

New data integrations should record provider, retrieval date, source identifier, license/terms, date semantics, and any transformation or deduplication rule. Uncertain dates and identifiers should remain unknown rather than being guessed.

## Release process

Releases are created from version tags matching the package version (for example, v1.8.0). The GitHub Release workflow tests the project, builds the native Windows EXE, packages a sanitized source archive, and generates SHA-256 checksums.

The repository currently has no open-source license grant. Do not assume that public visibility permits redistribution, relicensing, or reuse of the code or datasets. A license must be approved by the rights holder before the repository is described as open source.
