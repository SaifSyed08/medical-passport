// Text matching over the offline knowledge base (knowledge/kb.json): tokens, phrase patterns and the drug lexicon.
// Pure functions, no model: the same code runs in the browser, in Node and in JavaScriptCore on the iPhone.
import kbData from "../../knowledge/kb.json" with { type: "json" };
import { fold } from "../../server/medicineMentions.mjs";

type Names = Partial<Record<string, string>>;
export type KB = {
  version: number;
  built: string;
  sources: Record<string, string>;
  ing: Record<string, string[]>;
  groups: Record<string, { name: Names; atc: string[]; members: string[]; classWide: boolean }>;
  lex: Record<string, string[]>;
  raw: Record<string, string[]>;
  deny: string[];
  fuzzy: { min: number; long: number };
  conditions: Record<string, { name: Names; record: string[]; say: string[]; treatedBy: string[]; labs: { name: string[]; flag: string }[] }>;
  symptoms: Record<string, { say: string[]; conditions: string[] }>;
  procedures: Record<string, { say: string[]; exposure?: string; possible?: string }>;
  noContrast: string[];
  rules: { id: string; exposure: string; patient: string; level: "alert" | "relevant"; why: Names; source: string; url: string; status: string }[];
  sections: Record<string, string[]>;
  labs: Record<string, string[]>;
  question: string[];
  quiet: string[];
};
export const kb = kbData as unknown as KB;

export type Token = { s: number; e: number; f: string };
export type Span = { s: number; e: number };

// Hyphens and apostrophes split words, as they do when the knowledge base is built ("Neo-Melubrina", "can't").
// Japanese has no spaces: katakana, hiragana and kanji runs are words of their own.
const WORD = /[゠-ヿ]+|[぀-ゟ]+|[一-鿿]+|[\p{L}\p{N}](?:(?![゠-ヿ぀-ゟ一-鿿])[\p{L}\p{M}\p{N}])*/gu;
export function tokenize(text: string): Token[] {
  return [...text.matchAll(WORD)].map((m) => ({ s: m.index!, e: m.index! + m[0].length, f: fold(m[0]) as string }));
}

// ---------------------------------------------------------------- phrase patterns
type Part = { gap: true } | { gap: false; stem: string; prefix: boolean };
type Compiled = { raw: RegExp } | { parts: Part[] };
const compiled = new Map<string, Compiled>();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Nepali case endings may follow a noun ("डाइले", by the dye); Japanese has no spaces, so it matches inside the line.
const NE_ENDINGS = "(?:ले|को|मा|बाट|लाई|हरू|हरूले)?";

