// Text-only scoring of the private record check (no audio, no models): what the engine does with a perfect transcript.
//   node --experimental-strip-types --no-warnings scripts/evaluate-holdout.mjs [blind|blind-2|accuracy|all] [--verbose]
// blind, blind-2: tests/evaluation/holdout-blind*.mjs, each written by an independent agent from the product spec without the engine code
// accuracy: the 16 tuned + 9 held-out lines of scripts/accuracy.mjs, as text
// Scores: alerts (a labelled alert row must come back as an alert), extra alerts, required relevant rows (any level),
// quiet lines (nothing at all), and how many unrequested cards were shown.
import { PERSONAS } from "../src/data/personas.ts";
import { recordForContext } from "../src/lib/record.ts";
import { checkPrivateContext } from "../src/lib/privateContext.ts";
import { CASES, HOLDOUT } from "../tests/evaluation/accuracy-lines.mjs";

const which = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "all";
const verbose = process.argv.includes("--verbose");
const persona = (id) => PERSONAS.find((p) => p.id === id);

const sets = [];
for (const [set, file] of [["blind", "holdout-blind.mjs"], ["blind-2", "holdout-blind-2.mjs"]]) {
  if (which !== set && which !== "all") continue;
  const { suites: blind } = await import(`../tests/evaluation/${file}`);
  for (const s of blind) {
    const p = typeof s.record === "string" ? persona(s.record) : null;
    sets.push({ set, name: s.name, record: p ? recordForContext(p) : s.record, doctorLang: p?.trip.doctorLanguage, local: p?.trip.country || "US",
      cases: s.cases.map((c) => ({ ...c, alerts: c.alerts || [], relevant: c.relevant || [] })) });
  }
}
if (which === "accuracy" || which === "all") {
  for (const [set, lines] of [["accuracy-tuned", CASES], ["accuracy-holdout", HOLDOUT]]) {
    for (const [pid, cases] of Object.entries(lines)) {
      const p = persona(pid);
      sets.push({ set, name: pid, record: recordForContext(p), doctorLang: p.trip.doctorLanguage, local: p.trip.country,
        // The voiced sets only require that one of the listed rows alerts.
        cases: cases.map((c, i) => ({ id: `${pid}-${i}`, category: c.alert ? "alert" : c.quiet ? "no-alert" : "other", speaker: c.speaker, text: c.text, anyAlert: c.alert || [], alerts: [], relevant: [], noAlert: c.quiet })) });
    }
  }
}

const totals = {};
const misses = [];
for (const s of sets) {
  const t = (totals[s.set] ||= { cases: 0, passed: 0, alertRows: [0, 0], extraAlerts: 0, relevantRows: [0, 0], quiet: [0, 0], unrequested: 0, cards: 0, byCategory: {} });
  for (const c of s.cases) {
    const lang = c.lang && c.speaker === "clinician" ? c.lang : s.doctorLang || c.lang || "en";
    const { items } = checkPrivateContext({ text: c.text, speaker: c.speaker, record: s.record, doctorLang: lang, local: s.local });
    const alerts = items.filter((i) => i.level === "alert").map((i) => i.id);
    const shown = items.map((i) => i.id);
    const notes = [];
    for (const id of c.alerts) { t.alertRows[1]++; if (alerts.includes(id)) t.alertRows[0]++; else notes.push(`missed alert ${id}`); }
    if (c.anyAlert?.length) { t.alertRows[1]++; if (alerts.some((a) => c.anyAlert.includes(a))) t.alertRows[0]++; else notes.push(`missed alert ${c.anyAlert.join("|")}`); }
    const allowedAlerts = new Set([...c.alerts, ...(c.anyAlert || [])]);
    for (const id of alerts) if (!allowedAlerts.has(id)) { t.extraAlerts++; notes.push(`extra alert ${id}`); }
    for (const id of c.relevant) { t.relevantRows[1]++; if (shown.includes(id)) t.relevantRows[0]++; else notes.push(`missed relevant ${id}`); }
    // The voiced sets' "quiet" means no alert; cards are allowed.
    if (c.noAlert) { t.quiet[1]++; if (!alerts.length) t.quiet[0]++; else notes.push(`alarm on a quiet line: ${alerts.join(",")}`); }
    if (c.quiet) { t.quiet[1]++; if (!items.length) t.quiet[0]++; else notes.push(`not quiet: ${shown.join(",")}`); }
    const requested = new Set([...c.alerts, ...c.relevant, ...(c.anyAlert || [])]);
    t.unrequested += shown.filter((id) => !requested.has(id)).length;
    t.cards += shown.length;
    t.cases++;
    const cat = (t.byCategory[c.category] ||= [0, 0]);
    cat[1]++;
    if (!notes.length) { t.passed++; cat[0]++; } else misses.push(`[${s.set}/${s.name}/${c.id} ${c.category}] ${c.text}\n    -> ${notes.join("; ")} | shown: ${items.map((i) => `${i.id}(${i.level[0]})`).join(" ") || "nothing"}`);
  }
}
const pct = ([a, b]) => (b ? `${a}/${b} (${Math.round((100 * a) / b)}%)` : "n/a");
for (const [set, t] of Object.entries(totals)) {
  console.log(`\n== ${set}: ${t.passed}/${t.cases} lines fully correct`);
  console.log(`   alert rows found ${pct(t.alertRows)} · extra alerts ${t.extraAlerts} · required relevant rows ${pct(t.relevantRows)} · quiet lines quiet ${pct(t.quiet)} · unrequested cards ${t.unrequested}/${t.cards}`);
  console.log(`   by category: ${Object.entries(t.byCategory).map(([k, v]) => `${k} ${v[0]}/${v[1]}`).join(" · ")}`);
}
if (verbose) console.log(`\n${misses.join("\n")}`);
