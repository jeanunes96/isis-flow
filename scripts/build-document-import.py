"""Prepare pinned, local-only document import libraries before dotnet publish."""
import base64
import hashlib
import io
from pathlib import Path
import tarfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "src/IsisFlow.Web/wwwroot/vendor/document-import"
CACHE = ROOT / ".tools"
PACKAGES = [
    ("pdfjs-dist", "6.5.438", "vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA==",
     {"package/legacy/build/pdf.min.mjs": "pdf.min.mjs", "package/legacy/build/pdf.worker.min.mjs": "pdf.worker.min.mjs", "package/LICENSE": "PDFJS-LICENSE"}),
    ("mammoth", "1.13.0", "2cawcYFcP7ISfXbBcL9lmVgTNWo88v/52ND1gnywHtVT/pX0//puPnf0iMPV9ZgmuvNOE+zkIhDgZ9M2c2dDDg==",
     {"package/mammoth.browser.min.js": "mammoth.min.js", "package/LICENSE": "MAMMOTH-LICENSE"})
]
TARGET.mkdir(parents=True, exist_ok=True)
CACHE.mkdir(parents=True, exist_ok=True)
for name, version, digest, files in PACKAGES:
    cached = CACHE / f"{name}-{version}.tgz"
    if not cached.exists():
        with urllib.request.urlopen(f"https://registry.npmjs.org/{name}/-/{name}-{version}.tgz", timeout=60) as response:
            data = response.read()
        if base64.b64encode(hashlib.sha512(data).digest()).decode() != digest:
            raise RuntimeError(f"Integrity mismatch: {name}")
        cached.write_bytes(data)
    data = cached.read_bytes()
    if base64.b64encode(hashlib.sha512(data).digest()).decode() != digest:
        raise RuntimeError(f"Integrity mismatch: {name}")
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
        for member, output in files.items():
            # Extract only named files, never archive-supplied filesystem paths.
            (TARGET / output).write_bytes(archive.extractfile(member).read())
    print(f"Prepared {name} {version}")
