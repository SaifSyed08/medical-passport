// Profile compilation: run once per record change, never per line. Each record row is resolved to knowledge-base
// concepts (ingredients, ATC drug groups, conditions), so a conversation line only has to be looked up against them.
//
//   allergy "Aspirin and NSAIDs (ibuprofen…)"  -> groups {nsaid}, ingredients {aspirin, ibuprofen, …}
//   medication "Flexon" / "ibuprofen + paracetamol" -> ingredients {ibuprofen, acetaminophen}, groups {nsaid}
//   condition "Enfermedad renal crónica 3b"   -> condition renal-impairment
//   lab "TFGe 44 (L)"                          -> condition renal-impairment (basis row)
import { kb, tokenize, findDrugs, findPatterns, expand, atcOf, type Exposure } from "./match.ts";
import { fixHeard } from "../../server/families.mjs";
import { fold } from "../../server/medicineMentions.mjs";

export type Row = Record<string, unknown> & { id: string };
export type AllergyEntry = Exposure & { row: Row; words: string[] };
export type MedEntry = Exposure & { row: Row; atc: string[] };
export type Profile = {
  allergies: AllergyEntry[];
  meds: MedEntry[];
  /** condition id -> rows that establish it (conditions, then flagged labs) */
  basis: Map<string, Row[]>;
  /** condition id -> documents about it */
  docs: Map<string, Row[]>;
  /** group id -> medicine rows in that group (for rules like "takes metformin") */
  medGroups: Map<string, Row[]>;
  /** lab concept id -> lab rows */
  labRows: Map<string, Row[]>;
  sections: Record<"allergies" | "medications" | "conditions" | "labs" | "documents", Row[]>;
  lang: string;
  home: string;
};

const rowsOf = (record: Record<string, unknown>, key: string): Row[] =>
  Array.isArray(record[key]) ? (record[key] as Row[]).filter((r) => r && typeof r.id === "string") : [];
const GENERIC = new Set(["fruit", "fruits", "fruta", "frutas", "food", "foods", "comida", "juice", "jugo", "seasonal", "allergy", "alergia", "severe", "mild", "reaction", "products", "productos", "cream", "crema", "extract"].map((w) => fold(w)));
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function refsIn(text: string) {
  const t = fixHeard(text);
  // Near-spellings count here too: record entries are often the Spanish INN ("Carboplatino") of an English name.
  return findDrugs(t, tokenize(t)).flatMap((m) => m.refs);
}

function conditionsIn(text: string, which: "record" | "say") {
  const tokens = tokenize(text);
  return Object.entries(kb.conditions).filter(([, c]) => findPatterns(text, tokens, c[which]).length).map(([id]) => id);
}

const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => { const l = m.get(k) || []; if (!l.includes(v)) l.push(v); m.set(k, l); };

