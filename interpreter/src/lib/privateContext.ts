import { contextByRules, localizeContextItems } from "../../server/rules.mjs";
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
  const items = localizeContextItems(matches, input.record, input.local.toUpperCase());
  return { items, ms: Math.round(performance.now() - start) };
}
