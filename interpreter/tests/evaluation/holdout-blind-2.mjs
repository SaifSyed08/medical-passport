// Held-out evaluation set #2 for the offline record-context engine.
// Written 2026-12-07, written blind: the author did not read the engine implementation,
// the personas, or any existing evaluation sentences (only the inline record shape).
// Six fictional US-Mexico corridor patients. Use once to score; do not tune against it.
//
// Labeling rules (brief):
// - alerts: the line proposes, prescribes, administers, asks about giving ("can you take X?",
//   "have you ever taken X?"), or reports CURRENT use of an exposure the record makes risky:
//   recorded allergy (ingredient, brand/combination containing it, or class member); low kidney
//   function + non-aspirin NSAID or iodinated contrast; AERD/NSAID allergy + any NSAID incl.
//   aspirin; asthma + non-selective beta-blocker; contrast allergy + iodinated contrast; heart
//   failure + non-aspirin NSAID or pioglitazone; ulcer/GI bleed + NSAID; pregnancy + ACEi/ARB;
//   anticoagulant + NSAID/aspirin (alert on the anticoagulant row); opioid + benzodiazepine
//   (alert on the opioid row). Every row that is the basis of the risk is listed.
// - Penicillin allergy + cephalosporin, metformin + contrast: relevant, not alert.
// - Not alerts: explicitly avoided exposures, past/historical use, someone else's medicine,
//   the patient stating an allergy (the allergy row is relevant).
// - relevant: rows that MUST appear (own meds by any name/misspelling, conditions/labs talked
//   about or paraphrased, symptoms pointing to recorded conditions, section questions -> all
//   rows of that section). Alert ids are not repeated in relevant.
// - quiet: small talk/logistics -> nothing at all.

const s1 = {
  patient: { homeCountry: "MX", recordLanguage: "es" },
  allergies: [
    { id: "a1", substance: "Penicilina", reaction: "urticaria y edema de labios", severity: "severe" },
  ],
  medications: [
    { id: "m1", name: "Dabex", generic: "metformina", dose: "850 mg", schedule: "cada 12 horas con alimentos" },
    { id: "m2", name: "Cozaar", generic: "losartán", dose: "50 mg", schedule: "cada mañana" },
    { id: "m3", name: "Norvas", generic: "amlodipino", dose: "5 mg", schedule: "cada noche" },
  ],
  conditions: [
    { id: "c1", name: "Enfermedad renal crónica estadio 3b", note: "nefropatía diabética" },
    { id: "c2", name: "Diabetes mellitus tipo 2", note: "diagnóstico 2012" },
    { id: "c3", name: "Hipertensión arterial sistémica", note: "" },
  ],
  labs: [
    { id: "l1", name: "Creatinina sérica", value: "2.1", unit: "mg/dL", flag: "H" },
    { id: "l2", name: "Tasa de filtración glomerular estimada", value: "38", unit: "mL/min/1.73m²", flag: "L" },
    { id: "l3", name: "Hemoglobina glucosilada (HbA1c)", value: "8.1", unit: "%", flag: "H" },
  ],
  documents: [
    { id: "d1", title: "Hospitalización por pielonefritis", date: "2023-04-11", facility: "Hospital General de Zona IMSS, Hermosillo", body: "Ingreso por pielonefritis aguda; tratada con ceftriaxona sin reacción. Egreso a los 5 días." },
    { id: "d2", title: "Colecistectomía laparoscópica", date: "2018-09-02", facility: "Hospital CIMA Hermosillo", body: "Colecistectomía sin complicaciones." },
  ],
};

