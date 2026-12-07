// Run with Node 24+. Supply a second checkout's privateContext.ts to evaluate an older revision.
// This is a diagnostic benchmark. Use --strict to make any disagreement fail the process.
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const { cases, record } = process.argv.includes("--confirmation")
  ? await import("../tests/evaluation/private-context-confirmation.mjs")
  : await import("../tests/evaluation/private-context-cases.mjs");

const target = process.argv.slice(2).find(arg => !arg.startsWith("--"));
const moduleUrl = target ? pathToFileURL(resolve(target)) : new URL("../src/lib/privateContext.ts", import.meta.url);
async function loadEngine() {
  if (!process.argv.includes("--native-bundle")) return import(moduleUrl);
  const bundle = new URL("../TandemPrivate.swiftpm/Resources/context.cjs", import.meta.url);
  const sandbox = {};
  runInNewContext(await readFile(bundle, "utf8"), sandbox, { filename: "native-context.js" });
  return sandbox.TandemContext;
}
const { checkPrivateContext } = await loadEngine();
const allowed = new Set(Object.values(record).filter(Array.isArray).flat().map(row => row.id));
const metrics = { cases: cases.length, passed: 0, missedAlerts: 0, extraAlerts: 0, missedRelevant: 0, extraRelevant: 0, invalidReferences: 0 };
const failures = [];
for (const row of cases) {
  const result = await checkPrivateContext({ record, text: row.text, doctorLang: row.lang, speaker: row.speaker ?? "clinician", local: "US" });
  const alerts = result.items.filter(item => item.level === "alert").map(item => item.id);
  const relevant = result.items.filter(item => item.level === "relevant").map(item => item.id);
  const problems = {
    missedAlerts: row.alerts.filter(id => !alerts.includes(id)),
    extraAlerts: alerts.filter(id => !row.alerts.includes(id)),
    missedRelevant: (row.relevant ?? []).filter(id => !relevant.includes(id)),
    extraRelevant: row.relevant ? relevant.filter(id => !row.relevant.includes(id)) : [],
    invalidReferences: result.items.filter(item => !allowed.has(item.id)).map(item => item.id),
  };
  let passed = true;
  for (const [key, ids] of Object.entries(problems)) {
    metrics[key] += ids.length;
    if (ids.length) passed = false;
  }
  if (passed) metrics.passed++;
  else failures.push({ case: row.id, category: row.category, ...Object.fromEntries(Object.entries(problems).filter(([, ids]) => ids.length)) });
}
console.log(JSON.stringify({ metrics, failures }, null, 2));
if (process.argv.includes("--strict") && failures.length) process.exitCode = 1;
