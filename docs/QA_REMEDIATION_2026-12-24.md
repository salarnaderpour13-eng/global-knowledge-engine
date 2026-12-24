# GKE QA remediation and Android verification plan

**Date:** 2026-12-24
**Branch:** `feature/qa-evidence-language-fixes`
**Base:** `b5fe1fc`

## Changes

- Replaced the evidence summary-only page with a human review workbench for 287 source-linked sentence candidates. It supports text/title/DOI/record-ID search, heuristic-type and status filters, evidence-relation and risk-of-bias fields, reviewer notes, local persistence, and JSON/CSV export. No candidate is automatically accepted, rejected, supported or contradicted.
- Added a four-part GZIP-compressed row-level language bundle for 40 source-language codes/aliases, loaded on first language selection and searchable/paginated. The generated index contains 82,807 language-record memberships and 82,504 unique source records; works can appear under multiple labels. The index is metadata-only and does not include full text.
- Added a data-quality warning for the single `fa`-labelled record: its English title does not establish that the full text is English or Persian; the source must be checked before using it as evidence of Persian coverage.
- Clarified that the history category selector filters records and does not generate a new category-specific interpretation.
- Clarified that local/demo graph year controls do not filter the static aggregate snapshot because per-edge publication-year metadata is absent.
- Added Persian translations for several graph controls and methodological explanations, a favicon, and synchronization of all new web assets into Android assets.
- Enabled Android WebView DOM storage so local reviewer decisions can persist on Android.
- Added an Android API 35 emulator CI job to build the debug APK, install it, launch `MainActivity`, check the resumed activity, and retain the APK and emulator screenshot as workflow artifacts.

## Local validation

- Python unit suite: 73 tests passed after the compressed language bundle, Android WebView bridge, and emulator-CI checks were added.
- New tests cover the 287-row queue, unique IDs/source links, non-prejudged evidence fields, language-index counts, target language-code files, and web/Android asset parity.
- `node --check` passed for application and data scripts; `git diff --check` passed.
- Browser smoke checks in Box verified the Persian UI, evidence review flow, language selection, source record links and page navigation.
- The four compressed language-bundle parts and review assets were mirrored byte-for-byte to Android assets. Android WebView has a native GZIP bridge for environments without browser DecompressionStream support.

## Android test boundary

The Box environment has no connected physical Android device, ADB executable, Java runtime or Android SDK. Therefore a physical-device installation test cannot be performed from this session. The new GitHub Actions job provides a reproducible Android emulator build/install/launch test; a physical-device test remains a separate release gate. Emulator success must not be reported as a physical-device test.

## Remaining limitations

- Language browsing is limited to the 40 packaged codes/aliases, not all 120 labels in the full processed corpus.
- The language index is metadata-only. Language labels may be inconsistent or overlapping.
- The local graph remains an aggregated snapshot; a genuine temporal filter requires year-resolved edge/record data.
- Persian translation is improved but not exhaustive.
- No GKE account, API key, external model request, merge, or deployment is part of this PR.
