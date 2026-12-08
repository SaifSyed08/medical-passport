// Compile the offline knowledge base the phone ships: knowledge/kb.json.
//   python3 scripts/fetch-atc.py && python3 scripts/fetch-brands.py   (once, needs the network)
//   node --experimental-strip-types scripts/build-kb.mjs
// Inputs: NLM RxClass ATC memberships and RxNorm brand names (.cache/kb), the 2025 COFEPRIS registration extract,
// the curated cross-country table (server/drugs.mjs) and the hand-curated clinical layer (knowledge/src/clinical.mjs).
// Output: ingredients with ATC codes, drug groups, a folded multilingual lexicon, and the compiled phrase patterns.
import fs from "node:fs";
import { CURATED } from "../server/drugs.mjs";
import { fold } from "../server/medicineMentions.mjs";
import * as C from "../knowledge/src/clinical.mjs";

const atc = JSON.parse(fs.readFileSync(".cache/kb/atc.json", "utf8"));
const brands = JSON.parse(fs.readFileSync(".cache/kb/brands.json", "utf8"));
const mexico = JSON.parse(fs.readFileSync("knowledge/mexico-2025.json", "utf8"));
const dict = new Set(fs.existsSync("/usr/share/dict/words") ? fs.readFileSync("/usr/share/dict/words", "utf8").toLowerCase().split("\n") : []);
// Everyday English and Spanish words by frequency (FrequencyWords, OpenSubtitles 2018; scripts/fetch-words.sh).
// Subtitles are conversational, like a clinic visit. The top words can't be a brand name on their own ("next", "cambia", "tiene"),
// and none of the 50k may be turned into a drug by near-spelling.
const freq = (l) => (fs.existsSync(`.cache/kb/freq-${l}.txt`) ? fs.readFileSync(`.cache/kb/freq-${l}.txt`, "utf8").split("\n").map((x) => x.split(" ")[0].toLowerCase()).filter((w) => /^\p{L}+$/u.test(w)) : []);
const spoken = [...freq("en"), ...freq("es")];
const common = new Set([...freq("en").slice(0, 25000), ...freq("es").slice(0, 25000)]);
// Compared as folded too: the brand "Tyenne" sounds exactly like "tiene".
const commonSound = new Set([...common].map((w) => fold(w)).filter((f) => f.length >= 3));

