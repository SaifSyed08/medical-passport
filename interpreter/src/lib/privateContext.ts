import { contextByRules, localizeContextItems } from "../../server/rules.mjs";
import { patientDialogue } from "../../server/dialogueScope.mjs";
import { ingredientMatches } from "./ingredientMatches.ts";
import { semanticHistory } from "./topicRetrieval.ts";
import { clinicalHistory } from "./clinicalHistory.ts";
import { historyMatches } from "./historyMatches.ts";
import type { ContextResult } from "./api.ts";

/** Evaluate private record matches in the browser without sending the record to the model server. */
export function checkPrivateContext(input: {
  text: string;
  speaker: string;
  record: unknown;
  doctorLang: string;
  local: string;
}): ContextResult {
  const start = performance.now();
  const text = patientDialogue(input.text.slice(0, 2000)).trim();
  if (!text || !input.record || typeof input.record !== "object") {
    return { items: [], ms: 0 };
  }
  const candidates = [
    ...contextByRules({ ...input, text }),
    ...ingredientMatches(input.record, text, input.doctorLang),
    ...clinicalHistory(input.record, text, input.doctorLang),
    ...historyMatches(input.record, text, input.doctorLang),
    ...semanticHistory(input.record, text, input.doctorLang),
  ];
  candidates.sort((a, b) => Number(b.level === "alert") - Number(a.level === "alert"));
  const seen = new Set<string>();
  const matches = candidates.filter(item => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  const items = localizeContextItems(matches, input.record, input.local.toUpperCase());
  return { items, ms: Math.round(performance.now() - start) };
}
