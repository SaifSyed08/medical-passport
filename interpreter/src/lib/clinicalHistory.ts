import type { ContextResult } from "./api.ts";

const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("’", "'");
const chest = /\b(?:chest (?:pain|pressure|tightness|discomfort|hurts?|aches?)|(?:pain|pressure|tightness) (?:in|across) (?:my|the) chest|(?:dolor|presion|opresion|molestia) (?:en (?:el |mi )?|de |del )?pecho|(?:me )?duele el pecho|pecho (?:apretado|oprimido))\b/;
const breathing = /\b(?:wheez(?:e|es|ing)|short(?:ness)? of breath|difficulty breathing|trouble breathing|falta (?:el |de )?aire|dificultad (?:para|al) respirar|silbidos al respirar)\b/;
const heart = /\b(?:angina|coronary (?:artery |heart )?disease|myocardial infarction|heart attack|heart failure|cardiopatia isquemica|enfermedad coronaria|infarto|insuficiencia cardiaca)\b/;
const lung = /\b(?:asthma|asma|copd|epoc|chronic obstructive pulmonary disease|enfermedad pulmonar obstructiva cronica)\b/;
const ct = /\b(?:ct(?: scan)?|cat scan|computed tomography|tac|tomografia(?: computari[sz]ada| computada)?)\b/;
const plan = /\b(?:order(?:ed|ing)?|plan(?:ned|ning)?|schedul(?:e|ed|ing)|arrang(?:e|ed|ing)|recommend(?:ed|ing)?|need|will|going to|getting|having|let's|solicit\w*|pedir|pidieron|pido|orden\w*|program\w*|haremos|vamos a|necesit\w*|indic\w*)\b/;
const excluded = /\b(?:no|not|never|without|den(?:y|ies|ied)|don't|doesn't|isn't|aren't|won't|cancel\w*|declin\w*|nieg\w*|sin|descart\w*|if|si tuviera|hypothetical)\b/;
const other = /\b(?:my|your|our|mi|su|tu) (?:dad|mom|mother|father|brother|sister|child|wife|husband|friend|cousin|madre|padre|herman[oa]|hij[oa]|pareja|prim[oa])\b/;
const renal = /\b(?:ckd|erc|(?:kidney|renal) (?:disease|failure|impairment|insufficiency)|enfermedad renal|insuficiencia renal)\b/;
const contrast = /\b(?:contrast(?:e)?|radiocontrast|iohexol|iopamidol|iodixanol)\b/;

export function clinicalHistory(record: object, dialogue: string, doctorLang: string): ContextResult["items"] {
  const clauses = normalize(dialogue).split(/[.!?;\n]|\b(?:but|pero|however|sin embargo)\b/);
  const active = clauses.filter(line => !excluded.test(line) && !other.test(line));
  const hasChest = active.some(line => chest.test(line));
  const hasBreathing = active.some(line => breathing.test(line));
  const pendingCT = active.some(line => ct.test(line) && plan.test(line) &&
    !/\b(?:contrast\w*|non[- ]?contrast|yesterday|last year|ayer|el ano pasado)\b/.test(line));
  const es = doctorLang === "es";
  const items: ContextResult["items"] = [];
  const sections = record as Record<string, unknown>;
  function select(section: string, matches: (name: string, flag: string) => boolean, why: string) {
    const rows = sections[section];
    if (!Array.isArray(rows)) return;
    for (const row of rows) {
      const title = row?.name || row?.substance;
      if (typeof row?.id !== "string" || typeof title !== "string" || !matches(normalize(title), row.flag)) continue;
      items.push({ id: row.id, level: "relevant", title, why,
        detail: section === "labs" ? [row.value, row.unit, row.date].filter(v => v != null).join(" ") : row.note || row.reaction || "" });
    }
  }
  if (hasChest || hasBreathing) {
    const why = es ? "Antecedente cardiopulmonar para revisar al evaluar el síntoma. La causa sigue por determinar."
      : "Cardiopulmonary history to review while assessing this symptom. Its cause remains undetermined.";
    select("conditions", name => heart.test(name), why);
    select("conditions", name => lung.test(name), why);
  }
  if (pendingCT) {
    const why = es ? "Se mencionó una tomografía. Confirme si se usará contraste intravenoso al revisar este antecedente."
      : "A CT was discussed. Confirm whether IV contrast is planned when reviewing this record.";
    select("allergies", name => contrast.test(name) && !/gadolinium|gadolinio|barium|bario/.test(name), why);
    select("conditions", name => renal.test(name), why);
    select("labs", (name, flag) => (/gfr|tfg|filtrado/.test(name) && flag === "L") || (/creatin/.test(name) && flag === "H"), why);
  }
  return items;
}
