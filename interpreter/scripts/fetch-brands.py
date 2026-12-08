#!/usr/bin/env python3
"""Fetch US brand names (RxNorm BN) for every ingredient in .cache/kb/atc.json, via NLM RxNav.

Development-time only. Output: .cache/kb/brands.json  {brand: [ingredient rxcui, ...]}
  python3 scripts/fetch-brands.py
Multi-ingredient brands (Percocet = oxycodone + acetaminophen) list every ingredient.
"""
import json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.join(os.path.dirname(__file__), "..", ".cache", "kb")
atc = json.load(open(os.path.join(HERE, "atc.json")))
ids = sorted({m["rxcui"] for ms in atc["members"].values() for m in ms if m["tty"] == "IN"})

def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                return json.load(r)
        except Exception:
            if i == tries - 1: raise
            time.sleep(1.5 * (i + 1))

def brands(rxcui):
    time.sleep(0.06)
    d = get(f"https://rxnav.nlm.nih.gov/REST/rxcui/{rxcui}/related.json?tty=BN")
    groups = (d.get("relatedGroup") or {}).get("conceptGroup") or []
    return rxcui, [c["name"] for g in groups for c in g.get("conceptProperties", [])]

out = {}
with ThreadPoolExecutor(8) as pool:
    for i, (rxcui, names) in enumerate(pool.map(brands, ids)):
        for n in names: out.setdefault(n, []).append(rxcui)
        if i % 500 == 0: print(f"{i}/{len(ids)}", file=sys.stderr)
json.dump({"fetched": time.strftime("%Y-%m-%d"), "brands": out}, open(os.path.join(HERE, "brands.json"), "w"))
print(f"{len(out)} brands for {len(ids)} ingredients")
