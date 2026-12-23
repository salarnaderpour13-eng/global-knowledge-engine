# unboxDevelopersClub · GKE Android 1.8.0

Android package for the shared Global Knowledge Engine workspace.

## Pages

- Knowledge graph with node selection, drag, pan, zoom, search and filters for 100/200/500/1,000 nodes, co-occurrence threshold and signed-year range.
- Historical atlas with six panels and record-category filtering.
- Source coverage, language metadata and known coverage gaps.
- Evidence-review queue and its explicit unreviewed status.
- AI model provider registry and prompt playground.

Every page includes an expandable in-app guide explaining its workflow and interpretation constraints.

## AI provider registry

Supported protocols: OpenAI-compatible Chat Completions, Anthropic Messages and Google Gemini REST. Compatible third-party or local services can be entered using their full endpoint, model identifier and API key. An API key may be omitted for local OpenAI-compatible endpoints at localhost/127.0.0.1. Profiles can be tested, edited, selected and removed.

Provider profiles (including API keys) are encrypted with AES-256-GCM using a key held by Android Keystore. Requests use the native HTTPS client, so provider browser-CORS rules are not needed on Android. Remote endpoints must use HTTPS. The token is not included in the APK or source bundle.

API usage may incur provider charges. Check provider terms and privacy policies before sending research data.

## Current data snapshot

The current graph contains 1,000 nodes and 1,125 metadata co-occurrence edges. The historical register contains 1,793 records; the unified-corpus report lists 124,285 canonical works. These figures are source/report counts, not a complete census of human knowledge.

## Security and cloud connection

Default GKE gateway: `https://gke-mobile.gke-global-knowledge.workers.dev`.

The WebView loads packaged local assets only, restricts navigation, blocks mixed content and disables backup. GKE gateway credentials and AI provider profiles are encrypted at rest with Android Keystore. The Box cloud agent must be active for newly submitted GKE analysis jobs.

## Build

Requirements: JDK 17, Android SDK platform 35, Gradle 8.9.

    python3 scripts/build_dashboard_data.py
    python3 scripts/sync_workspace_assets.py
    cd android
    gradle clean assembleDebug --offline --no-daemon

Output: `android/app/build/outputs/apk/debug/app-debug.apk`.

The delivered APK is debug-signed. It has not been installed on a physical Android device in this build session.

## Interpretation limits

Graph edges represent metadata co-occurrence, not causation or influence. The graph's publication-year filter is not a composition-date field. Historical intervals do not automatically indicate origins or uninterrupted continuity. Claim candidates remain unreviewed.
