// What a saved medicine is made of, and whether any of it runs into the patient's allergies (Saif's MedsCards.tsx):
// the active ingredients from the generic name, loose word matching across English and Spanish, and a category.
import type { Strings } from "./i18n";
import type { Equivalent } from "./medicines";

type Allergy = { substance: string };

/** Lower case, accents and punctuation gone: "Losartán" and "losartan" match. */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");

/** The active ingredients, from the generic: "ibuprofen + paracetamol" gives two. */
export function ingredients(eq: Equivalent): string[] {
  const g = (eq.generic || eq.local_name || "").replace(/\s*\([^)]*\)/g, "").trim();
  const parts = g.split(/\s*(?:\+|,|\/|\band\b|\bwith\b|\bcon\b|\by\b)\s*/i).map(s => s.trim()).filter(Boolean);
  return parts.map(p => p.charAt(0).toUpperCase() + p.slice(1));
}

// Word stems for loose matching across English and Spanish ("amoxicillin" and "amoxicilina" share "amoxic").
const STOP = new Set(["class", "antibiotic", "antibiotico", "fruit", "fruta", "with", "other", "otro", "contrast", "medio", "dose", "dosis", "tablet", "tableta", "nasal", "powder", "inhaler", "inhalador"]);
function stems(s: string): string[] {
  return String(s || "")
    .split(/[^\p{L}\p{N}]+/u)
    .map(w => norm(w).replace(/e?s$/, ""))
    .filter(w => w.length >= 4 && !STOP.has(w))
    .map(w => w.slice(0, 6));
}

/** The patient's allergy an ingredient runs into, if any (simple word matching, plus the drug's class). */
function allergyFor(text: string, allergies: Allergy[], drugClass = ""): Allergy | undefined {
  const mine = new Set([...stems(text), ...stems(drugClass)]);
  if (!mine.size) return undefined;
  return allergies.find(a => stems(a.substance).some(s => mine.has(s)));
}

/** Ingredients with the allergy each one hits. The class (e.g. "penicillin") counts against a single ingredient. */
export function checkedIngredients(eq: Equivalent, allergies: Allergy[]) {
  const list = ingredients(eq);
  const full = `${eq.generic} ${eq.local_name}`;
  return list.map((name, i) => ({ name, allergy: allergyFor(list.length === 1 ? full : name, allergies, list.length === 1 || i === 0 ? eq.drug_class : "") }));
}

// Categories for the chip, from the generic (the server usually leaves drug_class empty).
const CATEGORIES: [RegExp, keyof Strings][] = [
  [/aspirin.*low|low.?dose.*aspirin|acetilsalic.*100|clopidogrel|atorvastatin|simvastatin|statin/i, "medsCatHeart"],
  [/dextromethorphan|pseudoephedrine|phenylephrine|guaifenesin|chlorphenamine|chlorpheniramine|cold|flu/i, "medsCatCold"],
  [/acetaminophen|paracetamol|ibuprofen|naproxen|metamizol|dipyrone|ketorolac|diclofenac|aspirin|nsaid|analges|tramadol/i, "medsCatPain"],
  [/salbutamol|albuterol|budesonide|fluticasone|montelukast|salmeterol|formoterol|ipratropium/i, "medsCatBreathing"],
  [/insulin|metformin|glucagon|sitagliptin|glipizide|glibenclamide|empagliflozin|dapagliflozin|semaglutide/i, "medsCatDiabetes"],
  [/losartan|lisinopril|enalapril|amlodipine|valsartan|hydrochlorothiazide|metoprolol|captopril/i, "medsCatPressure"],
  [/cillin|cef|ceph|mycin|floxacin|cycline|trimethoprim|sulfa|penicillin|antibiotic|metronidazole/i, "medsCatAntibiotic"],
  [/epinephrine|adrenalin|cetirizine|loratadine|fexofenadine|diphenhydramine|antihistamine/i, "medsCatAllergy"],
  [/hyoscine|butylbromide|omeprazole|pantoprazole|loperamide|ondansetron|ranitidine|famotidine/i, "medsCatStomach"],
];

export function categoryOf(eq: Equivalent, t: Strings): string {
  const text = `${eq.home_name} ${eq.generic} ${eq.drug_class}`;
  const hit = CATEGORIES.find(([re]) => re.test(text));
  return hit ? (t[hit[1]] as string) : "";
}
