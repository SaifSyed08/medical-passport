"""Project multilingual MiniLM embeddings of MedlinePlus vocabulary into a compact offline encoder.

Inputs: topic model JSON, a pinned ONNX encoder and its matching Hugging Face tokenizer.
Build dependencies: numpy, tokenizers and onnxruntime. No patient records or evaluation cases.
"""
import base64
import hashlib
import json
import sys
import re
import unicodedata
from collections import Counter, defaultdict
from html import unescape
from xml.etree import ElementTree
from zipfile import ZipFile
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

root = Path(__file__).resolve().parents[1] / "knowledge"
folder = Path(sys.argv[1])
topic_model = json.loads((root / "medline-topic-vectors.json").read_text())
archive = Path(sys.argv[2])
assert hashlib.sha256(archive.read_bytes()).hexdigest() == topic_model["sha256"]
with ZipFile(archive) as z:
    topics = ElementTree.fromstring(z.read(topic_model["archive"]))
spellings = defaultdict(Counter)
for topic in topics.findall("health-topic"):
    content = [topic.attrib["title"], topic.findtext("full-summary", "")] + [n.text or "" for n in topic.findall("also-called")]
    for paragraph in content:
        words = re.findall(r"[^\W_]+", unescape(re.sub(r"<[^>]+>", " ", paragraph)).lower())
        for word in words:
            key = "".join(c for c in unicodedata.normalize("NFKD", word) if not unicodedata.combining(c))
            if len(key) > 2:
                spellings[key][word] += 1
terms = sorted(set(topic_model["vectors"]) | {w for w, counts in spellings.items() if sum(counts.values()) >= 3})
def restore(term):
    return " ".join(spellings[w].most_common(1)[0][0] if spellings[w] else w for w in term.split())

options = ort.SessionOptions()
options.intra_op_num_threads = 3
session = ort.InferenceSession(str(folder / "model.onnx"), options, providers=["CPUExecutionProvider"])
tokenizer = Tokenizer.from_file(str(folder / "tokenizer.json"))
tokenizer.enable_padding(pad_id=1, pad_token="<pad>")
tokenizer.enable_truncation(max_length=64)
rng = np.random.default_rng(37)
# A seeded orthonormal projection preserves most of the cosine geometry while
# bounding client storage. Each row is quantized separately.
projection, _ = np.linalg.qr(rng.normal(size=(384, 96)).astype(np.float32))
chunks = []
for offset in range(0, len(terms), 64):
    batch = tokenizer.encode_batch([restore(t) for t in terms[offset:offset+64]])
    ids = np.array([e.ids for e in batch], dtype=np.int64)
    masks = np.array([e.attention_mask for e in batch], dtype=np.int64)
    outputs = session.run(None, dict(input_ids=ids, attention_mask=masks, token_type_ids=np.zeros_like(ids)))[0]
    means = (outputs * masks[:, :, None]).sum(axis=1) / masks.sum(axis=1)[:,None]
    pooled = np.einsum("ij,jk->ik", means, projection, optimize=False)
    if not np.isfinite(pooled).all():
        raise ArithmeticError("Invalid projected embedding")
    chunks.append(np.round(127 * pooled / np.maximum(abs(pooled).max(axis=1,keepdims=True),1e-9)).astype(np.int8))
data = np.concatenate(chunks).tobytes()
out = dict(model="Xenova/paraphrase-multilingual-MiniLM-L12-v2", revision="2c4055b12046f11709e9df2c122e59ffbdc2f900",
           weights_sha256=hashlib.sha256((folder/"model.onnx").read_bytes()).hexdigest(),
           tokenizer_sha256=hashlib.sha256((folder/"tokenizer.json").read_bytes()).hexdigest(),
           dimension=96, terms=terms, values=base64.b64encode(data).decode())
(root / "distilled-terms.json").write_text(json.dumps(out,ensure_ascii=False,separators=(",",":"))+"\n")
