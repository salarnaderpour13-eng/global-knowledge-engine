#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
VERSION="$(sed -n 's/^version = "\([^"]*\)"/\1/p' pyproject.toml | head -n 1)"
[[ -n "$VERSION" ]] || { echo "Could not read project version" >&2; exit 1; }
OUTPUT_EXE="$ROOT/dist/GKE-Windows-v${VERSION}.exe"

HAVE_REPORT_INPUTS=1
for input in reports/global_concept_network.json reports/historical_presence_timeline.json reports/unified_corpus_summary.json reports/catalogue_coverage_summary.json reports/evidence_review_queue_summary.json reports/knowledge_analysis_summary.json reports/source_coverage_audit.json; do
  [[ -f "$input" ]] || HAVE_REPORT_INPUTS=0
done

if [[ "$HAVE_REPORT_INPUTS" == "1" ]]; then
  python3 scripts/build_dashboard_data.py
  python3 scripts/generate_native_data.py
else
  # Public source archives may omit raw/restricted source collections. They ship
  # the reviewed dashboard snapshot and generated native table as build inputs.
  [[ -s web/data/gke-dashboard.json ]] || { echo "Missing public dashboard snapshot" >&2; exit 1; }
  [[ -s windows/gke_native_data.h ]] || { echo "Missing generated native data header" >&2; exit 1; }
  echo "Using the committed, provenance-described GKE dashboard/data snapshot."
fi
node --check web/app.js
python3 -m json.tool web/data/gke-dashboard.json >/dev/null
mkdir -p dist

command -v i686-w64-mingw32-g++
command -v i686-w64-mingw32-windres

(
  cd windows
  i686-w64-mingw32-windres gke-native.rc gke-native-res.o
  i686-w64-mingw32-g++ -std=c++17 -Os -finput-charset=UTF-8 -fexec-charset=UTF-8 \
    -static -static-libgcc -static-libstdc++ -municode -mwindows \
    -Wl,--major-os-version,6 -Wl,--minor-os-version,1 \
    -Wl,--major-subsystem-version,6 -Wl,--minor-subsystem-version,1 \
    GKE-Native.cpp gke-native-res.o -o "$OUTPUT_EXE" \
    -lwininet -lcrypt32 -lshell32 -lcomctl32 -lole32 -luuid
)

python3 scripts/check_native_windows.py

echo
echo "Native Windows build completed:"
ls -lh "$OUTPUT_EXE"
sha256sum "$OUTPUT_EXE"
