import { contextByRules, localizeContextItems } from "../../server/rules.mjs";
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
  const text = input.text.slice(0, 2000).trim();
  if (!text || !input.record || typeof input.record !== "object") {
    return { items: [], ms: 0 };
  }
  const matches = contextByRules({ ...input, text });
  const seen = new Set(matches.map(item => item.id));
  for (const item of historyMatches(input.record, text, input.doctorLang)) {
    if (!seen.has(item.id)) matches.push(item);
    seen.add(item.id);
  }
  const items = localizeContextItems(matches, input.record, input.local.toUpperCase());
  return { items, ms: Math.round(performance.now() - start) };
}
