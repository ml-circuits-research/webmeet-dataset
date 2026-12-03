"""Download the six pinned data files, verify bytes, then install atomically."""
import hashlib
import json
import os
import shutil
import tempfile
import urllib.request
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[2]/'soplang-nlu/.local-data/official/real-import'
for name, spec in json.loads((here/'files.json').read_text()).items():
    path = root/name
    path.parent.mkdir(exist_ok=True,parents=True)
    if path.exists():
        with path.open('rb') as existing:
            if hashlib.file_digest(existing,'sha256').hexdigest() == spec['sha256']:
                continue
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as temp:
        with urllib.request.urlopen(spec['url']+'?download=true',timeout=180) as response:
            shutil.copyfileobj(response,temp)
    tmp = Path(temp.name)
    try:
        with tmp.open('rb') as f:
            if hashlib.file_digest(f,'sha256').hexdigest() != spec['sha256']:
                raise ValueError('File checksum mismatch for '+name)
        os.replace(tmp,path)
    finally:
        tmp.unlink(missing_ok=True)
