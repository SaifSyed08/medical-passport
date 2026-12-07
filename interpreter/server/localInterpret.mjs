// Private mode's interpreter step without a language model: what an offline phone translator does.
//   1. language (and so speaker) from the script and common words;
//   2. medicine names found, misheard spellings fixed, against the patient's list and the curated table,
//      including names written in Devanagari ("एस्थालिन" is Asthalin);
//   3. each name swapped for a placeholder, the line translated by NLLB-200 (server/local/sidecar.py), and the
//      placeholder replaced by the name the listener uses ("albuterol (Asthalin)" for a US clinician).
// Returns the same shape the cloud interpreter returns, so /api/interpret post-processes both the same way.
import { norm } from "./drugs.mjs";
import { translateLocal } from "./local.mjs";
import { fixHeard } from "./families.mjs";
import { findMentions, stripDose } from "./medicineMentions.mjs";

export { findMentions, fold, romanizeDevanagari } from "./medicineMentions.mjs";

/* ---------------------------------------------------------------- language */

const SCRIPT_LANGS = [
  [/[ऀ-ॿ]/, ["ne", "hi"]],
  [/[぀-ヿ]/, ["ja"]],
  [/[가-힯]/, ["ko"]],
  [/[一-鿿]/, ["ja", "zh"]],
  [/[؀-ۿ]/, ["ar", "ur", "fa"]],
  [/[Ѐ-ӿ]/, ["ru", "uk"]],
  [/[ঀ-৿]/, ["bn"]],
];
const COMMON = {
  en: /\b(the|and|you|your|i|i'm|is|are|to|of|for|with|this|that|it|have|take|let's|we|my|me|on|in|at|before|after|every|what|how)\b/g,
  es: /\b(el|la|los|las|de|que|y|en|un|una|por|para|con|es|al|del|mi|me|tomo|tengo|está|muy|pero|doctor|gracias|qué|cómo|día|hace)\b|[ñ¿¡áéíóú]/g,
  fr: /\b(le|la|les|de|des|et|je|vous|est|pour|avec|une|un|pas|que)\b/g,
  pt: /\b(o|a|os|as|de|que|e|em|um|uma|para|com|não|eu|você)\b|[ãõç]/g,
  de: /\b(der|die|das|und|ich|sie|ist|nicht|mit|für|ein|eine|zu)\b|[äöüß]/g,
};

export function detectLanguage(text, patientLang, doctorLang) {
  const pair = [patientLang, doctorLang];
  for (const [re, langs] of SCRIPT_LANGS) {
    if (!re.test(text)) continue;
    return pair.find((l) => langs.includes(l)) || langs[0];
  }
  // Latin script: whichever of the two languages its common words look like.
  const t = text.toLowerCase();
  const score = (l) => (COMMON[l] ? (t.match(COMMON[l]) || []).length : 0);
  const latin = pair.filter((l) => !SCRIPT_LANGS.some(([, ls]) => ls.includes(l)));
  if (latin.length === 1) return latin[0];
  if (latin.length === 0) return patientLang;
  return score(patientLang) > score(doctorLang) ? patientLang : doctorLang;
}

/** How the listener should hear a medicine: their local name, with the speaker's in brackets when it differs. */
function labelFor(m, { home, local, listener }) {
  const e = m.entry;
  if (!e) return m.name;
  const there = listener === "clinician" ? e.by[local] : e.by[home];
  if (!there) return m.name;
  const target = there.unavailable ? e.generic.replace(/\s*\(.*\)$/, "") : there.name;
  if (!target || norm(target) === norm(m.name)) return m.name;
  return `${target} (${m.name})`;
}

/* ---------------------------------------------------------------- terms machine translation gets wrong */

// A few everyday medical words the translation model mistranslates, handled like medicine names. Per spoken
// language, then per listener language. ("दम" is what Nepali speakers call asthma; NLLB reads it as breath.)
const GLOSSARY = {
  ne: [
    { re: /सि[टत][िी]\s?स्क्यान/u, to: { en: "CT scan", es: "tomografía", ja: "CT検査" } },
    { re: /(?<![ऀ-ॿ])दम(?![ऀ-ॿ])/u, to: { en: "asthma", es: "asma", ja: "喘息" } }],
};

/* ---------------------------------------------------------------- the step */

export async function interpretLocal({ text, patientLang, doctorLang, home, local, forced, meds }) {
  const language = detectLanguage(text, patientLang, doctorLang);
  let speaker = forced || (language === doctorLang && language !== patientLang ? "clinician" : "patient");
  const from = speaker === "clinician" ? doctorLang : patientLang;
  const to = speaker === "clinician" ? patientLang : doctorLang;
  const listener = speaker === "patient" ? "clinician" : "patient";

  // Cleaned: the heard line with medicine names spelled properly.
  text = fixHeard(text);
  const mentions = findMentions(text, meds);
  let cleaned = "";
  let at = 0;
  for (const m of mentions) {
    cleaned += text.slice(at, m.start);
    m.cStart = cleaned.length;
    cleaned += m.name;
    at = m.end;
  }
  cleaned = (cleaned + text.slice(at)).trim();

  // Placeholders the translation model copies through untouched: X1, X2...
  const slots = [];
  let masked = "";
  at = 0;
  const kept = [];
  for (const m of mentions) {
    masked += cleaned.slice(at, m.cStart);
    // A family word in its own script (ペニシリン) is a word the translator knows; a Latin drug name is kept.
    if (!m.entry && !m.med && !/^[A-Za-z]/.test(m.name)) {
      kept.push({ m, label: "" });
      masked += m.name;
      at = m.cStart + m.name.length;
      continue;
    }
    slots.push({ label: labelFor(m, { home, local, listener }), m });
    masked += `X${slots.length}`;
    at = m.cStart + m.name.length;
  }
  masked += cleaned.slice(at);
  for (const g of GLOSSARY[from] || []) {
    if (g.to[to] && g.re.test(masked)) {
      slots.push({ label: g.to[to], glossary: true });
      masked = masked.replace(g.re, `X${slots.length}`);
    }
  }

  // One sentence at a time translates more faithfully than a run-on paragraph.
  const sentences = masked.split(/(?<=[.!?।。？！])\s*/u).filter((s) => /[\p{L}\p{N}]/u.test(s));
  const { texts } = await translateLocal(sentences.length ? sentences : [masked], from, to);
  let translation = texts.join(to === "ja" || to === "zh" ? "" : " ").trim();
  let ok = true;
  slots.forEach((s, i) => {
    // The translator may pluralize a placeholder ("X1s"); the label stands as it is.
    const re = new RegExp(`X\\s?${i + 1}(?!\\d)(?:s\\b)?`);
    if (re.test(translation)) translation = translation.replace(re, s.label);
    else ok = false;
  });
  if (!ok) {
    // The model dropped a placeholder: translate the plain line instead; the route still localizes the names.
    const plain = await translateLocal([cleaned], from, to);
    translation = plain.texts[0] || translation;
  }

  const drugs = [...slots.filter((s) => !s.glossary), ...kept]
    .map(({ label, m }) => ({
      mentioned: m.name,
      translated: ok && label ? label : "",
      generic: m.entry?.generic || stripDose(m.med?.generic || m.name),
      home_name: "",
      local_name: "",
      status: "uncertain",
      note_listener: "",
      note_doctor: "",
      med_id: m.med?.id || "",
    }));
  return { language, speaker, cleaned, translation, drugs };
}
