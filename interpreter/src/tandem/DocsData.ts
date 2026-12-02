// The patient's documents as the Documents screens show them: each saved paper sorted into a category with a tag,
// lab results grouped into one sheet per visit, and the insurance card as a document of its own. Favourites and
// "shared with the doctor" are kept on this phone.
import { useCallback, useState } from "react";
import type { Lab, Persona, RecordDoc } from "../lib/types";
import { loadEdits } from "../lib/edits";
import type { Key } from "./i18n";

export type Cat = "vaccination" | "xray" | "lab" | "prescription" | "insurance" | "other";
export const CATS: { id: Cat; label: Key }[] = [
  { id: "vaccination", label: "catVaccination" },
  { id: "xray", label: "catXray" },
  { id: "lab", label: "catLab" },
  { id: "prescription", label: "catPrescription" },
  { id: "insurance", label: "catInsurance" },
  { id: "other", label: "catOther" },
];
export const isCat = (s: string | undefined): s is Cat => CATS.some((c) => c.id === s);

export type DocEntry = {
  id: string;
  title: string;
  date: string;
  facility: string;
  cat: Cat;
  tag: Key;
  /** What the preview shows. */
  doc: RecordDoc;
  /** Record ids to remove when the patient deletes it (none: it can't be deleted from here). */
  remove: string[];
  /** Added on this phone (scanned or uploaded). */
  added: boolean;
};

type T = (k: Key, v?: Record<string, string>) => string;

const has = (s: string, re: RegExp) => re.test(s.toLowerCase());

function sort(d: RecordDoc): { cat: Cat; tag: Key } {
  const s = `${d.title} ${d.facility}`;
  if (d.kind === "imaging" || has(s, /x-?ray|radiograf/)) return { cat: "xray", tag: "tagXray" };
  if (has(s, /vacun|vaccin|immuni[sz]|inmuniz/)) return { cat: "vaccination", tag: "tagVaccine" };
  if (has(s, /prescri|receta|\brx\b/)) return { cat: "prescription", tag: "tagPrescription" };
  if (has(s, /insur|seguro|p[oó]liza/)) return { cat: "insurance", tag: "tagInsurance" };
  if (has(s, /\blab\b|laborator|an[aá]lisis|blood test/)) return { cat: "lab", tag: "tagLab" };
  return { cat: "other", tag: d.kind === "visit" ? "tagVisit" : "tagOther" };
}

const labLine = (l: Lab) => `${l.name}: ${l.value} ${l.unit}`.trim() + (l.ref ? ` (${l.ref})` : "") + (l.flag ? ` ${l.flag}` : "");

export function docEntries(p: Persona, t: T): DocEntry[] {
  const edits = loadEdits(p.id);
  const mine = new Set([...edits.documents.map((d) => d.id), ...edits.labs.map((l) => l.id)]);
  const out: DocEntry[] = p.documents.map((d) => ({ id: d.id, title: d.title, date: d.date, facility: d.facility, ...sort(d), doc: d, remove: [d.id], added: mine.has(d.id) }));

  // Lab results from the same day and place read as one sheet.
  const groups = new Map<string, Lab[]>();
  for (const l of p.labs) {
    const k = `${l.date}|${l.source || ""}`;
    groups.set(k, [...(groups.get(k) || []), l]);
  }
  for (const [k, labs] of groups) {
    const [date, facility] = k.split("|");
    const title = labs.length === 1 ? labs[0].name : t("labReport");
    const id = `labs:${k}`;
    out.push({
      id,
      title,
      date,
      facility,
      cat: "lab",
      tag: "tagLab",
      doc: { id, kind: "document", title, date, facility, body: labs.map(labLine).join("\n") },
      remove: labs.map((l) => l.id),
      added: labs.some((l) => mine.has(l.id)),
    });
  }

  const ins = p.insurance;
  if (ins?.plan) {
    const id = `insurance:${p.id}`;
    const body = [ins.plan, ins.memberId && `${t("memberId")}: ${ins.memberId}`, ins.group && `${t("groupNo")}: ${ins.group}`, ins.phone && `${t("phone")}: ${ins.phone}`].filter(Boolean).join("\n");
    out.push({ id, title: t("insuranceCard"), date: "", facility: ins.plan, cat: "insurance", tag: "tagInsurance", doc: { id, kind: "document", title: t("insuranceCard"), date: "", facility: ins.plan, body }, remove: [], added: false });
  }
  return out;
}

/** Newest first; undated papers (the insurance card) go last. */
export const byDate = (a: DocEntry, b: DocEntry) => (b.date || "0").localeCompare(a.date || "0");

/** 2025-01-18 in the reader's style (18/01/25, 01/18/25). */
export function shortDate(iso: string, lang: string) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso;
  try {
    return new Intl.DateTimeFormat(lang, { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T12:00:00Z`));
  } catch {
    return iso;
  }
}

/** A set of document ids kept on this phone (favourites, shared with the doctor). */
export function useIdSet(name: string, personaId: string) {
  const key = `ti.tandem.${name}.${personaId}`;
  const read = () => {
    try {
      const r = localStorage.getItem(key);
      return new Set<string>(r ? (JSON.parse(r) as string[]) : []);
    } catch {
      return new Set<string>();
    }
  };
  const [ids, setIds] = useState(read);
  const [forKey, setForKey] = useState(key);
  if (forKey !== key) {
    setForKey(key);
    setIds(read());
  }
  const toggle = useCallback(
    (id: string) =>
      setIds((cur) => {
        const next = new Set(cur);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        try {
          localStorage.setItem(key, JSON.stringify([...next]));
        } catch {
          /* storage unavailable: lasts until reload */
        }
        return next;
      }),
    [key],
  );
  return [ids, toggle] as const;
}

/** A language's name in the reader's language ("Spanish", "español" -> "Español"). */
export function langLabel(code: string, ui: string, fallback: string) {
  try {
    const n = new Intl.DisplayNames([ui], { type: "language" }).of(code);
    if (n && n !== code) return n.charAt(0).toLocaleUpperCase(ui) + n.slice(1);
  } catch {
    /* old engine */
  }
  return fallback;
}