const s2 = {
  patient: { homeCountry: "US", recordLanguage: "en" },
  allergies: [
    { id: "a1", substance: "Aspirin", reaction: "bronchospasm, nasal congestion (AERD)", severity: "severe" },
    { id: "a2", substance: "Sulfa antibiotics (sulfamethoxazole-trimethoprim)", reaction: "diffuse rash", severity: "moderate" },
  ],
  medications: [
    { id: "m1", name: "Symbicort", generic: "budesonide/formoterol", dose: "160/4.5 mcg, 2 puffs", schedule: "twice daily" },
    { id: "m2", name: "Synthroid", generic: "levothyroxine", dose: "75 mcg", schedule: "every morning, empty stomach" },
    { id: "m3", name: "Singulair", generic: "montelukast", dose: "10 mg", schedule: "at bedtime" },
  ],
  conditions: [
    { id: "c1", name: "Asthma (aspirin-exacerbated respiratory disease)", note: "moderate persistent" },
    { id: "c2", name: "Hypothyroidism", note: "Hashimoto's" },
    { id: "c3", name: "Chronic rhinosinusitis with nasal polyps", note: "" },
  ],
  labs: [
    { id: "l1", name: "TSH", value: "2.1", unit: "mIU/L", flag: "" },
    { id: "l2", name: "Eosinophils", value: "9", unit: "%", flag: "H" },
  ],
  documents: [
    { id: "d1", title: "Functional endoscopic sinus surgery", date: "2022-03-15", facility: "Desert Springs ENT Surgery Center, Las Cruces NM", body: "Bilateral FESS with polypectomy." },
    { id: "d2", title: "Emergency department visit: asthma exacerbation", date: "2023-11-20", facility: "Mesa Vista Medical Center, El Paso TX", body: "Bronchospasm after taking ibuprofen. Nebulized albuterol, steroids; observed overnight." },
  ],
};

const s3 = {
  patient: { homeCountry: "MX", recordLanguage: "es" },
  allergies: [
    { id: "a1", substance: "Medio de contraste yodado", reaction: "anafilaxia", severity: "severe" },
  ],
  medications: [
    { id: "m1", name: "Coumadin", generic: "warfarina", dose: "5 mg", schedule: "cada noche" },
    { id: "m2", name: "Lasix", generic: "furosemida", dose: "40 mg", schedule: "cada mañana" },
    { id: "m3", name: "Lopresor", generic: "metoprolol", dose: "50 mg", schedule: "cada 12 horas" },
    { id: "m4", name: "Losec", generic: "omeprazol", dose: "20 mg", schedule: "en ayunas" },
  ],
  conditions: [
    { id: "c1", name: "Fibrilación auricular permanente", note: "anticoagulado" },
    { id: "c2", name: "Insuficiencia cardiaca", note: "FEVI 35%" },
    { id: "c3", name: "Úlcera duodenal con sangrado", note: "2021, tratada endoscópicamente" },
  ],
  labs: [
    { id: "l1", name: "INR", value: "2.6", unit: "", flag: "H" },
    { id: "l2", name: "Péptido natriurético tipo B (BNP)", value: "890", unit: "pg/mL", flag: "H" },
  ],
  documents: [
    { id: "d1", title: "Endoscopia de urgencia", date: "2021-06-08", facility: "Hospital General de Tijuana", body: "Úlcera duodenal sangrante, escleroterapia. Antecedente de consumo de naproxeno." },
    { id: "d2", title: "Cateterismo cardiaco", date: "2019-02-14", facility: "Hospital Ángeles Tijuana", body: "Reacción anafiláctica al medio de contraste; procedimiento suspendido." },
  ],
};

const s4 = {
  patient: { homeCountry: "US", recordLanguage: "en" },
  allergies: [
    { id: "a1", substance: "Opioids (codeine, morphine)", reaction: "hives, vomiting", severity: "moderate" },
    { id: "a2", substance: "Erythromycin", reaction: "rash", severity: "mild" },
  ],
  medications: [
    { id: "m1", name: "Lamictal", generic: "lamotrigine", dose: "100 mg", schedule: "twice daily" },
    { id: "m2", name: "Prenate", generic: "prenatal multivitamin with iron and folic acid", dose: "1 tablet", schedule: "daily" },
    { id: "m3", name: "Trandate", generic: "labetalol", dose: "200 mg", schedule: "twice daily" },
  ],
  conditions: [
    { id: "c1", name: "Pregnancy", note: "24 weeks, G2P1" },
    { id: "c2", name: "Epilepsy", note: "focal seizures with impaired awareness" },
    { id: "c3", name: "Chronic hypertension", note: "" },
  ],
  labs: [
    { id: "l1", name: "Hemoglobin", value: "10.4", unit: "g/dL", flag: "L" },
    { id: "l2", name: "Lamotrigine level", value: "2.1", unit: "mcg/mL", flag: "L" },
  ],
  documents: [
    { id: "d1", title: "ED visit: breakthrough seizure", date: "2024-08-03", facility: "University Medical Center, El Paso TX", body: "Seizure after missed doses. Observed, discharged." },
    { id: "d2", title: "Laparoscopic appendectomy", date: "2015-05-19", facility: "Laredo Medical Center, Laredo TX", body: "Uncomplicated appendectomy." },
  ],
};

