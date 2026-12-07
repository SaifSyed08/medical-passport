#!/usr/bin/env python3
"""Fetch the WHO ATC hierarchy as NLM RxClass exposes it (ATC1-4 classes, ingredient members with ATC5 codes).

Development-time only. Output: .cache/kb/atc.json, read by scripts/build-kb.mjs.
  python3 scripts/fetch-atc.py
Source: https://rxnav.nlm.nih.gov (RxClass API). ATC is (c) WHO Collaborating Centre; RxClass redistributes
class names and memberships for reference use. Check WHO's terms before shipping the codes commercially.
"""
import json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

API = "https://rxnav.nlm.nih.gov/REST/rxclass"
OUT = os.path.join(os.path.dirname(__file__), "..", ".cache", "kb", "atc.json")

def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                return json.load(r)
        except Exception as e:  # rate limits and transient errors
            if i == tries - 1: raise
            time.sleep(1.5 * (i + 1))

classes = get(f"{API}/allClasses.json?classTypes=ATC1-4")["rxclassMinConceptList"]["rxclassMinConcept"]
names = {c["classId"]: c["className"] for c in classes if c["classId"] != "0"}
level4 = sorted(k for k in names if len(k) == 5)

def members(code):
    time.sleep(0.06)
    d = get(f"{API}/classMembers.json?classId={code}&relaSource=ATC&ttys=IN+PIN+MIN")
    out = []
    for m in (d.get("drugMemberGroup") or {}).get("drugMember", []):
        attrs = {a["attrName"]: a["attrValue"] for a in m.get("nodeAttr", [])}
        mc = m["minConcept"]
        out.append({"rxcui": mc["rxcui"], "name": mc["name"], "tty": mc["tty"], "atc5": attrs.get("SourceId", "")})
    return code, out

with ThreadPoolExecutor(8) as pool:
    result = {}
    for i, (code, ms) in enumerate(pool.map(members, level4)):
        result[code] = ms
        if i % 100 == 0: print(f"{i}/{len(level4)}", file=sys.stderr)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump({"fetched": time.strftime("%Y-%m-%d"), "source": API, "classes": names, "members": result}, open(OUT, "w"))
print(f"{len(level4)} ATC level-4 classes, {sum(len(v) for v in result.values())} memberships -> {OUT}")