const LATIN = /^[\p{Script=Latin}\d\s'’.\-/*…+(),&]+$/u;
// A term is split into words, each folded; "*" (prefix) and "…" (gap) survive folding.
const foldTerm = (t) => t.normalize("NFC").toLowerCase().replace(/['’]/g, " ").split(/[\s\-/]+/).filter(Boolean)
  .map((w) => (w === "…" ? "…" : w.endsWith("*") ? prefixStem(w.slice(0, -1)) : fold(w))).filter((w) => w && w !== "*").join(" ");
// fold() spells "c" as "k" or "s" depending on the next letter, so a stem can't end on it: "medic*" would miss "medicine".
function prefixStem(w) {
  const f = fold(w.replace(/c$/, ""));
  return f ? `${f}*` : "";
}
const stop = new Set(C.STOP_TERMS.map(foldTerm));

// ---------------------------------------------------------------- ingredients
const ing = {}; // rxcui -> [name, ...atc5]
for (const members of Object.values(atc.members)) {
  for (const m of members) {
    if (m.tty !== "IN") continue;
    const row = (ing[m.rxcui] ||= [m.name.toLowerCase()]);
    if (m.atc5 && !row.includes(m.atc5)) row.push(m.atc5);
  }
}
for (const [rx, name, ...codes] of C.EXTRA_INGREDIENTS) ing[rx] ||= [name, ...codes];
const byName = new Map(Object.entries(ing).map(([id, [n]]) => [n, id]));

// ---------------------------------------------------------------- groups
const groups = {};
for (const [id, g] of Object.entries(C.GROUPS)) {
  const members = Object.entries(ing).filter(([, [, ...codes]]) =>
    codes.some((c) => g.atc.some((p) => c.startsWith(p)) && !(g.exclude || []).some((x) => c.startsWith(x)))).map(([rx]) => rx);
  groups[id] = { name: g.name, atc: g.atc, members, classWide: Boolean(g.classWide) };
}

// ---------------------------------------------------------------- lexicon
const lex = {}; // folded term -> refs ("i:<rxcui>" ingredient, "g:<group>")
const raw = {}; // non-Latin term -> refs (matched on the original text)
let skipped = 0;
function add(term, refs, { force = false } = {}) {
  term = String(term || "").trim();
  if (!term || !refs.length) return;
  if (!LATIN.test(term)) {
    raw[term] = [...new Set([...(raw[term] || []), ...refs])];
    // Katakana names are also kept romanized, so a misheard one ("アモチシシリン") still finds its near-spelling.
    if (/^[゠-ヿ]+$/.test(term) && fold(term).length >= 6) lex[fold(term)] = [...new Set([...(lex[fold(term)] || []), ...refs])];
    return;
  }
  const key = foldTerm(term);
  if (!key || key.length < 3 || (!force && (stop.has(key) || ((dict.has(term.toLowerCase()) || common.has(term.toLowerCase()) || commonSound.has(key)) && !byName.has(term.toLowerCase()))))) { skipped++; return; }
  lex[key] = [...new Set([...(lex[key] || []), ...refs])];
}
// Suffix rules from English INN to Spanish; fold() already merges ph/f, y/i, accents and double letters.
const SPANISH = [[/cillin$/, "cilina"], [/mycin$/, "micina"], [/floxacin$/, "floxacino"], [/profen$/, "profeno"], [/fenac$/, "fenaco"], [/olac$/, "olaco"],
  [/oxen$/, "oxeno"], [/ole$/, "ol"], [/ide$/, "ida"], [/ine$/, "ina"], [/ate$/, "ato"], [/one$/, "ona"], [/in$/, "ina"], [/um$/, "io"], [/am$/, "am"], [/an$/, "an"]];
const spanish = (n) => { for (const [re, to] of SPANISH) if (re.test(n)) return n.replace(re, to); return null; };
const idsFor = (name) => name.toLowerCase().split(/\s*\/\s*|\s+and\s+|\s*\+\s*/).map((n) => byName.get(n.trim())).filter(Boolean);

for (const [rx, [name]] of Object.entries(ing)) {
  add(name, [`i:${rx}`], { force: true });
  if (!name.includes(" ")) { const es = spanish(name); if (es) add(es, [`i:${rx}`], { force: true }); }
}
for (const [name, alts] of Object.entries(C.SYNONYMS)) {
  const ids = idsFor(name);
  if (!ids.length) { console.warn(`synonym without ingredient: ${name}`); continue; }
  for (const a of alts) add(a, ids.map((x) => `i:${x}`), { force: true });
}
for (const [brand, rxs] of Object.entries(brands.brands)) add(brand, rxs.map((x) => `i:${x}`));
for (const [brand, names] of Object.entries(C.MEXICO_BRANDS)) {
  const ids = names.map((n) => byName.get(n)).filter(Boolean);
  if (ids.length !== names.length) console.warn(`Mexican brand with an unknown ingredient: ${brand} (${names.join(", ")})`);
  add(brand, ids.map((x) => `i:${x}`), { force: true });
}
// Mexican registrations: the ingredient is written in Spanish, so look it up through the lexicon itself.
// Spanish INNs often only add a vowel to the English name (carboplatino, cisplatino, olanzapina): try without it.
const lookup = (text) => {
  for (const t of [text, text.split(/\s+/)[0]]) {
    const hit = lex[foldTerm(t)] || lex[foldTerm(t.replace(/[oa]$/i, ""))];
    if (hit) return hit;
  }
  return null;
};
let mx = 0;
for (const r of mexico.registrations) {
  const refs = r.ingredient.split(/\s*[,/+]\s*|\s+y\s+/).map((p) => lookup(p.trim())).filter(Boolean).flat();
  if (refs.length) { add(r.brand, refs); mx++; }
}
for (const e of CURATED) {
  const refs = lookup(e.generic.replace(/\s*\(.*\)/, "")) || lookup(e.key.replace(/-.*/, ""));
  if (!refs) continue;
  for (const c of Object.values(e.by)) { add(c.name, refs); for (const b of c.brands || []) add(b, refs, { force: true }); }
}
for (const [id, g] of Object.entries(C.GROUPS)) for (const t of g.terms) add(t, [`g:${id}`], { force: true });

// ---------------------------------------------------------------- near-spelling deny list
// Fuzzy matching ("ibuprophen") must never turn an ordinary word into a drug: "translate" is two edits from Trandate,
// "contracted" from contrast. Every dictionary word within reach of a single-word lexicon entry is shipped as a deny list.
const FUZZY_MIN = 6;
const reach = (n) => (n >= 10 ? 2 : 1);
function lev(a, b, limit) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); best = Math.min(best, cur[j]); }
    if (best > limit) return limit + 1;
    prev = cur;
  }
  return prev[b.length];
}
const singles = new Map();
for (const k of Object.keys(lex)) if (!k.includes(" ") && !k.includes("*") && k.length >= FUZZY_MIN - 2) (singles.get(k[0] + k.length) || singles.set(k[0] + k.length, []).get(k[0] + k.length)).push(k);
const deny = new Set();
// The system word list has no inflections, so "stings" or "contracted" are added from "sting" and "contract".
const words = new Set();
for (const w of spoken) if (w.length >= FUZZY_MIN) words.add(w);
for (const w of dict) {
  if (!/^[a-z]+$/.test(w) || w.length < FUZZY_MIN - 3) continue;
  words.add(w);
  for (const end of ["s", "es", "ed", "d", "ing", "er", "ers", "ly"]) words.add(w + end);
  if (w.endsWith("e")) words.add(w.slice(0, -1) + "ing");
}
for (const w of words) {
  if (w.length < FUZZY_MIN) continue;
  const f = fold(w);
  if (f.length < FUZZY_MIN || lex[f]) continue;
  const r = reach(f.length);
  let near = false;
  for (let len = f.length - r; len <= f.length + r && !near; len++) for (const k of singles.get(f[0] + len) || []) if (lev(f, k, r) <= r) { near = true; break; }
  if (near) deny.add(f);
}

