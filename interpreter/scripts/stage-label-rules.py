"""Turn extractor proposals and an openFDA label export into evidence-linked review candidates.

Usage: python3 scripts/stage-label-rules.py labels.json proposals.json > candidates.json
Proposals can come from a development-time model. A proposed severity or precaution
is never a clinical verification. Run against public labeling only.
"""
import hashlib
import json
import sys
from pathlib import Path

def load(path):
    return json.loads(Path(path).read_text())

def stage(labels, proposals, ingredients):
    by_id = {label["id"]: label for label in labels["results"]}
    required = ("ingredient", "rxcui", "condition", "severity", "applicability", "precaution", "section", "evidence")
    candidates = []
    for proposal in proposals:
        fields = {key: proposal[key] for key in required}
        if any(not isinstance(value, str) or not value.strip() for value in fields.values()):
            raise ValueError("Incomplete proposal")
        label = by_id[proposal["label_id"]]
        ingredient = fields["ingredient"].casefold()
        if ingredients.get(ingredient) != fields["rxcui"]:
            raise ValueError("Unknown ingredient identifier")
        if ingredient not in [item.casefold() for item in label.get("openfda", {}).get("substance_name", [])]:
            raise ValueError("Ingredient absent from this label's substance list")
        paragraphs = label.get(fields["section"], [])
        if not isinstance(paragraphs, list) or not any(fields["evidence"] in p for p in paragraphs):
            raise ValueError("Quoted evidence absent from the stated section")
        candidates.append(dict(fields, source="https://api.fda.gov/drug/label.json?search=id:" + label["id"],
                               set_id=label["set_id"], label_version=label["version"],
                               effective_time=label["effective_time"],
                               evidence_sha256=hashlib.sha256(fields["evidence"].encode()).hexdigest(),
                               verification_status="pending clinical review"))
    return candidates

if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    result = stage(load(sys.argv[1]), load(sys.argv[2]), load(root / "knowledge/ingredients.json"))
    print(json.dumps(result, ensure_ascii=False, indent=2))