function compile(p: string): Compiled {
  let c = compiled.get(p);
  if (c) return c;
  if (p.startsWith("@")) {
    const t = p.slice(1);
    const re = /[ऀ-ॿ]/.test(t) ? new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${esc(t)}${NE_ENDINGS}(?![\\p{L}\\p{M}\\p{N}])`, "gu") : new RegExp(esc(t), "gu");
    c = { raw: re };
  } else {
    c = { parts: p.split(" ").map((w) => (w === "…" ? { gap: true as const } : { gap: false as const, stem: w.replace(/\*$/, ""), prefix: w.endsWith("*") })) };
  }
  compiled.set(p, c);
  return c;
}

const MAX_GAP = 4;
function matchFrom(tokens: Token[], parts: Part[], pi: number, ti: number): number {
  if (pi === parts.length) return ti;
  const p = parts[pi];
  if (p.gap) {
    for (let skip = 0; skip <= MAX_GAP && ti + skip <= tokens.length; skip++) {
      const end = matchFrom(tokens, parts, pi + 1, ti + skip);
      if (end >= 0) return end;
    }
    return -1;
  }
  const t = tokens[ti];
  if (!t || !t.f) return -1;
  const ok = p.prefix ? t.f.startsWith(p.stem) : t.f === p.stem;
  return ok ? matchFrom(tokens, parts, pi + 1, ti + 1) : -1;
}

/** Every span where one of `patterns` occurs. */
export function findPatterns(text: string, tokens: Token[], patterns: string[]): Span[] {
  const out: Span[] = [];
  for (const p of patterns) {
    const c = compile(p);
    if ("raw" in c) {
      for (const m of text.matchAll(c.raw)) out.push({ s: m.index!, e: m.index! + m[0].length });
      continue;
    }
    for (let i = 0; i < tokens.length; i++) {
      const end = matchFrom(tokens, c.parts, 0, i);
      if (end > i) out.push({ s: tokens[i].s, e: tokens[end - 1].e });
    }
  }
  return out;
}
export const hasPattern = (text: string, tokens: Token[], patterns: string[]) => findPatterns(text, tokens, patterns).length > 0;

// ---------------------------------------------------------------- drug lexicon
export type Mention = Span & { surface: string; refs: string[]; fuzzy?: boolean };

const exact = new Map<string, string[]>();
const patterned: [string, string[]][] = [];
for (const [k, refs] of Object.entries(kb.lex)) (k.includes("*") || k.includes("…") ? patterned.push([k, refs]) : exact.set(k, refs));
// Single long words, by length, for near-spellings ("ibuprophen", "amoxicillan", "sefalexin").
const byLength = new Map<number, string[]>();
for (const k of exact.keys()) if (!k.includes(" ") && k.length >= kb.fuzzy.min - 2) (byLength.get(k.length) || byLength.set(k.length, []).get(k.length)!).push(k);
const deny = new Set(kb.deny);
// Spanish verb forms the word list doesn't hold ("controlaste", "tosiera"); no drug name ends this way.
const SPANISH_VERB = /(?:aste|iste|asteis|iera|ieras|ieran|ieron|aron|aban|ando|iendo|amos|emos|imos|aras|aran|iese|ar[ií]a|er[ií]a|ir[ií]a|ad[oa]s?)$/i; // not -ase (alteplase) or -ida (furosemida)

const skeleton = (f: string) => f.replace(/l/g, "r").replace(/[aeiou]/g, "").replace(/(.)\1+/g, "$1");
const skeletons = new Map<string, string[]>();
for (const [rx, [name]] of Object.entries(kb.ing)) {
  if (!/^[a-z]+$/.test(name) || name.length < 7) continue;
  const k = skeleton(fold(name) as string);
  if (k.length >= 5) skeletons.set(k, skeletons.has(k) ? [] : [`i:${rx}`]);
}
for (const [k, v] of skeletons) if (!v.length) skeletons.delete(k);

function lev(a: string, b: string, limit: number) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > limit) return limit + 1;
    prev = cur;
  }
  return prev[b.length];
}

function nearest(f: string): string | null {
  const limit = f.length >= kb.fuzzy.long ? 2 : 1;
  let best: string | null = null;
  let bestD = limit + 1;
  for (let len = f.length - limit; len <= f.length + limit; len++) {
    for (const k of byLength.get(len) || []) {
      // Same first letter: speech recognition keeps the start of a drug name.
      if (k[0] !== f[0]) continue;
      const d = lev(f, k, limit);
      if (d < bestD) { bestD = d; best = k; }
    }
  }
  return best;
}

const MAX_WORDS = 5;
/** Drug and drug-class mentions: longest exact phrase first, then patterns, then near-spellings of single long words. */
export function findDrugs(text: string, tokens: Token[]): Mention[] {
  const out: Mention[] = [];
  const taken = (s: number, e: number) => out.some((m) => s < m.e && e > m.s);
  for (let i = 0; i < tokens.length; i++) {
    for (let n = Math.min(MAX_WORDS, tokens.length - i); n >= 1; n--) {
      const ws = tokens.slice(i, i + n);
      if (ws.some((t) => !t.f)) continue;
      const refs = exact.get(ws.map((t) => t.f).join(" "));
      if (!refs) continue;
      out.push({ s: ws[0].s, e: ws[n - 1].e, surface: text.slice(ws[0].s, ws[n - 1].e), refs });
      i += n - 1;
      break;
    }
  }
  for (const [p, refs] of patterned) {
    for (const sp of findPatterns(text, tokens, [p])) {
      // A class word inside a longer match ("Penicillin" the ingredient, "penicillin*" the class) adds the class.
      const same = out.find((m) => sp.s < m.e && sp.e > m.s);
      if (same) same.refs = [...new Set([...same.refs, ...refs])];
      else out.push({ ...sp, surface: text.slice(sp.s, sp.e), refs });
    }
  }
  for (const [t, refs] of Object.entries(kb.raw)) {
    for (const sp of findPatterns(text, tokens, [`@${t}`])) if (!taken(sp.s, sp.e)) out.push({ ...sp, surface: text.slice(sp.s, sp.e), refs });
  }
  // Katakana drug names the lexicon lacks ("プロプラノロール"): compare consonant skeletons, l and r merged.
  for (const t of tokens) {
    if (taken(t.s, t.e) || !/^[゠-ヿ]+$/.test(text.slice(t.s, t.e))) continue;
    const refs = skeletons.get(skeleton(t.f));
    if (refs) out.push({ s: t.s, e: t.e, surface: text.slice(t.s, t.e), refs, fuzzy: true });
  }
  for (const t of tokens) {
    if (t.f.length < kb.fuzzy.min || deny.has(t.f) || SPANISH_VERB.test(text.slice(t.s, t.e)) || taken(t.s, t.e)) continue;
    const k = nearest(t.f);
    if (k) out.push({ s: t.s, e: t.e, surface: text.slice(t.s, t.e), refs: exact.get(k)!, fuzzy: true });
  }
  return out.sort((a, b) => a.s - b.s);
}

// ---------------------------------------------------------------- what a set of refs means
const groupsOf = new Map<string, string[]>();
for (const [g, { members }] of Object.entries(kb.groups)) for (const rx of members) (groupsOf.get(rx) || groupsOf.set(rx, []).get(rx)!).push(g);

export type Exposure = { ings: Set<string>; groups: Set<string> };
/** Ingredients named, and every group they (or the words) belong to. */
export function expand(refs: Iterable<string>): Exposure {
  const ings = new Set<string>();
  const groups = new Set<string>();
  for (const r of refs) {
    if (r.startsWith("i:")) { ings.add(r.slice(2)); for (const g of groupsOf.get(r.slice(2)) || []) groups.add(g); }
    else if (r.startsWith("g:")) groups.add(r.slice(2));
  }
  return { ings, groups };
}
/** An everyday word that must not be read as a drug by near-spelling. */
export const isOrdinaryWord = (w: string) => deny.has(fold(w)) || SPANISH_VERB.test(w);
export const atcOf = (rx: string) => kb.ing[rx]?.slice(1) || [];
export const ingName = (rx: string) => kb.ing[rx]?.[0] || rx;