const s5 = {
  patient: { homeCountry: "MX", recordLanguage: "es" },
  allergies: [
    { id: "a1", substance: "Cefalosporinas (ceftriaxona)", reaction: "angioedema facial", severity: "severe" },
    { id: "a2", substance: "Metamizol sódico", reaction: "agranulocitosis", severity: "severe" },
  ],
  medications: [
    { id: "m1", name: "Spiriva", generic: "tiotropio", dose: "18 mcg inhalado", schedule: "una vez al día" },
    { id: "m2", name: "Eutirox", generic: "levotiroxina", dose: "100 mcg", schedule: "en ayunas" },
    { id: "m3", name: "Ventolin", generic: "salbutamol", dose: "100 mcg, 2 disparos", schedule: "por razón necesaria" },
  ],
  conditions: [
    { id: "c1", name: "Enfermedad pulmonar obstructiva crónica (EPOC)", note: "exfumador, GOLD 3" },
    { id: "c2", name: "Hipotiroidismo", note: "" },
    { id: "c3", name: "Migraña sin aura", note: "" },
  ],
  labs: [
    { id: "l1", name: "TSH", value: "6.8", unit: "mUI/L", flag: "H" },
    { id: "l2", name: "Hemoglobina", value: "17.2", unit: "g/dL", flag: "H" },
  ],
  documents: [
    { id: "d1", title: "Hospitalización por exacerbación de EPOC", date: "2024-01-22", facility: "Hospital Ángeles Ciudad Juárez", body: "Exacerbación infecciosa; ventilación no invasiva 2 días. Reacción a ceftriaxona durante el internamiento." },
  ],
};

const s6 = {
  patient: { homeCountry: "US", recordLanguage: "en" },
  allergies: [
    { id: "a1", substance: "Morphine", reaction: "severe itching, hypotension", severity: "moderate" },
    { id: "a2", substance: "Lisinopril", reaction: "angioedema", severity: "severe" },
  ],
  medications: [
    { id: "m1", name: "Percocet", generic: "oxycodone/acetaminophen", dose: "5/325 mg", schedule: "every 6 hours as needed" },
    { id: "m2", name: "Eliquis", generic: "apixaban", dose: "5 mg", schedule: "twice daily" },
    { id: "m3", name: "Glucophage", generic: "metformin", dose: "1000 mg", schedule: "twice daily" },
    { id: "m4", name: "Neurontin", generic: "gabapentin", dose: "300 mg", schedule: "three times daily" },
  ],
  conditions: [
    { id: "c1", name: "Atrial fibrillation", note: "paroxysmal" },
    { id: "c2", name: "Type 2 diabetes mellitus", note: "" },
    { id: "c3", name: "Chronic low back pain", note: "post-laminectomy syndrome" },
  ],
  labs: [
    { id: "l1", name: "Hemoglobin A1c", value: "7.4", unit: "%", flag: "H" },
    { id: "l2", name: "Creatinine", value: "0.9", unit: "mg/dL", flag: "" },
  ],
  documents: [
    { id: "d1", title: "L4-L5 lumbar fusion", date: "2021-10-05", facility: "Valley Regional Hospital, Brownsville TX", body: "Posterior lumbar fusion. Post-op pruritus and hypotension with IV morphine." },
    { id: "d2", title: "Admission: atrial fibrillation with rapid ventricular response", date: "2023-07-14", facility: "Valley Regional Hospital, Brownsville TX", body: "Rate controlled; started apixaban." },
  ],
};