// ---------------------------------------------------------------- phrase patterns
const pat = (list) => list.map((t) => (LATIN.test(t) ? foldTerm(t) : `@${t}`)); // "@" marks a raw (non-Latin) term
const kb = {
  version: 1,
  built: new Date().toISOString().slice(0, 10),
  sources: {
    atc: `WHO ATC via NLM RxClass, fetched ${atc.fetched}`,
    rxnorm: `RxNorm ingredients and brand names via NLM RxNav, fetched ${brands.fetched}`,
    cofepris: mexico.source,
    curated: "server/drugs.mjs and knowledge/src/clinical.mjs (demo, not clinically reviewed)",
  },
  ing,
  groups,
  lex,
  raw,
  deny: [...deny].sort(),
  fuzzy: { min: FUZZY_MIN, long: 10 },
  conditions: Object.fromEntries(Object.entries(C.CONDITIONS).map(([id, c]) => [id, {
    name: c.name, record: pat(c.record), say: pat(c.say), treatedBy: c.treatedBy || [],
    labs: (c.labs || []).map((l) => ({ name: pat(l.name), flag: l.flag })),
  }])),
  symptoms: Object.fromEntries(Object.entries(C.SYMPTOMS).map(([id, s]) => [id, { say: pat(s.say), conditions: s.conditions }])),
  procedures: Object.fromEntries(Object.entries(C.PROCEDURES).map(([id, p]) => [id, { say: pat(p.say), exposure: p.exposure, possible: p.possible }])),
  noContrast: pat(C.NO_CONTRAST),
  rules: C.RULES.map((r) => ({ ...r, exposure: C.GROUPS[r.exposure] ? `g:${r.exposure}` : `i:${byName.get(r.exposure)}`, status: "demo rule, not clinically reviewed" })),
  sections: Object.fromEntries(Object.entries(C.SECTIONS).map(([k, v]) => [k, pat(v)])),
  question: pat(C.QUESTION),
  labs: Object.fromEntries(Object.entries(C.LABS).map(([k, v]) => [k, pat(v)])),
  quiet: pat(C.QUIET),
};
for (const r of kb.rules) if (r.exposure.endsWith("undefined")) throw new Error(`rule ${r.id}: unknown exposure`);
fs.writeFileSync("knowledge/kb.json", JSON.stringify(kb));
const size = fs.statSync("knowledge/kb.json").size;
console.log(`kb.json ${(size / 1024).toFixed(0)} KiB · ${Object.keys(ing).length} ingredients · ${Object.keys(lex).length} terms (+${Object.keys(raw).length} non-Latin) · ` +
  `${mx} COFEPRIS brands · ${deny.size} dictionary words denied for near-spelling · ${skipped} ambiguous terms skipped · groups: ${Object.entries(groups).map(([k, g]) => `${k} ${g.members.length}`).join(", ")}`);
