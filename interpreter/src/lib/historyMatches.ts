import ingredients from "../../knowledge/ingredients.json" with { type: "json" };
import type { ContextResult } from "./api.ts";

const ingredientIds: Readonly<Record<string, string>> = ingredients;
const aliases = [
  ["asthma", "asma"],
  ["hypertension", "high blood pressure", "hipertension", "presion alta"],
  ["diabetes", "diabetes mellitus"],
  ["chronic kidney disease", "enfermedad renal cronica"],
  ["back pain", "dolor de espalda", "lumbalgia"],
  ["anemia", "anaemia"],
];
const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const contains = (text: string, term: string) => term.length > 1 && text.includes(` ${term} `);

export function historyMatches(record: object, text: string, doctorLang: string): ContextResult["items"] {
  const line = ` ${normalize(text)} `;
  const result: ContextResult["items"] = [];
  const sections = record as Record<string, unknown>;
  for (const section of ["allergies", "conditions"]) {
    const rows = sections[section];
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      const name = row?.name || row?.substance;
      if (typeof name !== "string" || typeof row.id !== "string") continue;
      const term = normalize(name);
      const id = section === "allergies" && Object.hasOwn(ingredientIds, name.toLowerCase()) && ingredientIds[name.toLowerCase()];
      const related = section === "conditions" && aliases.some(group =>
        group.some(alias => contains(` ${term} `, alias)) && group.some(alias => contains(line, alias)));
      const exact = (section === "conditions" || id) && contains(line, term);
      if (!exact && !related) continue;
      result.push({
        id: row.id, level: "relevant", title: name, detail: row.note || row.reaction || "",
        why: (doctorLang === "es" ? "Entrada del expediente" : "From the patient’s record") + (id ? ` · RxCUI ${id}` : ""),
      });
    }
  }
  return result;
}