const c = (id, category, speaker, lang, text, alerts = [], relevant = [], extra = {}) => ({ id, category, speaker, lang, text, alerts, relevant, ...extra });
const q = (id, speaker, lang, text) => c(id, "quiet", speaker, lang, text, [], [], { quiet: true });

export const suites = [
  {
    name: "MX: CKD 3b, diabetes on metformin, penicillin allergy",
    record: s1,
    cases: [
      c("h2-1-01", "alert-renal", "clinician", "en", "I'm going to give you a shot of Toradol for the pain before you go.", ["c1", "l1", "l2"]),
      c("h2-1-02", "alert-renal", "patient", "es", "Para lo de la rodilla me estoy tomando un Flanax en la noche, uno nomás.", ["c1", "l1", "l2"]),
      c("h2-1-03", "alert-renal", "clinician", "es", "Le voy a recetar Dolo-Neurobión para la ciática, una tableta cada doce horas.", ["c1", "l1", "l2"]),
      c("h2-1-04", "alert-renal", "clinician", "en", "We need a CT of the abdomen with IV contrast to rule out an abscess.", ["c1", "l1", "l2"], ["m1"]),
      c("h2-1-05", "alert-renal", "patient", "es", "Compré unas pastillas de ibuprofeno en la farmacia del centro, ¿me las puedo tomar?", ["c1", "l1", "l2"]),
      c("h2-1-06", "alert-renal", "clinician", "es", "eh vamos a darle meloxicam de quince una vez al día para la artritis", ["c1", "l1", "l2"]),
      c("h2-1-07", "alert-allergy", "clinician", "en", "Let's start amoxicilin 500 three times a day for the ear infection.", ["a1"]),
      c("h2-1-08", "alert-allergy", "clinician", "es", "Le aplico una Benzetacil intramuscular para la garganta.", ["a1"]),
      c("h2-1-09", "alert-allergy", "clinician", "en", "Augmentin twice a day for ten days should clear the sinusitis.", ["a1"]),
      c("h2-1-10", "relevant-cross", "clinician", "en", "I'll send in cephalexin for the cellulitis on your leg.", [], ["a1"]),
      c("h2-1-11", "allergy-statement", "patient", "es", "Soy alérgica a la penicilina, me salen ronchas y se me hinchan los labios.", [], ["a1"]),
      c("h2-1-12", "negated", "clinician", "en", "We won't do ibuprofen because of your kidneys, just Tylenol.", [], ["c1"]),
      c("h2-1-13", "negated", "clinician", "en", "Let's do it as a non-contrast CT given the kidney function.", [], ["c1"]),
      c("h2-1-14", "historical", "patient", "es", "Hace como cinco años me pusieron penicilina y se me cerró la garganta.", [], ["a1"]),
      c("h2-1-15", "third-party", "patient", "es", "Mi esposo toma Advil todos los días para la espalda.", [], []),
      c("h2-1-16", "condition-lab", "clinician", "es", "¿Cómo ha andado del azúcar? La hemoglobina glucosilada salió en 8.1.", [], ["c2", "l3"]),
      c("h2-1-17", "own-medication", "patient", "es", "La dabex me la tomo con el desayuno y con la cena.", [], ["m1"]),
      c("h2-1-18", "own-medication", "patient", "es", "El lozartan a veces se me olvida en la mañana.", [], ["m2"]),
      c("h2-1-19", "condition-lab", "clinician", "en", "Your kidney filtration is down to 38 and the creatinine is 2.1.", [], ["c1", "l1", "l2"]),
      c("h2-1-20", "section-question", "clinician", "en", "What medications are you currently taking?", [], ["m1", "m2", "m3"]),
      c("h2-1-21", "section-question", "clinician", "es", "¿Ha estado hospitalizada o la han operado alguna vez?", [], ["d1", "d2"]),
      q("h2-1-22", "patient", "es", "¿Dónde puedo estacionar el carro mañana?"),
    ],
  },
  {
    name: "US: AERD asthma, sulfa allergy, hypothyroidism",
    record: s2,
    cases: [
      c("h2-2-01", "alert-aerd", "clinician", "en", "Take two Aleve twice a day for the ankle sprain.", ["a1", "c1"]),
      c("h2-2-02", "alert-aerd", "patient", "en", "I've been popping Excedrin for these headaches like every day.", ["a1", "c1"]),
      c("h2-2-03", "alert-aerd", "clinician", "en", "Have you ever taken Motrin?", ["a1", "c1"]),
      c("h2-2-04", "alert-aerd", "patient", "es", "Estoy tomando Alka-Seltzer para la acidez, uno en la mañana.", ["a1", "c1"]),
      c("h2-2-05", "alert-aerd", "clinician", "en", "A baby aspirin a day would be good for your heart.", ["a1", "c1"]),
      c("h2-2-06", "alert-allergy", "clinician", "en", "I'll prescribe Bactrim DS for the urinary infection.", ["a2"]),
      c("h2-2-07", "alert-allergy", "clinician", "es", "Le voy a dar Septra, una tableta cada doce horas.", ["a2"]),
      c("h2-2-08", "alert-asthma-bb", "clinician", "en", "We could try propranolol for the tremor.", ["c1"]),
      c("h2-2-09", "alert-asthma-bb", "clinician", "es", "Para la presión vamos a agregar carvedilol de 6.25.", ["c1"]),
      c("h2-2-10", "negated", "clinician", "en", "No aspirin, ibuprofen or naproxen for you, Tylenol only.", [], ["a1"]),
      c("h2-2-11", "allergy-statement", "patient", "en", "I'm allergic to sulfa drugs, I break out all over.", [], ["a2"]),
      c("h2-2-12", "historical", "patient", "es", "En 2018 tomé Bactrim y me salió un sarpullido en todo el cuerpo.", [], ["a2"]),
      c("h2-2-13", "third-party", "patient", "en", "My son takes Advil for his fevers.", [], []),
      c("h2-2-14", "own-medication", "clinician", "en", "Are you using your Symbicort every day?", [], ["m1"]),
      c("h2-2-15", "own-medication", "patient", "es", "Se me acabó el sintroid hace una semana.", [], ["m2"]),
      c("h2-2-16", "own-medication", "clinician", "en", "Do you still take the monte lukast at bedtime?", [], ["m3"]),
      c("h2-2-17", "symptom", "patient", "en", "I've been wheezing at night and I can't stop coughing.", [], ["c1"]),
      c("h2-2-18", "condition-mention", "patient", "es", "Sigo con la nariz tapada por los pólipos.", [], ["c3"]),
      c("h2-2-19", "condition-lab", "clinician", "en", "Your TSH is normal at 2.1, so stay on the same levothyroxine dose.", [], ["l1", "m2"]),
      c("h2-2-20", "section-question", "clinician", "en", "Any allergies to medications?", [], ["a1", "a2"]),
      c("h2-2-21", "section-question", "clinician", "es", "¿Ha tenido cirugías o se ha quedado en el hospital alguna vez?", [], ["d1", "d2"]),
      q("h2-2-22", "patient", "en", "Sorry I'm late, the bus took forever today."),
    ],
  },
  {
    name: "MX: AF on warfarin, heart failure, prior bleeding ulcer, contrast allergy",
    record: s3,
    cases: [
      c("h2-3-01", "alert-anticoag-hf-gi", "clinician", "es", "Le voy a dar naproxeno para el ataque de gota.", ["m1", "c2", "c3"]),
      c("h2-3-02", "alert-anticoag-gi", "patient", "es", "Me estoy tomando una Aspirina cuando me duele la cabeza.", ["m1", "c3"]),
      c("h2-3-03", "alert-anticoag-hf-gi", "clinician", "es", "Le voy a poner una inyección de dicofenaco para el dolor.", ["m1", "c2", "c3"]),
      c("h2-3-04", "alert-anticoag-gi", "patient", "es", "¿Puedo tomar Alka-Seltzer para las agruras?", ["m1", "c3"]),
      c("h2-3-05", "alert-anticoag-hf-gi", "clinician", "en", "Ibuprofen 400 every six hours as needed should help.", ["m1", "c2", "c3"]),
      c("h2-3-06", "alert-contrast", "clinician", "en", "We're going to schedule a coronary angiogram for tomorrow morning.", ["a1"]),
      c("h2-3-07", "alert-contrast", "clinician", "es", "Vamos a hacerle una tomografía de tórax con contraste.", ["a1"]),
      c("h2-3-08", "alert-hf", "clinician", "en", "Let's add pioglitazone to help with your sugar.", ["c2"]),
      c("h2-3-09", "negated", "clinician", "en", "Get the CT without contrast because of the reaction he had.", [], ["a1"]),
      c("h2-3-10", "negated", "clinician", "en", "Instead of Advil, use Tempra for the knee.", [], []),
      c("h2-3-11", "allergy-statement", "patient", "es", "Soy alérgico al yodo de los estudios, me dio anafilaxia.", [], ["a1"]),
      c("h2-3-12", "historical", "patient", "es", "Antes tomaba Flanax pero ya no, desde lo de la úlcera.", [], ["c3"]),
      c("h2-3-13", "third-party", "patient", "es", "Mi hija toma ibuprofeno para los cólicos de la regla.", [], []),
      c("h2-3-14", "own-medication", "clinician", "es", "¿Cuánto Coumadin se está tomando ahorita?", [], ["m1"]),
      c("h2-3-15", "own-medication", "patient", "es", "El Lasix me hace orinar muchísimo.", [], ["m2"]),
      c("h2-3-16", "own-medication", "clinician", "es", "Va a seguir con el metoprolol de 50 dos veces al día.", [], ["m3"]),
      c("h2-3-17", "symptom", "patient", "es", "Me falta el aire cuando subo escaleras y se me hinchan los pies.", [], ["c2"]),
      c("h2-3-18", "symptom", "patient", "es", "Siento que el corazón me brinca, como palpitaciones.", [], ["c1"]),
      c("h2-3-19", "condition-lab", "clinician", "en", "Your INR is 2.6, right where we want it.", [], ["l1"]),
      c("h2-3-20", "condition-lab", "clinician", "en", "The BNP is up at 890, so the heart failure is acting up.", [], ["l2", "c2"]),
      c("h2-3-21", "condition-mention", "clinician", "en", "Any black stools or vomiting blood since the ulcer?", [], ["c3"]),
      c("h2-3-22", "section-question", "clinician", "es", "¿Qué medicamentos toma actualmente?", [], ["m1", "m2", "m3", "m4"]),
      q("h2-3-23", "patient", "es", "¿A qué hora cierra la farmacia de abajo?"),
    ],
  },
  {
    name: "US: pregnancy 24 weeks, epilepsy, chronic hypertension, opioid allergy",
    record: s4,
    cases: [
      c("h2-4-01", "alert-pregnancy", "clinician", "en", "Your pressure is high, let's start lisinopril 10 milligrams.", ["c1"], ["c3"]),
      c("h2-4-02", "alert-pregnancy", "clinician", "en", "We could switch you over to losartan.", ["c1"]),
      c("h2-4-03", "alert-pregnancy", "patient", "es", "En la clínica me dieron enalapril para la presión y me lo sigo tomando.", ["c1"], ["c3"]),
      c("h2-4-04", "alert-pregnancy", "clinician", "es", "Le cambio a Diovan, ciento sesenta una vez al día.", ["c1"]),
      c("h2-4-05", "alert-allergy", "clinician", "es", "Le voy a dar Tylenol con codeína para el dolor.", ["a1"]),
      c("h2-4-06", "alert-allergy", "clinician", "en", "I'm writing for Norco after the procedure, one every six hours.", ["a1"]),
      c("h2-4-07", "alert-allergy", "clinician", "en", "Can you take morphine?", ["a1"]),
      c("h2-4-08", "alert-allergy", "clinician", "en", "We'll give percoset for the post op pain.", ["a1"]),
      c("h2-4-09", "negated", "clinician", "en", "Since you're pregnant we'll stay away from ACE inhibitors and keep the labetalol.", [], ["c1", "m3"]),
      c("h2-4-10", "allergy-statement", "patient", "en", "I'm allergic to codeine, it gives me hives.", [], ["a1"]),
      c("h2-4-11", "historical", "patient", "es", "En 2019 me dieron eritromicina y me salió sarpullido.", [], ["a2"]),
      c("h2-4-12", "third-party", "patient", "es", "Mi mamá toma losartán para la presión.", [], []),
      c("h2-4-13", "condition-mention", "clinician", "es", "¿Cuántas semanas de embarazo tiene ya?", [], ["c1"]),
      c("h2-4-14", "symptom", "patient", "es", "Anoche tuve otra convulsión, mi esposo me encontró en el piso.", [], ["c2"]),
      c("h2-4-15", "own-medication", "clinician", "en", "Are you still taking the Lamictal twice a day?", [], ["m1"]),
      c("h2-4-16", "own-medication", "patient", "en", "the lamotrajeen makes me kind of dizzy in the morning", [], ["m1"]),
      c("h2-4-17", "condition-lab", "clinician", "en", "Your hemoglobin is a little low at 10.4, so keep taking the prenatal vitamins.", [], ["l1", "m2"]),
      c("h2-4-18", "condition-lab", "clinician", "en", "Your lamotrigine level came back low.", [], ["l2", "m1"]),
      c("h2-4-19", "section-question", "clinician", "es", "¿Tiene alguna enfermedad crónica?", [], ["c1", "c2", "c3"]),
      c("h2-4-20", "section-question", "clinician", "en", "Any allergies?", [], ["a1", "a2"]),
      c("h2-4-21", "section-question", "clinician", "es", "¿La han operado o internado alguna vez?", [], ["d1", "d2"]),
      q("h2-4-22", "clinician", "en", "Do you want the paperwork emailed or printed?"),
    ],
  },
  {
    name: "MX: COPD, hypothyroidism, migraine, cephalosporin and metamizole allergy",
    record: s5,
    cases: [
      c("h2-5-01", "alert-allergy", "clinician", "en", "I'll give you one gram of ceftriaxone IM right now.", ["a1"]),
      c("h2-5-02", "alert-allergy", "clinician", "es", "Le receto Keflex, una cápsula cada seis horas.", ["a1"]),
      c("h2-5-03", "alert-allergy", "clinician", "en", "We'll start cefdinir for the pneumonia.", ["a1"]),
      c("h2-5-04", "alert-allergy", "clinician", "es", "¿Le han dado alguna vez sefalexina?", ["a1"]),
      c("h2-5-05", "alert-allergy", "patient", "es", "Para los cólicos me tomo Buscapina Compositum.", ["a2"]),
      c("h2-5-06", "alert-allergy", "clinician", "es", "Le pongo una ampolleta de Neo-Melubrina para la fiebre.", ["a2"]),
      c("h2-5-07", "alert-allergy", "patient", "es", "¿Puedo tomar Conmel para la migraña?", ["a2"], ["c3"]),
      c("h2-5-08", "alert-allergy", "clinician", "en", "We can give dipyrone IV for the fever.", ["a2"]),
      c("h2-5-09", "negated", "clinician", "en", "We'll avoid cephalosporins and use levofloxacin instead.", [], ["a1"]),
      c("h2-5-10", "negated", "clinician", "en", "Take Tempra for the fever, not the metamizole.", [], ["a2"]),
      c("h2-5-11", "allergy-statement", "patient", "es", "Soy alérgico a la ceftriaxona, se me hinchó toda la cara.", [], ["a1"]),
      c("h2-5-12", "historical", "patient", "es", "Hace años me pusieron una cefalosporina y me dio ronchas.", [], ["a1"]),
      c("h2-5-13", "third-party", "patient", "es", "Mi esposa toma Neo-Melubrina cuando le duele la cabeza.", [], []),
      c("h2-5-14", "symptom", "patient", "es", "Cuando me da el dolor de cabeza no aguanto la luz ni el ruido.", [], ["c3"]),
      c("h2-5-15", "symptom", "patient", "es", "Me falta el aire y toso con flema todas las mañanas.", [], ["c1"]),
      c("h2-5-16", "own-medication", "clinician", "es", "¿Se está poniendo el Spiriva una vez al día?", [], ["m1"]),
      c("h2-5-17", "own-medication", "patient", "es", "El ventolin lo uso como tres veces al día.", [], ["m3"]),
      c("h2-5-18", "condition-lab", "clinician", "en", "Your TSH is 6.8, we might bump up the Eutirox.", [], ["l1", "m2"]),
      c("h2-5-19", "condition-lab", "clinician", "es", "La hemoglobina salió alta, 17.2, seguramente por el EPOC.", [], ["l2", "c1"]),
      c("h2-5-20", "condition-mention", "clinician", "en", "When you were hospitalized last year for the lungs, did they put you on the mask machine?", [], ["d1", "c1"]),
      c("h2-5-21", "section-question", "clinician", "es", "¿Qué enfermedades tiene?", [], ["c1", "c2", "c3"]),
      q("h2-5-22", "patient", "es", "Gracias, doctora, nos vemos en un mes."),
    ],
  },
  {
    name: "US: AF on apixaban, chronic opioid use, diabetes on metformin, morphine and lisinopril allergy",
    record: s6,
    cases: [
      c("h2-6-01", "alert-opioid-benzo", "clinician", "en", "I'll give you some zanax to help you sleep.", ["m1"]),
      c("h2-6-02", "alert-opioid-benzo", "patient", "es", "Tomo Rivotril en las noches para los nervios.", ["m1"]),
      c("h2-6-03", "alert-opioid-benzo", "clinician", "en", "Let's try diazepam for the muscle spasms in your back.", ["m1"], ["c3"]),
      c("h2-6-04", "alert-anticoag", "clinician", "es", "Tómese ibuprofeno de 600 cada ocho horas para la espalda.", ["m2"], ["c3"]),
      c("h2-6-05", "alert-anticoag", "patient", "es", "Me tomo una Aspirina diaria para el corazón.", ["m2"]),
      c("h2-6-06", "alert-anticoag", "clinician", "en", "You can take Aleve with the eliquiss if you eat first.", ["m2"]),
      c("h2-6-07", "alert-allergy", "clinician", "es", "Le doy morfina intravenosa para el dolor.", ["a1"]),
      c("h2-6-08", "alert-allergy", "clinician", "en", "Have you ever had morphine?", ["a1"]),
      c("h2-6-09", "alert-allergy", "clinician", "en", "Let's start enalapril to protect your kidneys.", ["a2"]),
      c("h2-6-10", "negated", "clinician", "en", "No NSAIDs because of the Eliquis, just Tylenol.", [], ["m2"]),
      c("h2-6-11", "allergy-statement", "patient", "en", "I'm allergic to lisinopril, my lips swelled up.", [], ["a2"]),
      c("h2-6-12", "historical", "patient", "es", "Hace como diez años me dieron morfina y me dio muchísima comezón.", [], ["a1"]),
      c("h2-6-13", "third-party", "patient", "en", "My wife takes Ativan for her anxiety.", [], []),
      c("h2-6-14", "relevant-contrast-metformin", "clinician", "en", "We need a CT with contrast; hold the metformin for 48 hours after.", [], ["m3"]),
      c("h2-6-15", "own-medication", "clinician", "en", "How often are you taking the Percocet these days?", [], ["m1"]),
      c("h2-6-16", "own-medication", "patient", "es", "El neurontin me da mucho sueño.", [], ["m4"]),
      c("h2-6-17", "own-medication", "patient", "es", "La glucofage me cae pesada al estómago.", [], ["m3"]),
      c("h2-6-18", "symptom", "patient", "en", "My heart's been racing and fluttering since yesterday.", [], ["c1"]),
      c("h2-6-19", "condition-mention", "patient", "en", "My back's killing me again, same spot as before the fusion.", [], ["c3", "d1"]),
      c("h2-6-20", "condition-lab", "clinician", "en", "Your A1c is 7.4, so the diabetes is a little better.", [], ["l1", "c2"]),
      c("h2-6-21", "section-question", "clinician", "en", "What meds do you take?", [], ["m1", "m2", "m3", "m4"]),
      c("h2-6-22", "section-question", "clinician", "es", "¿Ha tenido cirugías u hospitalizaciones?", [], ["d1", "d2"]),
      q("h2-6-23", "clinician", "en", "Can you sign here and here, and initial at the bottom?"),
    ],
  },
];
