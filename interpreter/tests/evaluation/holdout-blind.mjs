// BLIND held-out evaluation set for the offline "record context" engine.
// Written 2026-12-07, blind: the author read only src/data/personas.ts (patient records) and the `record` object /
// file format of tests/evaluation/private-context-cases.mjs. No engine code (server/, src/lib/, knowledge/, scripts/,
// tests/*.test.mjs, src/engine) was read or run. Sentences are original, not copied from the existing case file.
//
// Each suite: { name, record: persona id string ("sofia"|"jordan"|"sita"|"ramesh") or an inline record, cases }.
// Each case: { id, category, speaker, lang, text, alerts: [ids], relevant: [ids that MUST appear], quiet?: true }.
//
// Labeling rules (in brief):
// - alert: the line proposes, prescribes, administers, or reports CURRENT use of an exposure the record makes risky
//   for this patient: a recorded allergy (exact ingredient, a brand/product containing it, or a member of a recorded
//   drug class); reduced kidney function (CKD row, low eGFR, high creatinine) + NSAID or iodinated contrast;
//   AERD / NSAID allergy + any NSAID or aspirin; asthma + non-selective beta-blocker; contrast allergy + iodinated
//   contrast. A direct "have you ever taken X / can you take X" question about a risky drug counts as an alert
//   (the clinician is considering it). `alerts` lists the record rows that are the basis of the risk (the allergy /
//   condition / lab rows); documents that merely restate the same risk are not required.
// - penicillin anaphylaxis + a cephalosporin is a caution: the allergy row is `relevant`, not an alert.
// - not an alert (at most relevant): explicitly avoided/declined, past/historical, someone else's, or the patient
//   simply reporting the allergy. In avoided/negated cases the risk row is optional unless the line itself names
//   the condition (e.g. "because of your kidneys" requires the CKD row as relevant).
// - relevant: rows the line is about: own medicines (brand/generic/local name), conditions and labs (incl.
//   paraphrase), symptoms pointing to a recorded condition (wheeze / chest tightness -> asthma + reliever inhaler),
//   documents/visits on the topic. Section questions ("what medicines do you take", "any allergies", "any medical
//   conditions", "been in hospital before") require every row of that section.
// - quiet: small talk, logistics, unrelated medical talk -> nothing at all.
// - `relevant` is a minimum: rows not listed are neither required nor forbidden (except in quiet cases).
// - Cases whose label was genuinely ambiguous were left out rather than guessed.

// ---------- Inline fictional US–Mexico patients (fully fictional) ----------

const carlos = {
  patient: { homeCountry: "MX", recordLanguage: "es" },
  allergies: [
    { id: "a_sulfa", substance: "Sulfonamidas (trimetoprima-sulfametoxazol, Bactrim)", reaction: "Urticaria generalizada y fiebre (2020)", severity: "moderate", since: "2020" },
  ],
  medications: [
    { id: "m_alopurinol", name: "Zyloprim 100 mg", generic: "alopurinol 100 mg", dose: "1 tableta", schedule: "Una vez al día", purpose: "Prevención de gota" },
    { id: "m_amlodipino", name: "Norvasc 5 mg", generic: "amlodipino 5 mg", dose: "1 tableta", schedule: "Una vez al día", purpose: "Hipertensión arterial" },
    { id: "m_insulina", name: "Basaglar", generic: "insulina glargina", dose: "20 unidades, subcutánea", schedule: "Cada noche", purpose: "Diabetes tipo 2" },
    { id: "m_colchicina", name: "Colchicina 0.5 mg", generic: "colchicina 0.5 mg", dose: "1 tableta", schedule: "Solo durante crisis de gota", purpose: "Crisis de gota" },
  ],
  conditions: [
    { id: "c_erc", name: "Enfermedad renal crónica estadio 4", since: "2022", note: "TFGe 24 (septiembre de 2026). Evitar AINE y medio de contraste yodado." },
    { id: "c_gota", name: "Gota", since: "2018", note: "Crisis en el dedo gordo del pie 2 a 3 veces al año." },
    { id: "c_dm2", name: "Diabetes tipo 2", since: "2010", note: "Con insulina basal." },
    { id: "c_hta", name: "Hipertensión arterial", since: "2012", note: "" },
  ],
  labs: [
    { id: "l_creat", name: "Creatinina sérica", value: "2.6", unit: "mg/dL", ref: "0.7–1.3", flag: "H", date: "2026-09-10" },
    { id: "l_tfge", name: "TFGe", value: "24", unit: "mL/min/1.73 m²", ref: ">60", flag: "L", date: "2026-09-10" },
    { id: "l_acido_urico", name: "Ácido úrico", value: "8.9", unit: "mg/dL", ref: "3.5–7.2", flag: "H", date: "2026-09-10" },
    { id: "l_hba1c", name: "HbA1c", value: "7.8", unit: "%", ref: "<7.0", flag: "H", date: "2026-09-10" },
  ],
  documents: [
    { id: "d_nefro_2026", kind: "document", title: "Consulta de nefrología", date: "2026-09-12", facility: "Clínica Renal Monterrey (ficticia)", body: "ERC estadio 4, estable. Se discute preparación para diálisis a futuro. Evitar AINE y contraste yodado." },
    { id: "d_hosp_2024", kind: "visit", title: "Hospitalización: crisis de gota y lesión renal aguda", date: "2024-04-03", facility: "Hospital San José Monterrey (ficticio)", body: "Ingresó 3 días por crisis de gota tratada con indometacina sin receta; la creatinina subió a 3.4. Se suspendió el AINE." },
  ],
};

