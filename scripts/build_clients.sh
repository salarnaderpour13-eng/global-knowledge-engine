#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
VERSION="$(sed -n 's/^version = "\([^"]*\)"/\1/p' pyproject.toml | head -n 1)"
[[ -n "$VERSION" ]] || { echo "Could not read project version" >&2; exit 1; }

python3 scripts/build_dashboard_data.py
python3 scripts/sync_workspace_assets.py
node --check web/app.js
node --check web/i18n.js
node --check web/toolbar.js
python3 -m json.tool web/data/gke-dashboard.json >/dev/null

JAVA_HOME="${JAVA_HOME:-/workspace/gke-tools/android-build/jdk17}"
ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-/workspace/gke-tools/android-build/android-sdk}"
ANDROID_HOME="$ANDROID_SDK_ROOT"
GRADLE_BIN="${GRADLE_BIN:-/workspace/gke-tools/android-build/gradle-8.9/bin/gradle}"
export JAVA_HOME ANDROID_HOME ANDROID_SDK_ROOT
export PATH="$JAVA_HOME/bin:$(dirname "$GRADLE_BIN"):$PATH"

"$GRADLE_BIN" -p android clean assembleDebug --offline --no-daemon
mkdir -p dist
cp android/app/build/outputs/apk/debug/app-debug.apk dist/GKE-Mobile-v${VERSION}.apk

bash scripts/build_windows_native.sh

printf '\nBuild outputs:\n'
ls -lh android/app/build/outputs/apk/debug/app-debug.apk dist/GKE-Windows-v${VERSION}.exe
sha256sum android/app/build/outputs/apk/debug/app-debug.apk dist/GKE-Windows-v${VERSION}.exe
