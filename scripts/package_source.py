#!/usr/bin/env python3
"""Create a sanitized source archive for a tagged GKE GitHub release.

The archive includes source code, public UI assets, reviewed reference taxonomies,
tests and generated dashboard/native snapshots. It intentionally excludes raw
harvests, private checkpoints, runtime configuration, credentials and binaries.
"""
from __future__ import annotations

import argparse
import re
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION_MATCH = re.search(r'(?m)^version = "([^"]+)"$', (ROOT / "pyproject.toml").read_text(encoding="utf-8"))
if not VERSION_MATCH:
    raise RuntimeError("Could not read project version from pyproject.toml")
VERSION = VERSION_MATCH.group(1)
INCLUDE = (
    "README.md",
    "LICENSE",
    "CHANGELOG.md",
    "pyproject.toml",
    "requirements.txt",
    ".gitignore",
    ".gitattributes",
    "CITATION.cff",
    "CONTRIBUTING.md",
    "SECURITY.md",
    "CODE_OF_CONDUCT.md",
    "docs",
    "src",
    "tests",
    "scripts",
    "windows",
    "web",
    "android",
    "data/reference",
    ".github",
)
EXCLUDED_DIRS = {
    ".git", ".venv", ".pytest_cache", ".mypy_cache", "__pycache__",
    "node_modules", ".gradle", ".kotlin", "build", "dist", "logs",
    "raw", "processed", "state", ".ollama", "ollama-models",
}
EXCLUDED_SUFFIXES = {
    ".pyc", ".pyo", ".o", ".obj", ".exe", ".apk", ".aab", ".dll",
    ".so", ".dylib", ".zip", ".7z", ".tar", ".gz", ".db", ".sqlite",
}
EXCLUDED_NAMES = {
    ".env", ".env.local", ".env.production", ".env.development",
    "secrets.json", "credentials.json", "windows_native.dat",
    "mobile_api.env", "openalex.env",
}


def safe_path(path: Path) -> bool:
    rel = path.relative_to(ROOT)
    if any(part in EXCLUDED_DIRS for part in rel.parts):
        return False
    if path.name in EXCLUDED_NAMES or path.name.endswith(".env") or path.name.startswith(".env."):
        return False
    if path.suffix.casefold() in EXCLUDED_SUFFIXES:
        return False
    lowered = path.name.casefold()
    if any(word in lowered for word in ("secret", "credential", "private_key", "access_token")):
        return False
    return path.is_file()


def collect_files() -> list[Path]:
    found: set[Path] = set()
    for item in INCLUDE:
        path = ROOT / item
        if not path.exists():
            continue
        if path.is_file():
            if safe_path(path):
                found.add(path)
            continue
        for file in path.rglob("*"):
            if safe_path(file):
                found.add(file)
    return sorted(found)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default=f"dist/GKE-Source-v{VERSION}.zip")
    args = parser.parse_args()
    output = Path(args.output)
    if not output.is_absolute():
        output = ROOT / output
    output.parent.mkdir(parents=True, exist_ok=True)
    files = collect_files()
    if not files:
        raise SystemExit("No source files were collected.")
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for file in files:
            archive.write(file, file.relative_to(ROOT).as_posix())
    print(f"Created {output.relative_to(ROOT) if output.is_relative_to(ROOT) else output}")
    print(f"Files: {len(files):,}")
    print(f"Bytes: {output.stat().st_size:,}")
    print(f"Excluded: raw/processed corpora, checkpoints, local config, secrets and binaries")


if __name__ == "__main__":
    main()
