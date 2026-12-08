"""Materialize offline joins from the same pinned inputs used by the client build."""
import json
import sqlite3
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "knowledge"
load = lambda name: json.loads((root / name).read_text())
target = Path(sys.argv[1])
if target.exists():
    raise FileExistsError(target)
ingredients = load("ingredients.json")
us = load("us-products.json")
mx = load("mexico-2025.json")
with sqlite3.connect(target) as db:
    db.executescript("""
        PRAGMA foreign_keys=ON;
        CREATE TABLE ingredient(rxcui TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL);
        CREATE TABLE product(country TEXT, id TEXT, brand TEXT NOT NULL, source TEXT NOT NULL,
          formulation TEXT, printed_ingredient TEXT, PRIMARY KEY(country,id,brand));
        CREATE TABLE composition(country TEXT, id TEXT, brand TEXT, rxcui TEXT REFERENCES ingredient,
          PRIMARY KEY(country,id,brand,rxcui), FOREIGN KEY(country,id,brand) REFERENCES product);
        CREATE TABLE classification(rxcui TEXT REFERENCES ingredient, epc TEXT, source_ndc TEXT NOT NULL, PRIMARY KEY(rxcui,epc));
        CREATE TABLE label_candidate(rxcui TEXT REFERENCES ingredient, set_id TEXT, version TEXT,
          applicability TEXT, evidence TEXT, status TEXT, source TEXT);
        CREATE INDEX product_name ON product(brand COLLATE NOCASE);
        CREATE INDEX ingredient_products ON composition(rxcui);
    """)
    db.executemany("INSERT INTO ingredient VALUES (?,?)", [(v,k) for k,v in ingredients.items()])
    for name,(rx,ndc) in us["brands"].items():
        db.execute("INSERT INTO product VALUES (?,?,?,?,?,?)",("US",ndc,name,"openFDA NDC "+us["updated"],None,None))
        db.executemany("INSERT INTO composition VALUES (?,?,?,?)",[("US",ndc,name,i) for i in rx])
    for p in mx["registrations"]:
        key=("MX",p["registration"],p["brand"])
        db.execute("INSERT INTO product VALUES (?,?,?,?,?,?)",(*key,mx["source"]+"#page="+str(p["page"]),p["form"],p["ingredient"]))
        for part in p["ingredient"].split("/"):
            rx=ingredients.get(part.strip().lower())
            if rx: db.execute("INSERT OR IGNORE INTO composition VALUES (?,?,?,?)",(*key,rx))
    db.executemany("INSERT INTO classification VALUES (?,?,?)", [(i,c,ndc) for i,vals in us["classes"].items() for c,ndc in vals.items()])
    db.executemany("INSERT INTO label_candidate VALUES (?,?,?,?,?,?,?)",[(r["rxcui"],r["set_id"],r["label_version"],r["applicability"],r["evidence"],r["verification_status"],r["source"]) for r in load("candidate-rules.json")])
    assert not list(db.execute("pragma foreign_key_check"))
