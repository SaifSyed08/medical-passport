"""Build the offline catalog from a downloaded RxNav allconcepts.json?tty=IN response."""
import json
import sqlite3
import sys
from pathlib import Path

source = "https://rxnav.nlm.nih.gov/REST/allconcepts.json?tty=IN"
rows = json.loads(Path(sys.argv[1]).read_text())["minConceptGroup"]["minConcept"]
root = Path(__file__).resolve().parents[1] / "knowledge"
with sqlite3.connect(root / "ingredients.sqlite") as db:
    db.execute("CREATE TABLE IF NOT EXISTS ingredient (rxcui TEXT PRIMARY KEY, name TEXT NOT NULL, source TEXT NOT NULL)")
    db.execute("DELETE FROM ingredient")
    db.executemany("INSERT INTO ingredient VALUES (?, ?, ?)",
                   [(item["rxcui"], item["name"], source) for item in rows if item["tty"] == "IN"])
    pairs = db.execute("SELECT lower(name), rxcui FROM ingredient ORDER BY name").fetchall()
(root / "ingredients.json").write_text(json.dumps(dict(pairs), ensure_ascii=False, separators=(",", ":")) + "\n")
