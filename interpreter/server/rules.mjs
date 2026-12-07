// Record cards in the clinician's local drug names. Private mode's record check itself lives in src/engine (a compiled
// knowledge base, no model); the cloud path also runs its model's picks through this.
import { localizeNames } from "./drugs.mjs";

/** Keep only ids that exist in the record, at most `limit` cards, with medicine names in their local form. */
export function localizeContextItems(items, record, local, limit = 3) {
  const ids = new Set();
  for (const value of Object.values(record || {})) {
    if (Array.isArray(value)) {
      for (const item of value) if (typeof item?.id === "string") ids.add(item.id);
    }
  }
  const home = String(record?.patient?.homeCountry || local).toUpperCase();
  return items.slice(0, limit).filter((item) => ids.has(item.id)).map((item) => ({
    ...item,
    title: localizeNames(item.title, home, local),
    detail: localizeNames(item.detail, home, local),
    why: localizeNames(item.why, home, local),
  }));
}
