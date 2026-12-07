"""Install the optional local sentence encoder before building the interpreter."""
import hashlib
import json
import shutil
import tarfile
import tempfile
from pathlib import Path
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
hashes = json.loads((root / "scripts/encoder-hashes.json").read_text())
pack = root / "public/encoder-pack"
model = "https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/2c4055b12046f11709e9df2c122e59ffbdc2f900/"
runtime = "https://registry.npmjs.org/@huggingface/transformers/-/transformers-3.8.1.tgz"

def download(url, path):
    with urlopen(url, timeout=120) as src, path.open("wb") as dst:
        shutil.copyfileobj(src, dst)

def valid(path, digest):
    if not path.is_file():
        return False
    sha = hashlib.sha256()
    with path.open("rb") as f:
        for buf in iter(lambda: f.read(1024 * 1024), b""):
            sha.update(buf)
    return sha.hexdigest() == digest

pack.mkdir(exist_ok=True)
marker = pack / "ready.json"
if marker.exists():
    marker.unlink()
with tempfile.TemporaryDirectory(dir=pack.parent, prefix=".encoder-") as tmp:
    tmp = Path(tmp)
    for name, digest in hashes.items():
        file = pack / name
        if valid(file, digest):
            continue
        pending = tmp / "download"
        if name.startswith("model/"):
            download(model + name[6:], pending)
        else:
            archive = tmp / "runtime.tgz"
            if not archive.exists():
                download(runtime, archive)
            with tarfile.open(archive) as tgz:
                member = "package/" + (name if name == "LICENSE" else "dist/" + name)
                with tgz.extractfile(member) as src, pending.open("wb") as dst:
                    shutil.copyfileobj(src, dst)
        if not valid(pending, digest):
            raise ValueError("Digest mismatch for " + name)
        file.parent.mkdir(parents=True, exist_ok=True)
        pending.replace(file)
    shutil.copyfile(root / "knowledge/full-topic-vectors.json", pack / "topic-vectors.json")
    pending = tmp / "ready.json"
    pending.write_text(json.dumps({"model":"paraphrase-multilingual-MiniLM-L12-v2","dtype":"int8"}))
    pending.replace(marker)
print("Encoder pack ready. Build the web app, then enable Extended in Settings.")
