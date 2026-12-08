import { localizeContextItems } from "../../server/rules.mjs";
import { patientDialogue } from "../../server/dialogueScope.mjs";
import { checkLine, LIMIT, SECTION_LIMIT } from "../engine/context.ts";
import { semanticHistory } from "./topicRetrieval.ts";
import type { ContextResult } from "./api.ts";

/**
 * Private record check, entirely on the device: the compiled knowledge-base engine (src/engine) for alerts and
 * named history, then bilingual topic retrieval over condition names for paraphrases it can't name. (Documents and labs
 * come up through their conditions instead: retrieval matched "chest X-ray" to a radiology report.) Retrieval only ever adds "relevant" cards.
 */
export function checkPrivateContext(input: {
  text: string;
  speaker: string;
  record: unknown;
  doctorLang: string;
  local: string;
}): ContextResult {
  const start = performance.now();
  if (typeof input.text !== "string" || !input.text.trim() || !input.record || typeof input.record !== "object") return { items: [], ms: 0 };
  const items = checkLine(input);
  if (items.length < LIMIT) {
    const text = patientDialogue(input.text.slice(0, 2000)).trim();
    for (const extra of text ? semanticHistory(input.record, text, input.doctorLang, "combined", ["conditions"]) : []) {
      if (!items.some((i) => i.id === extra.id)) items.push(extra);
    }
  }
  const limit = items.length > LIMIT ? SECTION_LIMIT : LIMIT;
  return { items: localizeContextItems(items, input.record, String(input.local || "").toUpperCase(), limit), ms: Math.round(performance.now() - start) };
}