export function compileProfile(record: Record<string, unknown>): Profile {
  const patient = (record.patient || {}) as Record<string, unknown>;
  const p: Profile = {
    allergies: [], meds: [], basis: new Map(), docs: new Map(), medGroups: new Map(), labRows: new Map(),
    sections: { allergies: rowsOf(record, "allergies"), medications: rowsOf(record, "medications"), conditions: rowsOf(record, "conditions"), labs: rowsOf(record, "labs"), documents: rowsOf(record, "documents") },
    lang: str(patient.recordLanguage), home: str(patient.homeCountry),
  };
  for (const row of p.sections.allergies) {
    const substance = str(row.substance);
    const e = expand(refsIn(substance));
    // A recorded class allergy covers every member; a single-ingredient allergy covers products containing it.
    // An entry the knowledge base can't place (kiwi) still matches by its own words.
    const explicitGroups = new Set(refsIn(substance).filter((r) => r.startsWith("g:")).map((r) => r.slice(2)));
    // Only the allergen's own words: "Kiwi fruit" is matched by "kiwi", not by every "fruit".
    const words = tokenize(substance.replace(/\(.*?\)/g, " ")).map((t) => t.f).filter((f) => f.length >= 4 && !GENERIC.has(f));
    // Class-wide groups (penicillins, ACE inhibitors): one member on record covers the class.
    for (const [g, def] of Object.entries(kb.groups)) if (def.classWide && [...e.ings].some((rx) => def.members.includes(rx))) explicitGroups.add(g);
    p.allergies.push({ row, ings: e.ings, groups: explicitGroups, words });
  }
  for (const row of p.sections.medications) {
    let refs = refsIn(str(row.generic));
    if (!refs.length) refs = refsIn(str(row.name));
    const e = expand(refs);
    const atc = [...e.ings].flatMap(atcOf);
    p.meds.push({ row, ...e, atc });
    for (const g of e.groups) push(p.medGroups, g, row);
  }
  // A condition entry that is denied or resolved ("No diabetes", "Gestational diabetes (2019, resolved)") is no basis for a rule.
  // "Resolved" only counts for the condition itself (the end of the entry or its status), not "CKD 3b, AKI resolved".
  const denied = /^\s*(?:no|not|sin|niega|denies|negative for|negativo para)\b|\b(?:not pregnant|no embarazada|test negative|prueba negativa|negative pregnancy test)\b/i;
  const ended = /\(?\s*(?:\d{4},?\s*)?(?:resolved|resuelt[oa]|remitid[oa]|ruled out|descartad[oa])\s*\)?\s*$/i;
  for (const row of p.sections.conditions) {
    if (denied.test(str(row.name)) || ended.test(str(row.name)) || /^(?:resolved|inactive|resuelt[oa]|inactiv[oa]|ruled out)$/i.test(str(row.status).trim())) continue;
    for (const c of conditionsIn(str(row.name), "record")) push(p.basis, c, row);
  }
  for (const row of p.sections.labs) {
    const tokens = tokenize(str(row.name));
    for (const [id, c] of Object.entries(kb.conditions)) {
      if (c.labs.some((l) => l.flag === row.flag && findPatterns(str(row.name), tokens, l.name).length)) push(p.basis, id, row);
    }
  }
  for (const row of p.sections.labs) {
    const name = str(row.name);
    const tokens = tokenize(name);
    for (const [id, names] of Object.entries(kb.labs)) if (findPatterns(name, tokens, names).length) push(p.labRows, id, row);
  }
  // In AERD an aspirin allergy is an NSAID-class reaction (COX-1 inhibition), so it covers every NSAID.
  if (p.basis.has("aerd")) {
    const aspirin = Object.entries(kb.ing).find(([, [n]]) => n === "aspirin")?.[0];
    for (const a of p.allergies) if (aspirin && a.ings.has(aspirin)) a.groups.add("nsaid");
  }
  for (const row of p.sections.documents) {
    const title = str(row.title);
    for (const c of new Set([...conditionsIn(title, "record"), ...conditionsIn(title, "say")])) push(p.docs, c, row);
  }
  return p;
}

// Recompile only when the record changes: same object and same content means the same profile.
const cache = new WeakMap<object, { key: string; profile: Profile }>();
export function profileFor(record: Record<string, unknown>): Profile {
  const key = signature(record);
  const hit = cache.get(record);
  if (hit && hit.key === key) return hit.profile;
  const profile = compileProfile(record);
  cache.set(record, { key, profile });
  return profile;
}
// Records are replaced, not mutated, in the app; the signature still catches an in-place edit of a row's text.
// JSON.stringify of the whole record on every line was slow for large records and threw on cycles.
function signature(record: Record<string, unknown>) {
  let sig = "";
  for (const k of ["allergies", "medications", "conditions", "labs", "documents"]) {
    const rows = Array.isArray(record[k]) ? (record[k] as Record<string, unknown>[]) : [];
    sig += `${k}${rows.length}|`;
    for (const r of rows) if (r && typeof r === "object") sig += `${str(r.id)}:${str(r.name)}${str(r.substance)}${str(r.generic)}${str(r.title)}${str(r.flag)}${str(r.status)};`;
  }
  return sig;
}
