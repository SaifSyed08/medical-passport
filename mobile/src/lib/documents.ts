// The patient's documents as the Documents screens show them: each record sorted into one of Saif's categories with
// a tag (interpreter/src/tandem/DocsData.ts), its background-scan status, and a short date.
import type { RecordItem } from "@shared/tessera";
import type { Strings } from "./i18n";
import type { Scan } from "./scans";

export type Cat = "vaccination" | "xray" | "lab" | "prescription" | "insurance" | "other";
export const CATS: Cat[] = ["vaccination", "xray", "lab", "prescription", "insurance", "other"];
export const isCat = (s: unknown): s is Cat => CATS.includes(s as Cat);

const CAT_LABEL: Record<Cat, keyof Strings> = {
  vaccination: "catVaccination",
  xray: "catXray",
  lab: "catLab",
  prescription: "catPrescription",
  insurance: "catInsurance",
  other: "catOther",
};
export const catLabel = (t: Strings, c: Cat) => t[CAT_LABEL[c]] as string;

const has = (s: string, re: RegExp) => re.test(s.toLowerCase());

/** Which category a record belongs in, and the tag on its card (Saif's rules, from its title and where it's from). */
export function sortDoc(r: RecordItem): { cat: Cat; tag: keyof Strings } {
  const s = `${r.title} ${r.facility ?? ""}`;
  if (has(s, /x-?ray|radiograf|imaging|\bct\b|\bmri\b/)) return { cat: "xray", tag: "tagXray" };
  if (has(s, /vacun|vaccin|immuni[sz]|inmuniz/)) return { cat: "vaccination", tag: "tagVaccine" };
  if (has(s, /prescri|receta|\brx\b/)) return { cat: "prescription", tag: "tagPrescription" };
  if (has(s, /insur|seguro|p[oó]liza/)) return { cat: "insurance", tag: "tagInsurance" };
  if (has(s, /\blab\b|laborator|an[aá]lisis|blood test/)) return { cat: "lab", tag: "tagLab" };
  return { cat: "other", tag: r.kind === "encounter" ? "tagVisit" : "tagOther" };
}

/** What a record's background scan is doing, as the short label shown on its card. */
export function scanStatus(t: Strings, scan: Scan): { text: string; tone: "ok" | "muted" | "error" } {
  if (scan.status === "reading") {
    const text = scan.pages > 0 ? t.scanReadingPage.replace("{n}", String(scan.page)).replace("{total}", String(scan.pages)) : t.scanReading;
    return { text, tone: "muted" };
  }
  if (scan.status === "error") return { text: t.scanFailed, tone: "error" };
  return scan.suggestions.length > 0 ? { text: t.scanReady, tone: "ok" } : { text: t.scanNothing, tone: "muted" };
}

/** Ready (with suggestions) and failed scans open the review screen; the rest open the record. */
export const opensReview = (scan?: Scan) => scan?.status === "error" || (scan?.status === "ready" && scan.suggestions.length > 0);

/** 2025-01-18 as 01/18/25 (Saif's cards). */
export function shortDate(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[2]}/${m[3]}/${m[1].slice(2)}` : iso;
}

/** Newest first. */
export const byDate = (a: RecordItem, b: RecordItem) => (b.date || "0").localeCompare(a.date || "0");