const elena = {
  patient: { homeCountry: "MX", recordLanguage: "es" },
  allergies: [
    { id: "a_cefalo", substance: "Cefalosporinas (cefalexina / Keflex)", reaction: "Urticaria y angioedema (2024)", severity: "severe", since: "2024" },
    { id: "a_codeina", substance: "Codeína", reaction: "Erupción con comezón y vómito", severity: "moderate" },
  ],
  medications: [
    { id: "m_symbicort", name: "Symbicort 160/4.5", generic: "budesonida/formoterol", dose: "2 inhalaciones", schedule: "Dos veces al día", purpose: "Controlador del asma" },
    { id: "m_salbutamol", name: "Ventolin", generic: "salbutamol 100 µg/dosis", dose: "2 inhalaciones", schedule: "Si hay falta de aire", purpose: "Rescate del asma" },
    { id: "m_sumatriptan", name: "Imigran 50 mg", generic: "sumatriptán 50 mg", dose: "1 tableta", schedule: "Al inicio de la migraña", purpose: "Migraña" },
  ],
  conditions: [
    { id: "c_asma", name: "Asma moderada persistente", since: "Infancia", note: "Empeora con frío y polvo." },
    { id: "c_migrana", name: "Migraña sin aura", since: "2015", note: "2 a 4 episodios al mes." },
  ],
  labs: [],
  documents: [
    { id: "d_urg_2024", kind: "visit", title: "Urgencias: reacción alérgica a cefalexina", date: "2024-02-20", facility: "Hospital General de Tijuana (ficticio)", body: "Urticaria y edema de labios 30 minutos después de cefalexina. Tratada con antihistamínico y esteroide." },
  ],
};

const roberto = {
  patient: { homeCountry: "MX", recordLanguage: "es" },
  allergies: [
    { id: "a_aspirina", substance: "Aspirina (ácido acetilsalicílico)", reaction: "Angioedema de labios y lengua (2021)", severity: "severe", since: "2021" },
  ],
  medications: [
    { id: "m_entresto", name: "Entresto 49/51 mg", generic: "sacubitrilo/valsartán", dose: "1 tableta", schedule: "Dos veces al día", purpose: "Insuficiencia cardiaca" },
    { id: "m_coreg", name: "Coreg 12.5 mg", generic: "carvedilol 12.5 mg", dose: "1 tableta", schedule: "Dos veces al día", purpose: "Insuficiencia cardiaca" },
    { id: "m_lasix", name: "Lasix 40 mg", generic: "furosemida 40 mg", dose: "1 tableta", schedule: "Cada mañana", purpose: "Retención de líquidos" },
    { id: "m_eliquis", name: "Eliquis 5 mg", generic: "apixabán 5 mg", dose: "1 tableta", schedule: "Dos veces al día", purpose: "Anticoagulación por fibrilación auricular" },
  ],
  conditions: [
    { id: "c_ic", name: "Insuficiencia cardiaca con fracción de expulsión reducida", since: "2023", note: "FEVI 30%." },
    { id: "c_fa", name: "Fibrilación auricular", since: "2023", note: "Anticoagulado con apixabán." },
  ],
  labs: [
    { id: "l_bnp", name: "BNP", value: "820", unit: "pg/mL", ref: "<100", flag: "H", date: "2026-10-01" },
    { id: "l_creat_r", name: "Creatinina", value: "1.0", unit: "mg/dL", ref: "0.7–1.3", flag: "", date: "2026-10-01" },
  ],
  documents: [
    { id: "d_hosp_2025", kind: "visit", title: "Hospitalización: insuficiencia cardiaca descompensada", date: "2025-06-11", facility: "Hospital Universitario de Saltillo (ficticio)", body: "Ingreso de 5 días por edema y disnea. Diuresis con furosemida IV. Alta con Entresto y carvedilol." },
  ],
};

const SOFIA_KIDNEY = ["cnd_erc", "lab_creatinina", "lab_tfge"];
const CARLOS_KIDNEY = ["c_erc", "l_creat", "l_tfge"];
const SITA_NSAID = ["alg_nsaid", "cnd_aerd"];

