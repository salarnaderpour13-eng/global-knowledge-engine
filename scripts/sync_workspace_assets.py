#!/usr/bin/env python3
"""Copy the shared web workspace into the Android app's packaged assets."""
from pathlib import Path
import hashlib
import shutil

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
ANDROID = ROOT / "android" / "app" / "src" / "main" / "assets" / "gke"
FILES = ["index.html", "styles.css", "app.js", "i18n.js", "toolbar.js", "data/gke-dashboard.js"]

for relative in FILES:
    source = WEB / relative
    destination = ANDROID / relative
    if not source.is_file():
        raise SystemExit(f"Missing web asset: {source}")
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, destination)
    source_hash = hashlib.sha256(source.read_bytes()).hexdigest()
    target_hash = hashlib.sha256(destination.read_bytes()).hexdigest()
    if source_hash != target_hash:
        raise SystemExit(f"Asset copy verification failed: {relative}")
    print(f"synced {relative} ({source.stat().st_size:,} bytes) sha256={source_hash[:12]}")
