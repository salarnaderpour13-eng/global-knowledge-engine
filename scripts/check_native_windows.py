#!/usr/bin/env python3
"""Static verification for the standalone native Windows GKE executable."""
from __future__ import annotations
import re
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
version_match = re.search(r'(?m)^version = "([^"]+)"$', (root / "pyproject.toml").read_text(encoding="utf-8"))
if not version_match:
    raise SystemExit("Could not read project version from pyproject.toml")
version = version_match.group(1)
exe = root / "dist" / f"GKE-Windows-v{version}.exe"
if not exe.is_file():
    raise SystemExit(f"Missing output: {exe}")

objdump = "i686-w64-mingw32-objdump"
pe = subprocess.check_output([objdump, "-p", str(exe)], text=True, errors="replace")
resources = subprocess.check_output([objdump, "-x", str(exe)], text=True, errors="replace")
checks = {
    "PE32 x86": "file format pei-i386" in subprocess.check_output([objdump, "-f", str(exe)], text=True, errors="replace"),
    "Windows GUI subsystem": "Subsystem\t\t00000002\t(Windows GUI)" in pe,
    "Windows 6.1 subsystem baseline": "MajorSubsystemVersion\t6" in pe and "MinorSubsystemVersion\t1" in pe,
    "GDI/Win32 libraries": all(x in pe for x in ("GDI32.dll", "USER32.dll", "COMCTL32.dll")),
    "DPAPI cryptography": "CRYPT32.dll" in pe,
    "native WinINet API": "WININET.DLL" in pe,
    "version resource": "VS_VERSION_INFO" in resources,
    "manifest resource": "Entry: ID: 0x000018" in resources,
}
for name, ok in checks.items():
    print(f"{'PASS' if ok else 'FAIL'}  {name}")

forbidden = ("ShellExecuteW", "WebView", "WebBrowser", "mshtml", "chrome.exe", "msedge.exe")
found = [x for x in forbidden if x in pe]
print(f"{'FAIL' if found else 'PASS'}  no browser-launch/WebView imports")
if found:
    print("Found: " + ", ".join(found))

resource_source = (root / "windows" / "gke-native.rc").read_text(encoding="utf-8")
manifest_source = (root / "windows" / "gke.manifest").read_text(encoding="utf-8")
version_parts = version.split(".")
version_quad = ".".join([*version_parts, "0"])
version_commas = ",".join([*version_parts, "0"])
resource_version_checks = {
    "resource numeric version matches package": all(x in resource_source for x in (
        f"FILEVERSION {version_commas}", f"PRODUCTVERSION {version_commas}")),
    "resource string version and filename match package": all(x in resource_source for x in (
        f'VALUE "FileVersion", "{version_quad}\\0"',
        f'VALUE "ProductVersion", "{version_quad}\\0"',
        f'VALUE "OriginalFilename", "GKE-Windows-v{version}.exe\\0"')),
    "manifest version matches package": f'version="{version_quad}"' in manifest_source,
}
for name, ok in resource_version_checks.items():
    print(f"{'PASS' if ok else 'FAIL'}  {name}")

native_source = (root / "windows" / "GKE-Native.cpp").read_text(encoding="utf-8")
native_code = "\n".join(line for line in native_source.splitlines() if not line.lstrip().startswith("//"))
source_checks = {
    "native GDI paint loop": all(x in native_source for x in ("BeginPaint", "EndPaint", "DrawGraph", "DrawHistoryPage")),
    "native provider API client": all(x in native_source for x in ("CallModel", "InternetOpenW", "CryptProtectData", "CryptUnprotectData")),
    "native settings and DPAPI": all(x in native_source for x in ("DrawSettingsPage", "SaveSettingsFromPage", "LoadSettingsToPage", "CryptProtectData")),
    "project save/open/recovery": all(x in native_source for x in ("SaveProjectFile", "LoadProjectFile", "SaveProjectAs", "AutoSaveProject", "ConfirmPendingChanges")),
    "bulk import formats": all(x in native_source for x in ("ParseImport", ".csv", ".tsv", ".json", ".jsonl", ".ris", ".bib", "SplitJsonObjects")),
    "manual source-entry form": all(x in native_source for x in ("DrawManualEntryPage", "SaveManualRecord", "IDC_RECORD_TITLE")),
    "common research exports": all(x in native_source for x in ("ExportRecordCsv", "ExportRecordJson", "ExportRecordJsonl", "ExportRecordRis", "ExportRecordBib", "ExportGraph", "ExportHistory")),
    "drag-and-drop and keyboard workflows": all(x in native_source for x in ("DragAcceptFiles", "WM_DROPFILES", "CreateAcceleratorTableW", "IDC_IMPORT_NOTES")),
    "first-time-user guidance": all(x in native_source for x in ("DrawHomePage", "DrawImportPage", "ShowGuide")),
    "project-record browser": all(x in native_source for x in ("DrawRecordsPage", "VisibleRecordIndices", "IDC_RECORD_SEARCH", "SaveManualRecord")),
    "record filtering and deletion": all(x in native_source for x in ("IDC_RECORD_SEARCH", "RecordKey", "رکورد از پروژه حذف شود")),
    "project/record snapshot separation": "Project frequencies and bundled-snapshot frequencies remain separate" in (root / "windows" / "README.md").read_text(encoding="utf-8"),
    "project-level graph recompute": all(x in native_source for x in ("BuildProjectGraphData", "BuildProjectGraphAsync", "ProjectGraphWorker", "WM_GKE_PROJECT_GRAPH_RESULT", "DrawProjectGraphPage")),
    "project graph provenance and snapshot separation": all(x in native_source for x in ("supporting_record_ids", "source_keyword", "text_candidate", "global_snapshot_node_id", "document_level_cooccurrence")),
    "project graph stale revision guard": all(x in native_source for x in ("g_projectRevision", "result->revision!=g_projectRevision", "MarkProjectGraphStale")),
    "project graph export formats": all(x in native_source for x in ("ExportProjectGraph", "project_document_frequency", "claim_boundary")),
    "legacy user-settings migration": all(x in native_source for x in ("GKE_NATIVE_CONFIG_1", "GKE_NATIVE_CONFIG_2", "legacyConfig")),
    "no browser shell launch in source": not any(x in native_code for x in ("ShellExecuteW", "CreateProcessW", "WebView")),
}
for name, ok in source_checks.items():
    print(f"{'PASS' if ok else 'FAIL'}  {name}")

size = exe.stat().st_size
print(f"INFO  file size: {size:,} bytes")
print(f"INFO  sha256: {__import__('hashlib').sha256(exe.read_bytes()).hexdigest()}")

if not all(checks.values()) or found or not all(resource_version_checks.values()) or not all(source_checks.values()):
    raise SystemExit(1)
