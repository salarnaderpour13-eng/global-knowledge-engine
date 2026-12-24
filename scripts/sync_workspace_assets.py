#!/usr/bin/env python3
"""Copy the shared web workspace into the Android app's packaged assets."""
from pathlib import Path
import hashlib
import shutil

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
ANDROID = ROOT / "android" / "app" / "src" / "main" / "assets" / "gke"
FILES = ["index.html", "styles.css", "app.js", "atlas.js", "i18n.js", "toolbar.js", "favicon.svg", "data/gke-dashboard.js", "data/claim_review_queue.json", "data/claim_review_queue.js", "data/language-index-part-0.js", "data/language-index-part-1.js", "data/language-index-part-2.js", "data/language-index-part-3.js", "vendor/pdfjs/LICENSE"]

FILES += [str(path.relative_to(WEB)) for path in sorted((WEB / "vendor/pdfjs/parts").glob("*.b64"))]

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

manifest = WEB / "data" / "language-index-manifest.js"
target = ANDROID / "data" / manifest.name
target.write_bytes(manifest.read_bytes())
if target.read_bytes() != manifest.read_bytes():
    raise SystemExit("asset parity check failed: language-index-manifest.js")
print(f"synced {manifest.name} ({manifest.stat().st_size:,} bytes)")
