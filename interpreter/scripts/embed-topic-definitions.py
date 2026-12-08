"""Precompute definition embeddings for topics with explicit English/Spanish alignment.
Stores numeric vectors, topic IDs and unique NLM aliases. Clinical text is never generated.
Usage: python3 scripts/embed-topic-definitions.py <model folder> <MedlinePlus XML ZIP>
"""
import base64
import hashlib
import html
import json
from collections import defaultdict
from pathlib import Path
import re
import sys
import unicodedata
from xml.etree import ElementTree
from zipfile import ZipFile

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

root = Path(__file__).resolve().parents[1] / "knowledge"
reference = json.loads((root / "medline-topic-vectors.json").read_text())
archive = Path(sys.argv[2])
assert hashlib.sha256(archive.read_bytes()).hexdigest() == reference["sha256"]
with ZipFile(archive) as z:
    topics = {t.get("id"):t for t in ElementTree.fromstring(z.read(reference["archive"])).findall("health-topic")}
folder = Path(sys.argv[1])
options = ort.SessionOptions()
options.intra_op_num_threads = 3
session = ort.InferenceSession(str(folder/"model.onnx"), options, providers=["CPUExecutionProvider"])
tok = Tokenizer.from_file(str(folder/"tokenizer.json"))
tok.enable_truncation(max_length=128)
tok.enable_padding(pad_id=1,pad_token="<pad>")
projection, _ = np.linalg.qr(np.random.default_rng(37).normal(size=(384,96)).astype(np.float32))

def normalize(text):
    text = ''.join(c for c in unicodedata.normalize('NFKD', text.casefold()) if not unicodedata.combining(c))
    return ' '.join(re.findall(r'[a-z0-9]+',text))

def quantized(v):
    if not np.isfinite(v).all(): raise ValueError("Nonfinite embedding")
    return base64.b64encode(np.rint(127*v / max(abs(v).max(), 1e-9)).astype(np.int8).tobytes()).decode()

aliases = defaultdict(set)
examples = []
for axis in reference["axes"]:
    english = topics[str(axis)]
    partner = english.find("language-mapped-topic[@language='Spanish']")
    for t in (english, topics[partner.get("id")]):
        names = [t.get("title")] + [n.text for tag in ("also-called","see-reference","mesh-heading/descriptor") for n in t.findall(tag) if n.text]
        terms = [normalize(n) for n in names if len(normalize(n)) >= 3]
        for term in terms: aliases[term].add(axis)
        summary = html.unescape(re.sub("<[^>]+>", " ", t.findtext("full-summary","")))
        for sentence in re.split(r"(?<=[.!?])\s+|\n+",summary):
            sentence = " ".join(sentence.split())
            clean = " "+normalize(sentence)+" "
            if 7 <= len(clean.split()) <= 55 and not sentence.endswith("?") and any(" "+term+" " in clean for term in terms):
                examples.append((axis,sentence))
                break

compact, full = defaultdict(list), defaultdict(list)
for offset in range(0,len(examples),16):
    batch=examples[offset:offset+16]
    encoded=tok.encode_batch([s for _,s in batch])
    ids=np.array([e.ids for e in encoded],dtype=np.int64)
    mask=np.array([e.attention_mask for e in encoded],dtype=np.int64)
    y=session.run(None,dict(input_ids=ids,attention_mask=mask,token_type_ids=np.zeros_like(ids)))[0]
    pooled=(y*mask[:,:,None]).sum(axis=1)/mask.sum(axis=1)[:,None]
    for (axis,_),v in zip(batch,pooled):
        full[axis].append(quantized(v))
        compact[axis].append(quantized(np.einsum("i,ij->j",v,projection,optimize=False)))
anchors={k:next(iter(v)) for k,v in aliases.items() if len(v)==1}
(root/"topic-anchors.json").write_text(json.dumps(dict(aliases=anchors,vectors=compact),separators=(",",":"))+"\n")
(root/"full-topic-vectors.json").write_text(json.dumps(full,separators=(",",":"))+"\n")
print(len(anchors),"unambiguous terms;",len(full),"topics;",len(examples),"definition vectors")
