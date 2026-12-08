"""Fit a sparse cross-lingual Explicit Semantic Analysis index from NLM MedlinePlus.

Input: the English/Spanish health-topic XML ZIP from https://medlineplus.gov/xml.html.
Output: a quantized token-to-topic projection. No patient data enters model fitting.
Usage: python3 scripts/build-topic-embeddings.py /path/to/mplus_topics_compressed_YYYY-MM-DD.zip
"""
from collections import Counter, defaultdict
from hashlib import sha256
from html import unescape
from math import log
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile
import json
import re
import sys
import unicodedata


def tokens(text):
    text = unescape(re.sub(r"<[^>]+>", " ", text)).lower()
    text = "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c))
    return re.findall(r"[a-z0-9]+", text)


def contribute(target, text, weight, phrases):
    words = tokens(text)
    features = Counter(w for w in words if len(w) > 2)
    if phrases:
        for size in (2, 3):
            features.update(" ".join(words[i:i+size]) for i in range(len(words)-size+1))
    for term, count in features.items():
        target[term] += weight * (1 + log(count))


def build(source):
    with ZipFile(source) as archive:
        name, = [n for n in archive.namelist() if n.endswith(".xml")]
        root = ElementTree.fromstring(archive.read(name))
    topics = {t.attrib["id"]: t for t in root.findall("health-topic")}
    postings = defaultdict(list)
    axes = []
    for native in sorted(topics.values(), key=lambda t: int(t.attrib["id"])):
        if native.get("language") != "English":
            continue
        partner = native.find("language-mapped-topic[@language='Spanish']")
        if partner is None or partner.get("id") not in topics:
            continue
        axis = len(axes)
        axes.append(int(native.attrib["id"]))
        terms = Counter()
        for topic in (native, topics[partner.get("id")]):
            contribute(terms, topic.attrib["title"], 18, True)
            for tag in ("also-called", "see-reference", "mesh-heading/descriptor"):
                for node in topic.findall(tag):
                    contribute(terms, node.text or "", 7, True)
            contribute(terms, topic.findtext("full-summary", ""), 1, False)
        for term, weight in terms.items():
            postings[term].append((axis, weight))

    vectors = {}
    for term, occurrences in sorted(postings.items()):
        df = len(occurrences)
        if df > len(axes) * 0.07 or len(term) > 65:
            continue
        # Single incidental words in a summary are unreliable descriptors.
        best = sorted(occurrences, key=lambda item: (-item[1], item[0]))[:8]
        if best[0][1] < 1.65:
            continue
        idf = log((len(axes)+1)/(1+df))
        encoded = []
        for axis, strength in best:
            if strength < 1.65 or strength < best[0][1] / 8:
                continue
            encoded.extend([axis, min(255, round(5 * idf * log(1+strength)))])
        if encoded:
            vectors[term] = encoded
    return dict(source="MedlinePlus.gov English and Spanish health topics",
                archive=name, sha256=sha256(source.read_bytes()).hexdigest(),
                axes=axes, vectors=vectors)


if __name__ == "__main__":
    model = build(Path(sys.argv[1]))
    destination = Path(__file__).resolve().parents[1] / "knowledge/medline-topic-vectors.json"
    destination.write_text(json.dumps(model, separators=(",", ":")) + "\n")
    print(f"{len(model['axes'])} aligned topics; {len(model['vectors'])} features; {destination.stat().st_size} bytes")
