#!/usr/bin/env python3
"""Package the built standalone page using only the Python standard library."""
from pathlib import Path
import sys
import zipfile

folder = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "dist"
files = ("index.html", ".nojekyll", "LICENSES.txt", "README.txt")
for name in files:
    if not (folder / name).is_file():
        raise SystemExit(f"Missing build output: {folder / name}; run npm run build first")
archive = folder / "character-atelier-pages.zip"
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as bundle:
    for name in files:
        bundle.write(folder / name, arcname=name)
with zipfile.ZipFile(archive) as bundle:
    assert bundle.testzip() is None
print(f"Pages archive: {archive} ({archive.stat().st_size / 1024 / 1024:.1f} MiB)")
