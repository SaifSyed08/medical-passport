"""Import the seven-column 2025 COFEPRIS alopáticos publication. Requires PyMuPDF."""
import json
import re
import sys
from pathlib import Path
import pymupdf

source = "https://www.gob.mx/cms/uploads/attachment/file/1096703/Alop_ticos_2025.pdf"
rows = []
for page in pymupdf.open(sys.argv[1]):
    for table in page.find_tables().tables:
        for cells in table.extract():
            if len(cells) != 7 or not re.fullmatch(r"\d+M2025", (cells[0] or "").strip()):
                continue
            registration, _, brand, ingredient, _, form, valid = [" ".join((s or "").split()) for s in cells]
            if not all([brand, ingredient]):
                continue
            rows.append(dict(registration=registration, brand=brand, ingredient=ingredient, form=form, expiry=valid, page=page.number+1))
if not rows or len({r["registration"] for r in rows}) != len(rows):
    raise ValueError("Empty or duplicate registrations")
target = Path(__file__).resolve().parents[1] / "knowledge/mexico-2025.json"
target.write_text(json.dumps(dict(source=source, registrations=rows), ensure_ascii=False, indent=2)+"\n")
print(len(rows), "registrations imported")
