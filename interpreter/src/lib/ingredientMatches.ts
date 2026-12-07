import products from "../../knowledge/us-products.json" with { type: "json" };
import ingredients from "../../knowledge/ingredients.json" with { type: "json" };
import { mentionIntent } from "../../server/mentionIntent.mjs";
import type { ContextResult } from "./api.ts";

const brands: Readonly<Record<string, (string[] | string)[]>> = products.brands;
const ingredientIds: Readonly<Record<string, string>> = ingredients;
const normalize = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const classes: Readonly<Record<string, Record<string,string>>> = products.classes;
const nsaid = "Nonsteroidal Anti-inflammatory Drug [EPC]";

function recordedClass(substance: string) {
  // Require an explicit class in the allergy entry. A recorded reaction to one
  // ingredient alone is insufficient to establish a class allergy.
  if (/\b(?:nsaids?|aines?|nonsteroidal anti inflammatory drugs?|antiinflamatorios no esteroideos)\b/i.test(substance)) return nsaid;
  return null;
}

const maxWords = 12;
type Hit = { ids: string[]; source: string; name: string; intent: string };

function matches(text: string): Hit[] {
  const words = [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
  const hits: Hit[] = [];
  for (let i = 0; i < words.length; i++) {
    for (let end = Math.min(words.length, i + maxWords); end > i; end--) {
      const start = words[i].index!;
      const last = words[end - 1];
      const stop = last.index! + last[0].length;
      const name = text.slice(start, stop);
      if (/[.;!?]/.test(name)) continue;
      const key = normalize(name);
      if (key.length < 4) continue;
      const ingredient = Object.hasOwn(ingredientIds, key) ? ingredientIds[key] : "";
      const brand = Object.hasOwn(brands, key) ? brands[key] : undefined;
      if (!ingredient && !brand) continue;
      const ids = ingredient ? [ingredient] : brand![0] as string[];
      hits.push({ ids, source: ingredient ? `RxCUI ${ingredient}` : `openFDA NDC ${brand![1]}`,
        name, intent: mentionIntent(text, start, stop) });
      i = end - 1;
      break;
    }
  }
  return hits;
}

export function ingredientMatches(record: object, text: string, lang: string): ContextResult["items"] {
  const hits = matches(text);
  if (!hits.length) return [];
  const result: ContextResult["items"] = [];
  for (const section of ["allergies", "medications"] as const) {
    const rows = (record as Record<string, unknown>)[section];
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      const label = section === "allergies" ? row?.substance : row?.generic || row?.name;
      if (typeof row?.id !== "string" || typeof label !== "string") continue;
      const key = normalize(label);
      const id = Object.hasOwn(ingredientIds, key) ? ingredientIds[key] : undefined;
      const family = section === "allergies" && recordedClass(key);
      if (!id && !family) continue;
      const classFor = (h: Hit) => family && h.ids.find(i => Object.hasOwn(classes, i) && Object.hasOwn(classes[i], family));
      const applies = (h: Hit) => Boolean((id && h.ids.includes(id)) || classFor(h));
      const hit = hits.find(h => applies(h) && !["avoided", "past"].includes(h.intent)) || hits.find(applies);
      if (!hit) continue;
      const allergy = section === "allergies";
      const level = allergy && !["avoided", "past"].includes(hit.intent) ? "alert" : "relevant";
      const member = classFor(hit);
      const evidence = member && family ? `${hit.source} · ${family} · NDC ${classes[member][family]}` : hit.source;
      const explanation = member ? (lang === "es" ? "Clase registrada en la alergia" : "Matched the documented allergy class") : lang === "es" ? "Coincidencia con el ingrediente registrado" : "Matched the ingredient in this record";
      result.push({ id: row.id, title: allergy ? label : row.name || label,
        detail: allergy ? row.reaction || "" : row.dose || "", level,
        why: `${explanation}: ${hit.name} · ${evidence}` });
    }
  }
  return result;
}
