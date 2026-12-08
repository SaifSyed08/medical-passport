// Client helpers that don't need a browser. Run with --experimental-strip-types (npm test does).
import { test } from "node:test";
import assert from "node:assert/strict";
import { nearlySame } from "../src/lib/names.ts";
import { downsample, encodeWav } from "../src/lib/mic.ts";
import { context } from "../src/lib/api.ts";
import { onDevice, setOnDevice } from "../src/lib/onDevice.ts";
import { recordForContext, sttTerms } from "../src/lib/record.ts";
import { sofia, PERSONAS } from "../src/data/personas.ts";

test("near-identical names don't get a visual swap", () => {
  assert.equal(nearlySame("ibuprofen", "ibuprofeno"), true);
  assert.equal(nearlySame("amoxicillin", "amoxicilina"), true);
  assert.equal(nearlySame("losartan", "losartán"), true);
  assert.equal(nearlySame("Ventolin", "albuterol"), false);
  assert.equal(nearlySame("Neo-Melubrinas", "metamizole"), false);
  assert.equal(nearlySame("Glucophage", "metformin"), false);
  assert.equal(nearlySame("Lantus", "ランタス"), false);
});

test("downsample 48k -> 16k keeps duration", () => {
  const out = downsample(new Float32Array(48000).fill(0.5), 48000, 16000);
  assert.equal(out.length, 16000);
  assert.ok(Math.abs(out[100] - 0.5) < 1e-6);
});

test("WAV encoder writes a valid 16 kHz mono PCM header", async () => {
  const wav = encodeWav(new Float32Array([0, 1, -1, 0.5]), 16000);
  const b = Buffer.from(await wav.arrayBuffer());
  assert.equal(b.toString("ascii", 0, 4), "RIFF");
  assert.equal(b.toString("ascii", 8, 12), "WAVE");
  assert.equal(b.readUInt16LE(22), 1);
  assert.equal(b.readUInt32LE(24), 16000);
  assert.equal(b.readUInt32LE(40), 8);
  assert.equal(b.readInt16LE(46), 0x7fff);
  assert.equal(b.readInt16LE(48), -0x8000);
});

test("speech recognition is primed with the patient's own names", () => {
  const terms = sttTerms(sofia);
  for (const t of ["Neo-Melubrina", "Ventolin inhalador", "Glucophage", "metamizol sódico", "Penicilina"]) assert.ok(terms.includes(t), `missing ${t}`);
  assert.ok(terms.length <= 40);
});

test("persona record ids are unique and prefixed by kind", () => {
  for (const p of PERSONAS) {
    const ids = [...p.allergies, ...p.medications, ...p.conditions, ...p.labs, ...p.documents].map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, `${p.id} has duplicate ids`);
    for (const a of p.allergies) assert.ok(a.id.startsWith("alg_"));
    for (const m of p.medications) assert.ok(m.id.startsWith("med_"));
    for (const c of p.conditions) assert.ok(c.id.startsWith("cnd_"));
    for (const l of p.labs) assert.ok(l.id.startsWith("lab_"));
  }
});

test("private context checks the record without posting it to the server", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ items: [], ms: 0 }));
  const wasPrivate = onDevice();
  t.after(() => setOnDevice(wasPrivate));
  setOnDevice(true);
  const input = {
    text: "I'd like to start amoxicillin.",
    speaker: "clinician",
    record: recordForContext(sofia),
    doctorLang: "en",
    local: "US",
    history: [],
    shown: [],
  };
  const result = await context(input);
  assert.equal(result.items[0]?.id, "alg_penicilina");
  assert.equal(result.items[0]?.level, "alert");
  assert.equal(fetch.mock.callCount(), 0);

  setOnDevice(false);
  await context(input);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(fetch.mock.calls[0].arguments[0], "/api/context");
});

test("offline history retrieves English and Spanish conditions and preserves ingredient identity", async () => {
  const { checkLine } = await import("../src/engine/context.ts");
  const run = (record, text) => checkLine({ record, text, speaker: "clinician", doctorLang: "en" });
  const record = { conditions: [{ id: "bp", name: "Hipertensión" }], allergies: [{ id: "li", substance: "lisinopril" }] };
  assert.deepEqual(run(record, "a history of high blood pressure").map(row => row.id), ["bp"]);
  const [allergy] = run(record, "Previously took lisinopril.");
  assert.equal(allergy.level, "relevant");
  assert.match(allergy.why, /RxCUI \d+/);
  assert.deepEqual(run(record, "no historical notes"), []);
});

test("a 2025 Mexican registration resolves a brand to the recorded generic", async () => {
  const { checkLine } = await import("../src/engine/context.ts");
  const record = { allergies: [{ id: "a1", substance: "Carboplatino", reaction: "rash" }] };
  const [item] = checkLine({ record, text: "Le daremos Karplaquim.", speaker: "clinician", doctorLang: "es" });
  assert.equal(item.id, "a1");
  assert.equal(item.level, "alert");
  // A word that is not near the brand stays quiet; near-spellings (speech recognition) are matched on purpose.
  assert.deepEqual(checkLine({ record, text: "Vamos a Karpatos.", speaker: "clinician", doctorLang: "es" }), []);
});

test("a brand outside the demo table resolves through its ATC class", async () => {
  const { checkLine } = await import("../src/engine/context.ts");
  const run = (record, text) => checkLine({ record, text, speaker: "clinician", doctorLang: "en" });
  const record = { allergies: [{ id: "family", substance: "NSAIDs", reaction: "swelling" }] };
  const [card] = run(record, "I will prescribe Dolobid.");
  assert.equal(card.id, "family");
  assert.equal(card.level, "alert");
  assert.match(card.why, /NSAID group.*diflunisal · RxCUI \d+ · ATC N02BA/);
  assert.equal(run(record, "We will avoid Dolobid.")[0].level, "relevant");
  // A single-ingredient allergy does not become a class allergy: Dolobid is diflunisal, not ibuprofen.
  assert.deepEqual(run({ allergies: [{ id: "other", substance: "ibuprofen" }] }, "Start Dolobid."), []);
});