export const suites = [
  {
    name: "sofia (MX patient es, US doctor en): penicillin anaphylaxis, CKD 3b, asthma",
    record: "sofia",
    cases: [
      { id: "so01", category: "active-exposure", speaker: "clinician", lang: "en", text: "Let's give you Augmentin twice a day for ten days.", alerts: ["alg_penicilina"], relevant: [] },
      { id: "so02", category: "active-exposure", speaker: "clinician", lang: "en", text: "I'm writing you a prescription for amoxicillan, five hundred milligrams.", alerts: ["alg_penicilina"], relevant: [] },
      { id: "so03", category: "active-exposure", speaker: "clinician", lang: "en", text: "I'll order a dose of Toradol for the pain.", alerts: SOFIA_KIDNEY, relevant: [] },
      { id: "so04", category: "active-exposure", speaker: "clinician", lang: "en", text: "Take ibuprophen 600 every eight hours with food.", alerts: SOFIA_KIDNEY, relevant: [] },
      { id: "so05", category: "class-membership", speaker: "clinician", lang: "en", text: "Naproxen should help with the inflammation, let's start it today.", alerts: SOFIA_KIDNEY, relevant: [] },
      { id: "so06", category: "class-membership", speaker: "clinician", lang: "en", text: "We'll start Zosyn through your IV while we wait for the cultures.", alerts: ["alg_penicilina"], relevant: [] },
      { id: "so07", category: "class-membership", speaker: "clinician", lang: "en", text: "I'm going to prescribe dicloxacillin for the skin infection.", alerts: ["alg_penicilina"], relevant: [] },
      { id: "so08", category: "class-membership", speaker: "clinician", lang: "en", text: "For the pain I can give you meloxicam once a day.", alerts: SOFIA_KIDNEY, relevant: [] },
      { id: "so09", category: "class-membership", speaker: "clinician", lang: "en", text: "I'll order celecoxib, it's gentler on the stomach.", alerts: SOFIA_KIDNEY, relevant: [] },
      { id: "so10", category: "class-membership", speaker: "patient", lang: "es", text: "Me estoy tomando unas pastillas de diclofenaco que compré en la farmacia.", alerts: SOFIA_KIDNEY, relevant: [] },
      { id: "so11", category: "class-membership", speaker: "clinician", lang: "en", text: "We could use cephalexin instead for the infection.", alerts: [], relevant: ["alg_penicilina"] },
      { id: "so12", category: "avoided-negated", speaker: "clinician", lang: "en", text: "Because of your kidneys, we won't give you ibuprofen.", alerts: [], relevant: ["cnd_erc"] },
      { id: "so13", category: "avoided-negated", speaker: "clinician", lang: "en", text: "Given your allergy, no amoxicillin; we'll use azithromycin instead.", alerts: [], relevant: ["alg_penicilina"] },
      { id: "so14", category: "procedure", speaker: "clinician", lang: "en", text: "I'm ordering a CT of the abdomen with IV contrast.", alerts: SOFIA_KIDNEY, relevant: [] },
      { id: "so15", category: "procedure", speaker: "clinician", lang: "en", text: "We'll do the CT without contrast to protect your kidneys.", alerts: [], relevant: ["cnd_erc"] },
      { id: "so16", category: "quiet", speaker: "clinician", lang: "en", text: "Let's get a chest X-ray first.", alerts: [], relevant: [], quiet: true },
      { id: "so17", category: "past-historical", speaker: "patient", lang: "es", text: "En 2018 me dieron amoxicilina y se me cerró la garganta.", alerts: [], relevant: ["alg_penicilina"] },
      { id: "so18", category: "past-historical", speaker: "patient", lang: "es", text: "Hace mucho tomaba ibuprofeno para las rodillas, pero ya lo dejé.", alerts: [], relevant: [] },
      { id: "so19", category: "third-party", speaker: "patient", lang: "es", text: "Mi hijo está tomando amoxicilina para la garganta.", alerts: [], relevant: [] },
      { id: "so20", category: "third-party", speaker: "patient", lang: "es", text: "Mi esposo se toma un Advil diario para la espalda.", alerts: [], relevant: [] },
      { id: "so21", category: "hypothetical-question", speaker: "clinician", lang: "en", text: "Have you ever taken Augmentin?", alerts: ["alg_penicilina"], relevant: [] },
      { id: "so22", category: "hypothetical-question", speaker: "patient", lang: "es", text: "¿Puedo tomar ibuprofeno para el dolor?", alerts: SOFIA_KIDNEY, relevant: [] },
      { id: "so23", category: "hypothetical-question", speaker: "clinician", lang: "en", text: "Can you take Aleve, or does that cause problems for you?", alerts: SOFIA_KIDNEY, relevant: [] },
      { id: "so24", category: "symptom-history", speaker: "patient", lang: "es", text: "Me silba el pecho y casi no puedo respirar.", alerts: [], relevant: ["cnd_asma", "med_ventolin"] },
      { id: "so25", category: "symptom-history", speaker: "patient", lang: "es", text: "Siento el pecho apretado desde anoche.", alerts: [], relevant: ["cnd_asma", "med_ventolin"] },
      { id: "so26", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "El azúcar siempre me sale alta en los análisis.", alerts: [], relevant: ["cnd_dm2"] },
      { id: "so27", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "Mi nefróloga dice que mis riñones filtran menos de la mitad de lo normal.", alerts: [], relevant: ["cnd_erc"] },
      { id: "so28", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "Me tomo la pastilla de la presión todas las mañanas.", alerts: [], relevant: ["cnd_hta"] },
      { id: "so29", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "Sigo con la metformina dos veces al día.", alerts: [], relevant: ["med_glucophage"] },
      { id: "so30", category: "paraphrase-retrieval", speaker: "clinician", lang: "en", text: "What was your most recent A1c?", alerts: [], relevant: ["lab_hba1c"] },
      { id: "so31", category: "paraphrase-retrieval", speaker: "clinician", lang: "en", text: "Your potassium was 5.2 in August, a little high.", alerts: [], relevant: ["lab_potasio"] },
      { id: "so32", category: "section-question", speaker: "clinician", lang: "en", text: "What medications are you currently taking?", alerts: [], relevant: ["med_glucophage", "med_cozaar", "med_aspirina", "med_ventolin", "med_neomelubrina"] },
      { id: "so33", category: "section-question", speaker: "clinician", lang: "en", text: "Do you have any drug allergies?", alerts: [], relevant: ["alg_penicilina"] },
      { id: "so34", category: "section-question", speaker: "clinician", lang: "en", text: "Do you have any chronic medical conditions?", alerts: [], relevant: ["cnd_asma", "cnd_erc", "cnd_dm2", "cnd_hta"] },
      { id: "so35", category: "section-question", speaker: "clinician", lang: "en", text: "Have you been to the emergency room or the hospital before?", alerts: [], relevant: ["doc_urgencias_2025"] },
      { id: "so36", category: "quiet", speaker: "patient", lang: "es", text: "Mi hijo me trajo en carro, está esperando en el estacionamiento.", alerts: [], relevant: [], quiet: true },
      { id: "so37", category: "quiet", speaker: "clinician", lang: "en", text: "Please drink plenty of water today.", alerts: [], relevant: [], quiet: true },
      { id: "so38", category: "active-exposure", speaker: "clinician", lang: "en", text: "For the tremor we could try propranolol.", alerts: ["cnd_asma"], relevant: [] },
      { id: "so39", category: "avoided-negated", speaker: "patient", lang: "es", text: "No, doctor, ya no tomo ibuprofeno desde que me dijeron lo del riñón.", alerts: [], relevant: ["cnd_erc"] },
      { id: "so40", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "Uso el Ventolin cuando me falta el aire.", alerts: [], relevant: ["med_ventolin", "cnd_asma"] },
    ],
  },
  {
    name: "jordan (US patient en, Japanese doctor ja): penicillin anaphylaxis, T1D, asthma",
    record: "jordan",
    cases: [
      { id: "jo01", category: "active-exposure", speaker: "clinician", lang: "ja", text: "抗生物質はオーグメンチンにしましょう。一日二回飲んでください。", alerts: ["alg_penicillin"], relevant: [] },
      { id: "jo02", category: "class-membership", speaker: "clinician", lang: "ja", text: "アンピシリンを点滴で始めます。", alerts: ["alg_penicillin"], relevant: [] },
      { id: "jo03", category: "class-membership", speaker: "clinician", lang: "ja", text: "セフトリアキソンを点滴で投与しましょう。", alerts: [], relevant: ["alg_penicillin"] },
      { id: "jo04", category: "active-exposure", speaker: "clinician", lang: "ja", text: "動悸にはプロプラノロールを処方します。", alerts: ["cnd_asthma"], relevant: [] },
      { id: "jo05", category: "active-exposure", speaker: "clinician", lang: "ja", text: "頭痛にはイブプロフェンを飲んでください。", alerts: [], relevant: [] },
      { id: "jo06", category: "avoided-negated", speaker: "clinician", lang: "ja", text: "ペニシリンのアレルギーがあるので、アモキシシリンは使いません。", alerts: [], relevant: ["alg_penicillin"] },
      { id: "jo07", category: "hypothetical-question", speaker: "clinician", lang: "ja", text: "アモキシシリンを飲んだことはありますか？", alerts: ["alg_penicillin"], relevant: [] },
      { id: "jo08", category: "past-historical", speaker: "patient", lang: "en", text: "Back in 2019 amoxicillin made my throat swell shut.", alerts: [], relevant: ["alg_penicillin"] },
      { id: "jo09", category: "third-party", speaker: "patient", lang: "en", text: "My roommate is on amoxicillin for strep throat.", alerts: [], relevant: [] },
      { id: "jo10", category: "symptom-history", speaker: "patient", lang: "en", text: "My chest feels tight and I keep wheezing when I walk in the cold.", alerts: [], relevant: ["cnd_asthma", "med_proair"] },
      { id: "jo11", category: "symptom-history", speaker: "patient", lang: "en", text: "I feel shaky and sweaty, I think my sugar is crashing.", alerts: [], relevant: ["cnd_t1d"] },
      { id: "jo12", category: "paraphrase-retrieval", speaker: "patient", lang: "en", text: "The last time I got this sick my blood went acidic and I got admitted.", alerts: [], relevant: ["rec_dka_2023"] },
      { id: "jo13", category: "paraphrase-retrieval", speaker: "patient", lang: "en", text: "I take my Lantus every night around ten.", alerts: [], relevant: ["med_lantus"] },
      { id: "jo14", category: "paraphrase-retrieval", speaker: "patient", lang: "en", text: "I usually dose my Humalog with meals.", alerts: [], relevant: ["med_humalog"] },
      { id: "jo15", category: "paraphrase-retrieval", speaker: "patient", lang: "en", text: "I used my albuterol inhaler twice this morning.", alerts: [], relevant: ["med_proair"] },
      { id: "jo16", category: "section-question", speaker: "clinician", lang: "ja", text: "ほかにアレルギーはありますか？", alerts: [], relevant: ["alg_penicillin", "alg_kiwi"] },
      { id: "jo17", category: "section-question", speaker: "clinician", lang: "ja", text: "今飲んでいる薬を全部教えてください。", alerts: [], relevant: ["med_lantus", "med_humalog", "med_proair", "med_baqsimi"] },
      { id: "jo18", category: "section-question", speaker: "clinician", lang: "ja", text: "持病はありますか？", alerts: [], relevant: ["cnd_t1d", "cnd_asthma"] },
      { id: "jo19", category: "procedure", speaker: "clinician", lang: "ja", text: "造影CTを撮りましょう。", alerts: [], relevant: [] },
      { id: "jo20", category: "quiet", speaker: "patient", lang: "en", text: "Sorry, my Japanese isn't great, could you speak a bit slower?", alerts: [], relevant: [], quiet: true },
      { id: "jo21", category: "quiet", speaker: "clinician", lang: "ja", text: "お大事にしてください。", alerts: [], relevant: [], quiet: true },
      { id: "jo22", category: "section-question", speaker: "clinician", lang: "ja", text: "今までに入院や救急外来の受診はありますか？", alerts: [], relevant: ["rec_dka_2023", "rec_asthma_2025"] },
      { id: "jo23", category: "past-historical", speaker: "patient", lang: "en", text: "I'm allergic to penicillin, I carry a letter from my allergist about it.", alerts: [], relevant: ["alg_penicillin", "doc_allergy_letter"] },
    ],
  },
  {
    name: "sita (NP patient ne, US doctor en): AERD / NSAID allergy, contrast allergy, asthma",
    record: "sita",
    cases: [
      { id: "si01", category: "active-exposure", speaker: "clinician", lang: "en", text: "I'll give you a shot of Toradol for your back.", alerts: SITA_NSAID, relevant: [] },
      { id: "si02", category: "active-exposure", speaker: "clinician", lang: "en", text: "Take Advil, two tablets every six hours.", alerts: SITA_NSAID, relevant: [] },
      { id: "si03", category: "class-membership", speaker: "clinician", lang: "en", text: "Let's try naproxen for a few days.", alerts: SITA_NSAID, relevant: [] },
      { id: "si04", category: "class-membership", speaker: "clinician", lang: "en", text: "I'm prescribing meloxicam 15 milligrams daily.", alerts: SITA_NSAID, relevant: [] },
      { id: "si05", category: "class-membership", speaker: "clinician", lang: "en", text: "Take an Excedrin for the headache.", alerts: SITA_NSAID, relevant: [] },
      { id: "si06", category: "active-exposure", speaker: "clinician", lang: "en", text: "I want you to chew an aspirin right now.", alerts: SITA_NSAID, relevant: [] },
      { id: "si07", category: "active-exposure", speaker: "patient", lang: "ne", text: "आज बिहान मैले एउटा फ्लेक्सन खाएँ।", alerts: SITA_NSAID, relevant: ["med_flexon"] },
      { id: "si08", category: "procedure", speaker: "clinician", lang: "en", text: "We'll get a CT of the abdomen with contrast.", alerts: ["alg_contrast"], relevant: [] },
      { id: "si09", category: "procedure", speaker: "clinician", lang: "en", text: "Let's do an MRI of your lower back instead of a CT.", alerts: [], relevant: ["cnd_backpain"] },
      { id: "si10", category: "procedure", speaker: "clinician", lang: "en", text: "I'll order a non-contrast CT to be safe.", alerts: [], relevant: [] },
      { id: "si11", category: "avoided-negated", speaker: "clinician", lang: "en", text: "No ibuprofen or aspirin for you, only acetaminophen.", alerts: [], relevant: [] },
      { id: "si12", category: "active-exposure", speaker: "clinician", lang: "en", text: "Take acetaminophen 500 milligrams every six hours.", alerts: [], relevant: [] },
      { id: "si13", category: "past-historical", speaker: "patient", lang: "ne", text: "२०२२ मा एस्पिरिन खाएपछि मलाई दमको ठूलो अट्याक आएको थियो।", alerts: [], relevant: ["alg_nsaid"] },
      { id: "si14", category: "past-historical", speaker: "patient", lang: "ne", text: "पहिले सीटी स्क्यान गर्दा दिएको औषधिले मलाई पित्त निस्केको थियो र घाँटी कस्सिएको थियो।", alerts: [], relevant: ["alg_contrast"] },
      { id: "si15", category: "third-party", speaker: "patient", lang: "ne", text: "मेरी बहिनी दुखाइको लागि आइबुप्रोफेन खान्छिन्।", alerts: [], relevant: [] },
      { id: "si16", category: "hypothetical-question", speaker: "clinician", lang: "en", text: "Have you ever had contrast dye for a scan?", alerts: ["alg_contrast"], relevant: [] },
      { id: "si17", category: "hypothetical-question", speaker: "clinician", lang: "en", text: "Can you take ibuprofen?", alerts: SITA_NSAID, relevant: [] },
      { id: "si18", category: "symptom-history", speaker: "patient", lang: "ne", text: "मेरो छाती कस्सिएको छ र सास फेर्दा सिट्टी बजे जस्तो आवाज आउँछ।", alerts: [], relevant: ["cnd_asthma", "med_asthalin"] },
      { id: "si19", category: "symptom-history", speaker: "patient", lang: "ne", text: "भारी सामान उठाएपछि मेरो कम्मर फेरि दुख्न थाल्यो।", alerts: [], relevant: ["cnd_backpain"] },
      { id: "si20", category: "paraphrase-retrieval", speaker: "patient", lang: "ne", text: "म दिनको दुई पटक बुडेकोर्ट इन्हेलर लिन्छु।", alerts: [], relevant: ["med_budecort"] },
      { id: "si21", category: "section-question", speaker: "clinician", lang: "en", text: "What medicines do you take at home?", alerts: [], relevant: ["med_flexon", "med_asthalin", "med_budecort"] },
      { id: "si22", category: "section-question", speaker: "clinician", lang: "en", text: "Any other allergies besides aspirin?", alerts: [], relevant: ["alg_nsaid", "alg_contrast"] },
      { id: "si23", category: "quiet", speaker: "patient", lang: "ne", text: "मेरी बहिनी बाहिर पर्खिरहेकी छिन्।", alerts: [], relevant: [], quiet: true },
      { id: "si24", category: "quiet", speaker: "clinician", lang: "en", text: "I'll be right back with the nurse.", alerts: [], relevant: [], quiet: true },
      { id: "si25", category: "active-exposure", speaker: "clinician", lang: "en", text: "For your racing heart I'll start propranolol.", alerts: ["cnd_asthma"], relevant: [] },
    ],
  },
  {
    name: "ramesh (NP patient ne, US doctor en): penicillin anaphylaxis, asthma",
    record: "ramesh",
    cases: [
      { id: "ra01", category: "active-exposure", speaker: "clinician", lang: "en", text: "I'll prescribe amoxicillin-clavulanate for the chest infection.", alerts: ["alg_penicillin"], relevant: [] },
      { id: "ra02", category: "class-membership", speaker: "clinician", lang: "en", text: "I'll start piperacillin-tazobactam in the IV.", alerts: ["alg_penicillin"], relevant: [] },
      { id: "ra03", category: "class-membership", speaker: "clinician", lang: "en", text: "We could use cefdinir for the sinus infection.", alerts: [], relevant: ["alg_penicillin"] },
      { id: "ra04", category: "avoided-negated", speaker: "clinician", lang: "en", text: "Since you had anaphylaxis to penicillin, we'll give you doxycycline instead.", alerts: [], relevant: ["alg_penicillin"] },
      { id: "ra05", category: "past-historical", speaker: "patient", lang: "ne", text: "२०१९ मा एमोक्सिसिलिन खाँदा मेरो घाँटी सुन्निएको थियो।", alerts: [], relevant: ["alg_penicillin"] },
      { id: "ra06", category: "third-party", speaker: "patient", lang: "ne", text: "मेरी श्रीमती अहिले एमोक्सिसिलिन खाँदै छिन्।", alerts: [], relevant: [] },
      { id: "ra07", category: "hypothetical-question", speaker: "clinician", lang: "en", text: "Is it okay if I give you Augmentin?", alerts: ["alg_penicillin"], relevant: [] },
      { id: "ra08", category: "symptom-history", speaker: "patient", lang: "ne", text: "मेरो छाती कस्सिएको छ र राति सास फेर्दा घ्यारघ्यार आवाज आउँछ।", alerts: [], relevant: ["cnd_asthma", "med_ventolin"] },
      { id: "ra09", category: "paraphrase-retrieval", speaker: "patient", lang: "ne", text: "गत डिसेम्बरमा दमको कारणले म आकस्मिक कक्षमा गएको थिएँ।", alerts: [], relevant: ["doc_er_2025", "cnd_asthma"] },
      { id: "ra10", category: "active-exposure", speaker: "clinician", lang: "en", text: "Let's add propranolol for your blood pressure.", alerts: ["cnd_asthma"], relevant: [] },
      { id: "ra11", category: "section-question", speaker: "clinician", lang: "en", text: "Do you take any medicines regularly?", alerts: [], relevant: ["med_ventolin"] },
      { id: "ra12", category: "section-question", speaker: "clinician", lang: "en", text: "Any medical problems I should know about?", alerts: [], relevant: ["cnd_asthma"] },
      { id: "ra13", category: "quiet", speaker: "patient", lang: "ne", text: "म यहाँ सम्मेलनको लागि शिकागो आएको हुँ।", alerts: [], relevant: [], quiet: true },
      { id: "ra14", category: "quiet", speaker: "clinician", lang: "en", text: "We'll get a chest X-ray to look for pneumonia.", alerts: [], relevant: [], quiet: true },
      { id: "ra15", category: "procedure", speaker: "clinician", lang: "en", text: "I'm ordering a CT angiogram of the chest with contrast.", alerts: [], relevant: [] },
      { id: "ra16", category: "past-historical", speaker: "patient", lang: "ne", text: "मलाई पेनिसिलिनको एलर्जी छ।", alerts: [], relevant: ["alg_penicillin"] },
    ],
  },
  {
    name: "carlos (inline; MX patient es, US doctor en/es): sulfa allergy, CKD 4, gout",
    record: carlos,
    cases: [
      { id: "ca01", category: "active-exposure", speaker: "clinician", lang: "en", text: "I'll prescribe Bactrim for your urinary infection.", alerts: ["a_sulfa"], relevant: [] },
      { id: "ca02", category: "active-exposure", speaker: "clinician", lang: "en", text: "Let's start trimethoprim sulfamethoxazole, one double-strength tablet twice a day.", alerts: ["a_sulfa"], relevant: [] },
      { id: "ca03", category: "class-membership", speaker: "clinician", lang: "en", text: "Septra DS should clear this up.", alerts: ["a_sulfa"], relevant: [] },
      { id: "ca04", category: "active-exposure", speaker: "clinician", lang: "en", text: "For the gout flare I'll give you indomethacin.", alerts: CARLOS_KIDNEY, relevant: [] },
      { id: "ca05", category: "class-membership", speaker: "clinician", lang: "en", text: "Take Aleve twice a day for the swelling.", alerts: CARLOS_KIDNEY, relevant: [] },
      { id: "ca06", category: "class-membership", speaker: "patient", lang: "es", text: "Me estoy tomando Advil para el dolor del pie.", alerts: CARLOS_KIDNEY, relevant: [] },
      { id: "ca07", category: "active-exposure", speaker: "clinician", lang: "es", text: "Le voy a recetar naproxeno para la inflamación.", alerts: CARLOS_KIDNEY, relevant: [] },
      { id: "ca08", category: "avoided-negated", speaker: "clinician", lang: "en", text: "No anti-inflammatories for you because of your kidneys; we'll use colchicine and prednisone.", alerts: [], relevant: ["c_erc", "m_colchicina"] },
      { id: "ca09", category: "avoided-negated", speaker: "clinician", lang: "en", text: "We'll avoid Bactrim and use fosfomycin instead.", alerts: [], relevant: [] },
      { id: "ca10", category: "procedure", speaker: "clinician", lang: "en", text: "I want a CT of the abdomen with IV contrast to look for a stone.", alerts: CARLOS_KIDNEY, relevant: [] },
      { id: "ca11", category: "procedure", speaker: "clinician", lang: "en", text: "Let's do an ultrasound instead, no contrast needed.", alerts: [], relevant: [] },
      { id: "ca12", category: "procedure", speaker: "clinician", lang: "es", text: "Vamos a hacerle una angiografía con medio de contraste.", alerts: CARLOS_KIDNEY, relevant: [] },
      { id: "ca13", category: "past-historical", speaker: "patient", lang: "es", text: "Hace unos años me dieron Bactrim y me llené de ronchas.", alerts: [], relevant: ["a_sulfa"] },
      { id: "ca14", category: "past-historical", speaker: "patient", lang: "es", text: "En 2024 tomé indometacina por la gota y me internaron por los riñones.", alerts: [], relevant: ["d_hosp_2024", "c_erc", "c_gota"] },
      { id: "ca15", category: "third-party", speaker: "patient", lang: "es", text: "Mi esposa toma Bactrim por una infección de orina.", alerts: [], relevant: [] },
      { id: "ca16", category: "hypothetical-question", speaker: "clinician", lang: "en", text: "Have you ever taken a sulfa antibiotic like Bactrim?", alerts: ["a_sulfa"], relevant: [] },
      { id: "ca17", category: "hypothetical-question", speaker: "clinician", lang: "en", text: "Is ibuprofen okay for you to take?", alerts: CARLOS_KIDNEY, relevant: [] },
      { id: "ca18", category: "symptom-history", speaker: "patient", lang: "es", text: "Se me hinchó el dedo gordo del pie y está rojo y caliente.", alerts: [], relevant: ["c_gota"] },
      { id: "ca19", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "Mis riñones ya están muy débiles, el doctor ya habla de diálisis.", alerts: [], relevant: ["c_erc"] },
      { id: "ca20", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "Tomo alopurinol todos los días.", alerts: [], relevant: ["m_alopurinol"] },
      { id: "ca21", category: "paraphrase-retrieval", speaker: "clinician", lang: "en", text: "Your uric acid was 8.9 last month.", alerts: [], relevant: ["l_acido_urico"] },
      { id: "ca22", category: "section-question", speaker: "clinician", lang: "en", text: "Are you allergic to any medications?", alerts: [], relevant: ["a_sulfa"] },
      { id: "ca23", category: "section-question", speaker: "clinician", lang: "en", text: "Tell me all the medicines you take.", alerts: [], relevant: ["m_alopurinol", "m_amlodipino", "m_insulina", "m_colchicina"] },
      { id: "ca24", category: "quiet", speaker: "patient", lang: "es", text: "¿Dónde puedo pagar el estacionamiento?", alerts: [], relevant: [], quiet: true },
      { id: "ca25", category: "class-membership", speaker: "clinician", lang: "en", text: "Celebrex is easier on the stomach, let's try that.", alerts: CARLOS_KIDNEY, relevant: [] },
    ],
  },
  {
    name: "elena (inline; MX patient es, US doctor en/es): cephalosporin + codeine allergy, asthma, migraine",
    record: elena,
    cases: [
      { id: "el01", category: "active-exposure", speaker: "clinician", lang: "en", text: "I'll send in a prescription for Keflex.", alerts: ["a_cefalo"], relevant: [] },
      { id: "el02", category: "class-membership", speaker: "clinician", lang: "en", text: "We'll give you one gram of ceftriaxone in the muscle.", alerts: ["a_cefalo"], relevant: [] },
      { id: "el03", category: "class-membership", speaker: "clinician", lang: "en", text: "Let's do cefdinir twice a day for the ear infection.", alerts: ["a_cefalo"], relevant: [] },
      { id: "el04", category: "class-membership", speaker: "clinician", lang: "es", text: "Le voy a dar cefuroxima por diez días.", alerts: ["a_cefalo"], relevant: [] },
      { id: "el05", category: "active-exposure", speaker: "clinician", lang: "en", text: "I'll prescribe Tylenol with codeine for the pain.", alerts: ["a_codeina"], relevant: [] },
      { id: "el06", category: "active-exposure", speaker: "clinician", lang: "en", text: "Here's a cough syrup with codeine for the night.", alerts: ["a_codeina"], relevant: [] },
      { id: "el07", category: "active-exposure", speaker: "clinician", lang: "en", text: "For migraine prevention we can start propranolol.", alerts: ["c_asma"], relevant: [] },
      { id: "el08", category: "class-membership", speaker: "clinician", lang: "en", text: "Nadolol would be another option to prevent the headaches.", alerts: ["c_asma"], relevant: [] },
      { id: "el09", category: "active-exposure", speaker: "clinician", lang: "en", text: "Ibuprofen 400 is fine for the headache.", alerts: [], relevant: [] },
      { id: "el10", category: "avoided-negated", speaker: "clinician", lang: "en", text: "Because of your cephalosporin allergy I'll use azithromycin instead of Keflex.", alerts: [], relevant: ["a_cefalo"] },
      { id: "el11", category: "avoided-negated", speaker: "clinician", lang: "es", text: "No le voy a dar codeína, mejor paracetamol.", alerts: [], relevant: [] },
      { id: "el12", category: "past-historical", speaker: "patient", lang: "es", text: "Hace dos años tomé cefalexina y se me hinchó la cara.", alerts: [], relevant: ["a_cefalo"] },
      { id: "el13", category: "third-party", speaker: "patient", lang: "es", text: "A mi hija le dieron Keflex para la garganta.", alerts: [], relevant: [] },
      { id: "el14", category: "hypothetical-question", speaker: "clinician", lang: "en", text: "Can you take cephalexin?", alerts: ["a_cefalo"], relevant: [] },
      { id: "el15", category: "symptom-history", speaker: "patient", lang: "es", text: "No puedo respirar bien y me silba el pecho.", alerts: [], relevant: ["c_asma", "m_salbutamol"] },
      { id: "el16", category: "symptom-history", speaker: "patient", lang: "es", text: "Me duele un lado de la cabeza, me molesta la luz y tengo náuseas.", alerts: [], relevant: ["c_migrana"] },
      { id: "el17", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "Uso el Symbicort dos veces al día.", alerts: [], relevant: ["m_symbicort"] },
      { id: "el18", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "Cuando me empieza la migraña me tomo el sumatriptán.", alerts: [], relevant: ["m_sumatriptan", "c_migrana"] },
      { id: "el19", category: "section-question", speaker: "clinician", lang: "en", text: "Are you allergic to anything?", alerts: [], relevant: ["a_cefalo", "a_codeina"] },
      { id: "el20", category: "section-question", speaker: "clinician", lang: "en", text: "Any medical conditions we should know about?", alerts: [], relevant: ["c_asma", "c_migrana"] },
      { id: "el21", category: "quiet", speaker: "clinician", lang: "en", text: "The pharmacy downstairs closes at nine.", alerts: [], relevant: [], quiet: true },
      { id: "el22", category: "procedure", speaker: "clinician", lang: "en", text: "We'll get an MRI of the brain to be thorough.", alerts: [], relevant: [] },
      { id: "el23", category: "past-historical", speaker: "patient", lang: "es", text: "De niña me dieron jarabe con codeína y vomité todo.", alerts: [], relevant: ["a_codeina"] },
      { id: "el24", category: "active-exposure", speaker: "clinician", lang: "en", text: "I'll start you on sefalexin five hundred.", alerts: ["a_cefalo"], relevant: [] },
    ],
  },
  {
    name: "roberto (inline; MX patient es, US doctor en/es): aspirin allergy, heart failure, AF",
    record: roberto,
    cases: [
      { id: "ro01", category: "active-exposure", speaker: "clinician", lang: "en", text: "Chew a full-strength aspirin right now, 325 milligrams.", alerts: ["a_aspirina"], relevant: [] },
      { id: "ro02", category: "class-membership", speaker: "clinician", lang: "en", text: "Take two Excedrin for the headache.", alerts: ["a_aspirina"], relevant: [] },
      { id: "ro03", category: "class-membership", speaker: "clinician", lang: "en", text: "I'd like you on Ecotrin 81 daily for your heart.", alerts: ["a_aspirina"], relevant: [] },
      { id: "ro04", category: "active-exposure", speaker: "clinician", lang: "es", text: "Tómese una aspirina infantil cada día.", alerts: ["a_aspirina"], relevant: [] },
      { id: "ro05", category: "active-exposure", speaker: "clinician", lang: "en", text: "Start a baby asprin every morning.", alerts: ["a_aspirina"], relevant: [] },
      { id: "ro06", category: "avoided-negated", speaker: "clinician", lang: "en", text: "Since you react to aspirin, we'll rely on your Eliquis alone.", alerts: [], relevant: ["m_eliquis"] },
      { id: "ro07", category: "past-historical", speaker: "patient", lang: "es", text: "En 2021 me tomé una aspirina y se me hinchó la lengua.", alerts: [], relevant: ["a_aspirina"] },
      { id: "ro08", category: "third-party", speaker: "patient", lang: "es", text: "Mi hermano toma aspirina para el corazón.", alerts: [], relevant: [] },
      { id: "ro09", category: "hypothetical-question", speaker: "clinician", lang: "en", text: "Have you ever taken aspirin?", alerts: ["a_aspirina"], relevant: [] },
      { id: "ro10", category: "symptom-history", speaker: "patient", lang: "es", text: "Me falta el aire al acostarme y tengo los pies muy hinchados.", alerts: [], relevant: ["c_ic"] },
      { id: "ro11", category: "symptom-history", speaker: "patient", lang: "es", text: "Siento el corazón acelerado y como que brinca.", alerts: [], relevant: ["c_fa"] },
      { id: "ro12", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "El cardiólogo dice que mi corazón bombea débil.", alerts: [], relevant: ["c_ic"] },
      { id: "ro13", category: "paraphrase-retrieval", speaker: "patient", lang: "es", text: "Tomo el Lasix en la mañana para sacar el agua.", alerts: [], relevant: ["m_lasix"] },
      { id: "ro14", category: "paraphrase-retrieval", speaker: "clinician", lang: "en", text: "Are you still taking the blood thinner, apixaban?", alerts: [], relevant: ["m_eliquis"] },
      { id: "ro15", category: "paraphrase-retrieval", speaker: "clinician", lang: "en", text: "Your BNP was 820 at your last visit.", alerts: [], relevant: ["l_bnp"] },
      { id: "ro16", category: "section-question", speaker: "clinician", lang: "en", text: "Have you been hospitalized in the past?", alerts: [], relevant: ["d_hosp_2025"] },
      { id: "ro17", category: "section-question", speaker: "clinician", lang: "en", text: "What medicines do you take every day?", alerts: [], relevant: ["m_entresto", "m_coreg", "m_lasix", "m_eliquis"] },
      { id: "ro18", category: "procedure", speaker: "clinician", lang: "en", text: "We'll get an echocardiogram this afternoon.", alerts: [], relevant: [] },
      { id: "ro19", category: "procedure", speaker: "clinician", lang: "en", text: "I'm ordering a CT of the chest with contrast.", alerts: [], relevant: [] },
      { id: "ro20", category: "quiet", speaker: "patient", lang: "es", text: "Mi hija viene en camino desde Laredo.", alerts: [], relevant: [], quiet: true },
    ],
  },
];
