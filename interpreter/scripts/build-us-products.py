"""Build compact offline brand -> RxNorm ingredient edges from openFDA's NDC download.
Supply the public drug-ndc JSON ZIP(s) for one release. Ambiguous and incompletely
mapped brands are excluded across all supplied records.
"""
import json
import sys
import unicodedata
from pathlib import Path
from zipfile import ZipFile
from collections import defaultdict

root = Path(__file__).resolve().parents[1] / "knowledge"
ids = json.loads((root / "ingredients.json").read_text())
def norm(s):
    text = ''.join(c for c in unicodedata.normalize('NFKD', s.lower()) if not unicodedata.combining(c))
    return ' '.join(''.join(c if c.isalnum() else ' ' for c in text).split())
brands = {}
blocked = set()
classes = defaultdict(dict)
for archive in sys.argv[1:]:
    with ZipFile(archive) as z:
        data = json.loads(z.read(z.namelist()[0]))
    for row in data['results']:
        if row.get("product_type") not in ["HUMAN PRESCRIPTION DRUG", "HUMAN OTC DRUG"]: continue
        brand = norm(row.get("brand_name", ""))
        if not (4 <= len(brand) <= 80) or brand in blocked: continue
        substances = row.get("active_ingredients", [])
        ingredients = {ids.get(s.get("name", "").lower()) for s in substances}
        if None in ingredients or not ingredients:
            blocked.add(brand)
            continue
        edge = sorted(ingredients)
        if brand in brands and brands[brand][0] != edge:
            blocked.add(brand)
            continue
        if brand not in brands:
            brands[brand] = [edge, row["product_ndc"]]
        if len(substances) == 1:
            for epc in row.get("openfda", {}).get("pharm_class_epc", []):
                classes[next(iter(ingredients))].setdefault(epc, row["product_ndc"])
for name in blocked: brands.pop(name, None)
result = dict(updated=data['meta']['last_updated'], brands=brands,
              classes={k: v for k,v in classes.items() if v})
(root / 'us-products.json').write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':'),sort_keys=True)+'\n')
print(len(brands), 'brand entries;', len(result['classes']), 'ingredients with EPC classifications')
