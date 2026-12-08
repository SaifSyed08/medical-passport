// Hand-curated clinical layer of the offline knowledge base. scripts/build-kb.mjs compiles it, together with the
// fetched RxNorm/ATC data, into knowledge/kb.json. Nothing here runs a model.
//
// Phrase syntax (all matching happens on folded text: lowercase, accents stripped, sounds merged; see fold()):
//   "chest pain"          exact words in order
//   "sugar … high"        up to four words between
//   "inhal*"              word prefix
// Terms are listed per language only for readability; every term is matched whatever the line's language.
//
// STATUS: every rule below is a demo rule written from the cited public label or guideline. None has had
// clinical review. `status` says so and the app shows it; a real deployment needs pharmacist sign-off per rule.

// ---------------------------------------------------------------- drug groups, defined by WHO ATC codes
// A group contains every RxNorm ingredient whose ATC code starts with one of `atc` (minus `exclude`), plus `rxcui`.
export const GROUPS = {
  penicillin: {
    name: { en: "penicillin", es: "penicilina", ja: "ペニシリン", ne: "पेनिसिलिन" },
    atc: ["J01C"],
    exclude: ["J01CG"], // beta-lactamase inhibitors (tazobactam, sulbactam) are not penicillins
    // An allergy to one member is managed as an allergy to the class (cross-reactivity through the shared core).
    classWide: true,
    terms: ["penicillin*", "penicilina*", "pcn", "penicillin class", "betalactam* penicillin*", "ペニシリン", "पेनिसिलिन"],
  },
  cephalosporin: {
    name: { en: "cephalosporin", es: "cefalosporina", ja: "セフェム系", ne: "सेफालोस्पोरिन" },
    atc: ["J01DB", "J01DC", "J01DD", "J01DE", "J01DI"],
    terms: ["cephalosporin*", "cefalosporina*", "セフェム"],
  },
  carbapenem: { name: { en: "carbapenem", es: "carbapenémico" }, atc: ["J01DH"], terms: ["carbapenem*"] },
  sulfonamide: {
    name: { en: "sulfonamide antibiotic", es: "sulfonamida" },
    atc: ["J01EB", "J01EC", "J01ED", "J01EE"], // not J01EA: trimethoprim is not a sulfonamide
    terms: ["sulfa", "sulfa drug*", "sulfonamide*", "sulfas", "sulfamida*", "sulfonamida*"],
  },
  macrolide: { name: { en: "macrolide", es: "macrólido" }, atc: ["J01FA"], terms: ["macrolide*", "macrolido*"] },
  fluoroquinolone: { name: { en: "fluoroquinolone", es: "fluoroquinolona" }, atc: ["J01MA"], terms: ["fluoroquinolone*", "quinolone*", "quinolona*", "fluoroquinolona*"] },
  nsaid: {
    name: { en: "NSAID", es: "AINE", ja: "NSAIDs", ne: "NSAID" },
    // Systemic, topical and ophthalmic NSAIDs, and salicylates (aspirin).
    atc: ["M01AA", "M01AB", "M01AC", "M01AE", "M01AG", "M01AH", "M01AX01", "M01AX02", "M02AA", "S01BC", "N02BA", "B01AC06", "N02AJ", "N02BB02"],
    // Metamizole (N02BB02) is a pyrazolone, not an NSAID, but cross-reacts in NSAID hypersensitivity and AERD.
    // Not benzydamine or imidazole salicylate (no cross-reactivity), not salicylic acid skin and eye products (S01BC08).
    exclude: ["M02AA05", "N02BA16", "S01BC08"],
    terms: ["nsaid*", "aine*", "antiinflamatorio* no esteroide*", "anti inflammator*", "antiinflamatorio*", "nonsteroidal*", "non steroidal*",
      "ロキソニン", "ロキソプロフェン", "イブプロフェン", "ジクロフェナク", "ケトロラク", "ナプロキセン", "アスピリン", "ボルタレン", "セレコックス",
      "आइबुप्रोफेन", "इबुप्रोफेन", "आईबुप्रोफेन", "डाइक्लोफेनाक", "डिक्लोफेनाक", "डाईक्लोफेनाक", "केटोरोलाक", "एस्पिरिन", "नेप्रोक्सेन"],
  },
  // FDA's NSAID class labeling (renal, cardiovascular and heart-failure warnings) does not cover aspirin.
  "nsaid-nonaspirin": {
    name: { en: "NSAID", es: "AINE", ja: "NSAIDs", ne: "NSAID" },
    atc: ["M01AA", "M01AB", "M01AC", "M01AE", "M01AG", "M01AH", "M01AX01", "M01AX02", "M02AA", "N02BA"],
    exclude: ["N02BA01", "N02BA51", "N02BA71", "M02AA05", "N02BA16"],
    terms: [],
  },
  // Not lofexidine, dextromethorphan or noscapine (N07BC04, R05DA09, R05DA07).
  opioid: { name: { en: "opioid", es: "opioide" }, atc: ["N02A", "N01AH", "R05DA01", "R05DA03", "R05DA04", "R05DA08", "N07BC01", "N07BC02", "N07BC05"], terms: ["opioid*", "opiate*", "opioide*", "opiaceo*", "narcotic*"] },
  benzodiazepine: { name: { en: "benzodiazepine", es: "benzodiacepina" }, atc: ["N05BA", "N05CD", "N03AE"], terms: ["benzodiazepine*", "benzo", "benzos", "benzodiacepina*"] },
  "beta-blocker-nonselective": {
    name: { en: "non-selective beta-blocker", es: "betabloqueador no selectivo" },
    atc: ["C07AA", "C07BA", "C07CA", "C07DA", "C07AG", "S01ED01", "S01ED03", "S01ED04"],
    terms: [],
  },
  "beta-blocker": { name: { en: "beta-blocker", es: "betabloqueador" }, atc: ["C07"], terms: ["beta blocker*", "betabloqueador*", "beta bloqueador*"] },
  // ACE-inhibitor angioedema and cough are class effects: one member on record covers the class.
  "ace-inhibitor": { name: { en: "ACE inhibitor", es: "IECA" }, atc: ["C09A", "C09B"], classWide: true, terms: ["ace inhibitor*", "ieca"] },
  arb: { name: { en: "ARB", es: "ARA-II" }, atc: ["C09C", "C09D"], terms: ["arb", "arbs", "ara ii", "ara 2"] },
  anticoagulant: { name: { en: "anticoagulant", es: "anticoagulante" }, atc: ["B01AA", "B01AB", "B01AE", "B01AF", "B01AX05"], terms: ["anticoagulant*", "blood thinner*", "anticoagulante*"] },
  metformin: { name: { en: "metformin", es: "metformina" }, atc: ["A10BA02", "A10BD"], terms: [] },
  thiazolidinedione: { name: { en: "thiazolidinedione", es: "tiazolidinediona" }, atc: ["A10BG"], terms: [] },
  "iodinated-contrast": {
    name: { en: "iodinated contrast", es: "medio de contraste yodado", ja: "ヨード造影剤", ne: "कन्ट्रास्ट डाइ" },
    atc: ["V08A"],
    terms: ["contrast", "contrast dye", "iv contrast", "iodinated contrast", "iodine contrast", "contrast media", "contrast medium", "iodine dye", "x ray dye", "ct dye", "iv dye", "dye for the scan", "dye for your scan", "dye for the ct", "dye for your ct",
      "contraste", "medio de contraste", "contraste yodado", "contrastad*", "al yodo", "yodo de los", "yodo del", "yodo para", "造影剤", "造影", "ヨード", "कन्ट्रास्ट", "कन्ट्राष्ट", "डाइ", "डाई"],
  },
  gadolinium: { name: { en: "gadolinium contrast", es: "gadolinio" }, atc: ["V08CA"], exclude: ["V08CA05", "V08CA07"], terms: ["gadolinium", "gadolinio", "mri contrast"] },
  "inhaled-asthma": { name: { en: "asthma inhaler", es: "inhalador para asma" }, atc: ["R03A", "R03B"], terms: [] },
};

// Words that sound like a drug but are an ingredient name in RxNorm that clinicians never mean on their own here.
export const STOP_TERMS = ["iodine", "dye", "contrast", "water", "oxygen", "air", "sugar", "salt", "sodium", "potassium", "calcium", "iron", "zinc",
  "alcohol", "glucose", "insulin", "inhaler", "tablet", "cream", "gel", "patch", "honey", "coffee", "tea", "kiwi", "milk", "egg", "peanut",
  "medicine", "drug", "pill", "pills", "nitrogen", "carbon", "silver", "gold", "copper", "lead", "lactose", "sucrose", "fructose", "starch",
  "dolor", "pain", "fever", "ibu", "advance", "relief", "care", "plus", "max", "extra", "forte", "rapid", "night", "day", "cold", "flu"];

// Ingredients RxClass lists only as salts (no ATC-coded IN), added by hand: [rxcui, name, ...ATC codes].
// Common Mexican brands that RxNorm (a US vocabulary) does not list, with their ingredients. Hand-entered from the
// products' labelling; a stand-in for importing the full COFEPRIS registry. Brand → ingredient names as RxNorm spells them.
export const MEXICO_BRANDS = {
  "Tempra": ["acetaminophen"], "Conmel": ["dipyrone"], "Neo-Melubrina": ["dipyrone"], "Buscapina": ["butylscopolamine"],
  "Buscapina Compositum": ["butylscopolamine", "dipyrone"], "Dolo-Neurobión": ["diclofenac", "thiamine", "pyridoxine"],
  "Benzetacil": ["penicillin g"], "Penprocilina": ["penicillin g"], "Bencilpenicilina": ["penicillin g"], "Pentrexyl": ["ampicillin"], "Clamoxin": ["amoxicillin"],
  "Dolac": ["ketorolac"], "Flanax": ["naproxen"], "Mesulid": ["nimesulide"], "Arcoxia": ["etoricoxib"], "Rantudil": ["acemetacin"],
  "Tafil": ["alprazolam"], "Rivotril": ["clonazepam"], "Losec": ["omeprazole"], "Eutirox": ["levothyroxine"], "Norvas": ["amlodipine"],
  "Lopresor": ["metoprolol"], "Dabex": ["metformin"], "Tramal": ["tramadol"], "Ciprobay": ["ciprofloxacin"], "Flagyl": ["metronidazole"],
  "Mucosolvan": ["ambroxol"], "Aspirina": ["aspirin"], "Alka-Seltzer": ["aspirin"],
};

export const EXTRA_INGREDIENTS = [["10582", "levothyroxine", "H03AA01"], ["3523", "dipyrone", "N02BB02"], ["6693", "mefenamic acid", "M01AG01"],
  ["321064", "olmesartan", "C09CA08"], ["5690", "imipenem", "J01DH51"], ["1546432", "gadopentetate", "V08CA01"], ["802624", "gadoxetate", "V08CA10"],
  ["2353", "clorazepate", "N05BA05"], ["1546356", "dabigatran", "B01AE07"], ["1091643", "azilsartan", "C09CA09"], ["6378", "levorphanol", "N02AF01"],
  ["19860", "butalbital", "N02BE"], ["1656328", "sacubitril", "C09DX04"], ["25482", "gadoterate", "V08CA02"], ["1597609", "ceftolozane", "J01DI54"]];

// Spanish and other names for ingredients that a suffix rule cannot derive (build-kb derives -cillin→-cilina, -ol, -ida…).
export const SYNONYMS = {
  aspirin: ["disprin", "aspirina", "acido acetilsalicilico", "acetylsalicylic acid", "bayer", "bayer aspirin", "ecotrin", "bufferin", "aspirina bayer", "アスピリン", "एस्पिरिन"],
  acetaminophen: ["paracetamol", "acetaminofen", "acetaminofeno", "tylenol", "アセトアミノフェン", "カロナール", "पारासिटामोल", "सिटामोल", "cetamol"],
  albuterol: ["salbutamol", "サルブタモール", "सल्बुटामोल"],
  epinephrine: ["adrenalina", "epinefrina", "adrenaline"],
  dipyrone: ["metamizole", "metamizol", "dipirona", "dipyrone", "neomelubrina", "neo melubrina"],
  amoxicillin: ["amox", "amoxi", "amoxil", "amoxicilina", "アモキシシリン", "サワシリン", "एमोक्सिसिलिन", "अमोक्सिसिलिन"],
  "amoxicillin / clavulanate": ["augmentin", "amoxiclav", "amoxicilina clavulanato", "amoxicilina con acido clavulanico", "オーグメンチン"],
  ampicillin: ["ampicilina", "アンピシリン", "एम्पिसिलिन"],
  ibuprofen: ["ibuprofeno", "ibuprophen", "brufen", "ibugesic", // Brufen, Ibugesic, Disprin: common in Nepal and India
    "ブルフェン", "イブプロフェン", "आइबुप्रोफेन", "इबुप्रोफेन"],
  diclofenac: ["diclofenaco", "voltaren", "ジクロフェナク", "डाइक्लोफेनाक", "डिक्लोफेनाक"],
  ketorolac: ["ketorolaco", "toradol", "dolac", "ケトロラク", "केटोरोलाक"],
  naproxen: ["naproxeno", "aleve", "flanax", "ナプロキセン"],
  loxoprofen: ["loxoprofeno", "loxonin", "ロキソニン", "ロキソプロフェン"],
  celecoxib: ["celebrex", "セレコックス"],
  iohexol: ["omnipaque"], iopamidol: ["isovue"], iodixanol: ["visipaque"],
  "sulfamethoxazole / trimethoprim": ["bactrim", "septra", "tmp smx", "trimetoprima sulfametoxazol", "trimetoprim sulfametoxazol"],
  cephalexin: ["cefalexina", "keflex"], ceftriaxone: ["ceftriaxona", "rocephin"], cefuroxime: ["cefuroxima"],
  propranolol: ["inderal"], metoprolol: ["lopressor", "toprol"], carvedilol: ["coreg"],
  morphine: ["morfina"], codeine: ["codeina"], tramadol: ["tramal"], hydrocodone: ["vicodin", "norco"], oxycodone: ["oxicodona", "percocet", "oxycontin"],
  "insulin glargine": ["lantus", "ランタス"], "insulin lispro": ["humalog", "ヒューマログ"],
  budesonide: ["budecort", "pulmicort", "budesonida"],
  metformin: ["metformina", "glucophage", "dabex", "メトホルミン"],
  losartan: ["cozaar", "ロサルタン"], lisinopril: ["zestril", "prinivil"], enalapril: ["renitec", "vasotec"],
  warfarin: ["coumadin", "warfarina"], apixaban: ["eliquis"], rivaroxaban: ["xarelto"],
  furosemide: ["furosemida", "lasix"], azithromycin: ["azitromicina", "zithromax", "z pack"], ciprofloxacin: ["ciprofloxacino", "cipro"],
  levothyroxine: ["levotiroxina", "synthroid", "eutirox"], gabapentin: ["gabapentina", "neurontin"], pioglitazone: ["pioglitazona", "actos"],
  "aspirin / acetaminophen / caffeine": ["goodys", "goody s", "goody s powder", "excedrin"], "aspirin / caffeine": ["bc powder", "bc powders"],
  "aspirin / butalbital / caffeine": ["fiorinal"], "acetaminophen / codeine": ["tylenol 3", "tylenol 4", "tylenol con codeina", "tylenol with codeine", "tylenol number 3"],
  midazolam: ["versed", "dormicum"], olmesartan: ["benicar", "olmetec"], azilsartan: ["edarbi"], rosiglitazone: ["avandia"], dabigatran: ["dabigatran", "pradaxa"],
  "sacubitril / valsartan": ["entresto"], gadopentetate: ["magnevist"], gadoterate: ["dotarem"],
  diazepam: ["valium"], lorazepam: ["ativan"], alprazolam: ["xanax", "tafil"], clonazepam: ["rivotril", "klonopin"],
  prednisone: ["prednisona"], omeprazole: ["omeprazol", "prilosec"],
};

// ---------------------------------------------------------------- conditions
// `record`: how a record row is recognised (any language). `say`: how a line refers to it (incl. paraphrase).
// `labs`: lab rows that stand for this condition when flagged ("L" low / "H" high).
// `treatedBy`: ATC prefixes of medicines that treat it, so a symptom that raises the condition also raises the patient's own medicine for it.
export const CONDITIONS = {
  "renal-impairment": {
    name: { en: "Reduced kidney function", es: "Función renal reducida", ja: "腎機能低下", ne: "मृगौलाको कार्य कम" },
    record: ["chronic kidney disease", "ckd", "kidney disease", "kidney failure", "renal impairment", "renal insufficiency", "renal failure",
      "enfermedad renal*", "insuficiencia renal", "erc", "irc", "esrd", "end stage renal*", "dialysis", "hemodialysis", "dialisis", "hemodialisis",
      "kidney transplant", "renal transplant", "trasplante renal", "nephropathy", "nefropatia*", "慢性腎臓病", "腎不全", "मृगौला"],
    labs: [{ name: ["egfr", "gfr", "tfg*", "filtrado glomerular", "filtracion glomerular"], flag: "L" }, { name: ["creatinin*"], flag: "H" }],
    say: ["kidney*", "renal", "rinon*", "rinones", "kidneys … filter*", "filtran", "creatinin*", "egfr", "gfr", "tfg*", "腎臓", "腎機能", "मृगौला"],
  },
  asthma: {
    name: { en: "Asthma", es: "Asma", ja: "喘息", ne: "दम" },
    record: ["asthma*", "asma*", "喘息", "दम", "आस्थमा"],
    say: ["asthma*", "asma*", "asmatic*", "喘息", "दम", "आस्थमा", "एस्थमा"],
    treatedBy: ["R03"],
  },
  aerd: {
    name: { en: "Aspirin-exacerbated respiratory disease", es: "Enfermedad respiratoria exacerbada por aspirina" },
    record: ["aerd", "aspirin exacerbated*", "aspirin induced asthma", "aspirin sensitive asthma", "erea", "asma inducida por aspirina", "samter*"],
    say: ["aerd", "samter*"],
  },
  diabetes: {
    name: { en: "Diabetes", es: "Diabetes", ja: "糖尿病", ne: "मधुमेह" },
    record: ["diabet*", "dm2", "dm 2", "dmt2", "t2dm", "dm tipo 2", "糖尿病", "मधुमेह", "डाइबिटिज"],
    labs: [{ name: ["hba1c", "a1c", "hemoglobina glucosilada", "glucos*", "glucose"], flag: "H" }],
    say: ["diabet*", "sugar … high", "sugar levels", "blood sugar", "glucose", "glucosa", "azucar … alt*", "azucar … elevad*", "niveles de azucar", "糖尿病", "血糖", "मधुमेह", "चिनी"],
    treatedBy: ["A10"],
  },
  hypertension: {
    name: { en: "Hypertension", es: "Hipertensión", ja: "高血圧", ne: "उच्च रक्तचाप" },
    record: ["hypertension", "high blood pressure", "hipertension*", "presion alta", "hta", "htn", "高血圧", "उच्च रक्तचाप"],
    say: ["hypertension", "high blood pressure", "blood pressure … high", "pressure … running high", "hipertension*", "presion alta", "presion … nubes", "presion … alta", "pastilla … presion", "medicina … presion", "blood pressure pill*", "blood pressure medi*", "pressure is high", "pressure … too high", "para la presion", "高血圧", "血圧", "रक्तचाप", "प्रेसर"],
    treatedBy: ["C02", "C03", "C07", "C08", "C09"],
  },
  "heart-failure": {
    name: { en: "Heart failure", es: "Insuficiencia cardiaca" },
    record: ["heart failure", "chf", "icc", "insuficiencia cardiaca congestiva", "hfref", "hfpef", "insuficiencia cardiaca", "falla cardiaca", "心不全"],
    say: ["heart failure", "insuficiencia cardiaca", "falla cardiaca", "weak heart", "heart … pump* … weak*", "pump* … weak*", "corazon … debil", "bombea … debil", "心不全"],
    treatedBy: ["C03", "C07", "C09", "C01"],
  },
  "coronary-disease": {
    name: { en: "Coronary artery disease", es: "Cardiopatía isquémica" },
    record: ["coronary*", "angina", "myocardial infarction", "heart attack", "cad", "infarto*", "cardiopatia isquemica", "enfermedad coronaria", "stent*"],
    say: ["heart attack", "angina", "infarto", "coronary*", "stent*"],
    treatedBy: ["C01D", "B01AC"],
  },
  copd: {
    name: { en: "COPD", es: "EPOC" },
    record: ["copd", "epoc", "chronic obstructive*", "enfermedad pulmonar obstructiva*", "emphysema", "enfisema"],
    say: ["copd", "epoc", "emphysema", "enfisema", "lungs", "pulmones"],
    treatedBy: ["R03"],
  },
  "peptic-ulcer": {
    name: { en: "Peptic ulcer / GI bleeding", es: "Úlcera péptica / sangrado digestivo" },
    record: ["peptic ulcer", "gastric ulcer", "stomach ulcer", "duodenal ulcer", "gi bleed*", "gastrointestinal bleed*", "ulcera*", "sangrado digestivo", "hemorragia digestiva", "sangrado de tubo digestivo", "std alto", "melena"],
    say: ["ulcer*", "ulcera*", "stomach bleed*"],
  },
  pregnancy: {
    name: { en: "Pregnancy", es: "Embarazo" },
    record: ["pregnan*", "embaraz*", "weeks gestation", "semanas de gestacion"],
    say: ["pregnan*", "embarazad*", "embarazo"],
  },
  "back-pain": {
    name: { en: "Back pain", es: "Dolor de espalda", ne: "ढाड दुखाइ" },
    record: ["back pain", "low back pain", "lumbago", "lumbalgia", "dolor de espalda", "腰痛", "ढाड"],
    say: ["back pain", "my back", "your back", "lower back", "back hurts", "back spasm*", "dolor de espalda", "la espalda", "me duele la espalda", "lumbalgia", "ciatica", "sciatica", "腰痛", "腰が痛", "ढाड", "कम्मर"],
  },
  gout: {
    name: { en: "Gout", es: "Gota" },
    record: ["gout*", "gota", "痛風"], say: ["gout*", "gota", "痛風"],
    labs: [{ name: ["uric acid", "acido urico", "urate"], flag: "H" }], treatedBy: ["M04"],
  },
  migraine: {
    name: { en: "Migraine", es: "Migraña" },
    record: ["migrain*", "migrana*", "jaqueca", "片頭痛", "माइग्रेन"], say: ["migrain*", "migrana*", "jaqueca", "片頭痛", "माइग्रेन"], treatedBy: ["N02C"],
  },
  "atrial-fibrillation": {
    name: { en: "Atrial fibrillation", es: "Fibrilación auricular" },
    record: ["atrial fibrillation", "afib", "a fib", "fibrilacion auricular", "fibrilacion atrial", "心房細動"],
    say: ["atrial fibrillation", "afib", "a fib", "fibrilacion*", "irregular heartbeat", "arritmia", "心房細動"], treatedBy: ["B01A", "C01", "C07", "C08D"],
  },
  epilepsy: { name: { en: "Epilepsy", es: "Epilepsia" }, record: ["epilep*", "seizure*", "convulsion*"], say: ["epilep*", "seizure*", "convulsion*"], treatedBy: ["N03"] },
  hypothyroidism: { name: { en: "Hypothyroidism", es: "Hipotiroidismo" }, record: ["hypothyroid*", "hipotiroid*"], say: ["thyroid", "tiroides", "hypothyroid*", "hipotiroid*"], treatedBy: ["H03A"] },
  "liver-disease": { name: { en: "Liver disease", es: "Enfermedad hepática" }, record: ["cirrhosis", "cirrosis", "hepatitis", "liver disease", "enfermedad hepatica", "hepatopatia"], say: ["liver", "higado", "cirrhosis", "cirrosis", "hepatitis"] },
  dka: { name: { en: "Diabetic ketoacidosis", es: "Cetoacidosis diabética" }, record: ["ketoacidosis", "dka", "cetoacidosis", "ketones", "cetonas"], say: ["ketoacidosis", "dka", "cetoacidosis", "ketones", "cetonas"] },
};

// ---------------------------------------------------------------- symptoms → conditions worth reviewing
// Relevant only: a symptom never raises an alert by itself. The cause stays the clinician's call.
export const SYMPTOMS = {
  "chest-pain": {
    say: ["chest pain", "chest pressure", "chest tightness", "chest hurts", "chest feels tight", "tight chest", "pain in my chest", "pressure in my chest", "my chest",
      "dolor … pecho", "presion … pecho", "opresion … pecho", "duele el pecho", "pecho apretado", "胸が痛", "胸の痛み", "胸が苦し", "छाती"],
    conditions: ["coronary-disease", "heart-failure", "asthma", "copd"],
  },
  dyspnea: {
    say: ["short of breath", "shortness of breath", "can't breathe", "cant breathe", "cannot breathe", "hard to breathe", "trouble breathing", "difficulty breathing",
      "breathless", "wheez*", "out of breath", "falta … aire", "me ahogo", "no puedo respirar", "dificultad para respirar", "silbido*", "息苦し", "息切れ", "ゼーゼー",
      "सास फेर्न", "सास", "स्वास"],
    conditions: ["asthma", "copd", "heart-failure"],
  },
  cough: { say: ["cough*", "tos", "咳", "खोकी"], conditions: ["asthma", "copd"] },
  "back-pain": { say: ["back pain", "my back", "your back", "back hurts", "lower back", "back spasm*", "dolor de espalda", "la espalda", "ciatica", "sciatica", "腰が痛", "ढाड", "कम्मर"], conditions: ["back-pain"] },
  hyperglycemia: { say: ["sugar … high", "blood sugar", "glucosa … alta", "azucar … alt*", "thirsty all the time", "mucha sed", "血糖"], conditions: ["diabetes"] },
  hypoglycemia: { say: ["low sugar", "sugar … low", "hypo", "shaky and sweaty", "azucar … baj*", "hipoglucemia", "低血糖"], conditions: ["diabetes"] },
  "kidney-symptoms": { say: ["kidneys", "rinones", "urinating less", "orino poco", "swollen ankles", "pies hinchados"], conditions: ["renal-impairment", "heart-failure"] },
  headache: { say: ["headache*", "migrain*", "head hurts", "dolor de cabeza", "me duele … cabeza", "jaqueca", "頭痛", "頭が痛", "टाउको दुख"], conditions: ["migraine"] },
  palpitations: { say: ["palpitation*", "heart … racing", "heart … pounding", "heart … skipping", "racing heart", "corazon acelerado", "corazon … brinca", "palpitacion*", "動悸", "मुटु … धड्क"], conditions: ["atrial-fibrillation", "coronary-disease", "heart-failure"] },
  vomiting: { say: ["vomit*", "throwing up", "vomit*", "nausea*", "吐き気", "嘔吐", "बान्ता"], conditions: ["dka"] },
};

// ---------------------------------------------------------------- procedures: exposures a plan can carry
export const PROCEDURES = {
  "ct-contrast": {
    say: ["ct with contrast", "contrast ct", "contrast enhanced ct", "ct angiogra*", "cta", "ct scan with contrast", "tac con contraste", "tomografia con contraste", "tomografia contrastada", "tac contrastada", "造影ct", "造影剤"],
    exposure: "iodinated-contrast",
  },
  ct: {
    // A CT without a stated protocol may or may not use contrast: the contrast rows become relevant, not alerts.
    say: ["ct", "ct scan", "cat scan", "computed tomography", "tac", "tomografia*", "シーティー", "सिटी स्क्यान", "सिटी", "सीटी"],
    possible: "iodinated-contrast",
  },
  angiogram: { say: ["angiogra*", "angiotomografia*", "angio tac", "cardiac cath*", "cateterismo", "angiografia*", "pyelogra*", "urogra*"], exposure: "iodinated-contrast" },
  "mri-contrast": { say: ["mri with contrast", "mri with gadolinium", "resonancia con contraste", "resonancia con gadolinio", "gadolinium", "gadolinio"], exposure: "gadolinium" },
};
// Phrases that remove contrast from a plan, matched before anything else in a clause.
export const NO_CONTRAST = ["in contrast", "contrast between", "the contrast is", "contraste entre", "by contrast", "en contraste", "por contraste", "non contrast", "noncontrast", "without contrast", "without iv contrast", "without dye", "no contrast", "sin contraste", "sin medio de contraste", "simple sin contraste", "造影なし", "単純ct"];

// ---------------------------------------------------------------- rules (exposure × patient state)
// exposure: a group id or an ingredient name. patient: a condition id, or "med:<group>" for a medicine the patient takes,
// or "allergy:<group>" for a recorded allergy to a group (cross-reactivity). level: "alert" or "relevant" (a caution).
const LABEL = "https://dailymed.nlm.nih.gov/dailymed/";
export const RULES = [
  { id: "nsaid-renal", exposure: "nsaid-nonaspirin", patient: "renal-impairment", level: "alert",
    why: { en: "NSAIDs can worsen kidney function.", es: "Los AINE pueden empeorar la función renal.", ja: "NSAIDsは腎機能を悪化させることがあります。", ne: "NSAID ले मृगौलाको कार्य बिगार्न सक्छ।" },
    source: "FDA NSAID class labeling, Warnings and Precautions: Renal Toxicity", url: LABEL },
  { id: "contrast-renal", exposure: "iodinated-contrast", patient: "renal-impairment", level: "alert",
    why: { en: "Iodinated contrast can harm the kidneys; check eGFR first.", es: "El contraste yodado puede dañar los riñones; revise la TFGe.", ja: "造影剤は腎臓に負担をかけます。eGFRを確認してください。", ne: "कन्ट्रास्टले मृगौलालाई हानि गर्न सक्छ।" },
    source: "ACR Manual on Contrast Media, contrast-associated acute kidney injury", url: "https://www.acr.org/Clinical-Resources/Contrast-Manual" },
  { id: "gadolinium-renal", exposure: "gadolinium", patient: "renal-impairment", level: "alert",
    why: { en: "Gadolinium agents carry a nephrogenic systemic fibrosis warning in reduced kidney function.", es: "El gadolinio tiene advertencia de fibrosis sistémica nefrogénica con función renal reducida." },
    source: "FDA GBCA boxed warning: nephrogenic systemic fibrosis", url: LABEL },
  { id: "nsaid-aerd", exposure: "nsaid", patient: "aerd", level: "alert",
    why: { en: "NSAIDs and aspirin can trigger severe bronchospasm in AERD.", es: "Los AINE y la aspirina pueden desencadenar broncoespasmo grave en la EREA.", ja: "NSAIDsはアスピリン喘息で重い発作を起こすことがあります。", ne: "NSAID ले AERD मा गम्भीर दम ल्याउन सक्छ।" },
    source: "FDA NSAID class labeling, Contraindications: aspirin-sensitive asthma", url: LABEL },
  { id: "nsbb-asthma", exposure: "beta-blocker-nonselective", patient: "asthma", level: "alert",
    why: { en: "Non-selective beta-blockers can cause bronchospasm in asthma.", es: "Los betabloqueadores no selectivos pueden causar broncoespasmo en el asma." },
    source: "Propranolol label, Contraindications: bronchial asthma", url: LABEL },
  { id: "nsaid-hf", exposure: "nsaid-nonaspirin", patient: "heart-failure", level: "alert",
    why: { en: "NSAIDs can worsen heart failure (fluid retention).", es: "Los AINE pueden empeorar la insuficiencia cardiaca." },
    source: "FDA NSAID class labeling, Warnings: Heart Failure and Edema", url: LABEL },
  { id: "tzd-hf", exposure: "thiazolidinedione", patient: "heart-failure", level: "alert",
    why: { en: "Thiazolidinediones can cause or worsen heart failure.", es: "Las tiazolidinedionas pueden causar o empeorar la insuficiencia cardiaca." },
    source: "Pioglitazone boxed warning: congestive heart failure", url: LABEL },
  { id: "nsaid-ulcer", exposure: "nsaid", patient: "peptic-ulcer", level: "alert",
    why: { en: "NSAIDs raise the risk of GI bleeding with a history of ulcer or bleeding.", es: "Los AINE aumentan el riesgo de sangrado digestivo con antecedente de úlcera." },
    source: "FDA NSAID class labeling, boxed warning: gastrointestinal risk", url: LABEL },
  { id: "acei-pregnancy", exposure: "ace-inhibitor", patient: "pregnancy", level: "alert",
    why: { en: "ACE inhibitors carry a fetal toxicity boxed warning.", es: "Los IECA tienen advertencia de toxicidad fetal." }, source: "FDA boxed warning: fetal toxicity", url: LABEL },
  { id: "arb-pregnancy", exposure: "arb", patient: "pregnancy", level: "alert",
    why: { en: "ARBs carry a fetal toxicity boxed warning.", es: "Los ARA-II tienen advertencia de toxicidad fetal." }, source: "FDA boxed warning: fetal toxicity", url: LABEL },
  { id: "metformin-renal", exposure: "metformin", patient: "renal-impairment", level: "relevant",
    why: { en: "Metformin: check eGFR (not recommended to start at 30–45; contraindicated below 30).", es: "Metformina: revise la TFGe (no iniciar con 30–45; contraindicada por debajo de 30)." },
    source: "Metformin label, Dosage: renal impairment", url: LABEL },
  { id: "contrast-metformin", exposure: "iodinated-contrast", patient: "med:metformin", level: "relevant",
    why: { en: "Takes metformin: it may need holding around iodinated contrast when eGFR is reduced.", es: "Toma metformina: puede requerir suspenderse con contraste yodado si la TFGe está reducida." },
    source: "Metformin label, Warnings: iodinated contrast imaging", url: LABEL },
  { id: "nsaid-anticoag", exposure: "nsaid", patient: "med:anticoagulant", level: "alert",
    why: { en: "Takes an anticoagulant: NSAIDs add bleeding risk.", es: "Toma anticoagulante: los AINE aumentan el riesgo de sangrado." }, source: "Warfarin label, Drug interactions: NSAIDs", url: LABEL },
  { id: "opioid-benzo", exposure: "opioid", patient: "med:benzodiazepine", level: "alert",
    why: { en: "Takes a benzodiazepine: opioids together risk respiratory depression.", es: "Toma benzodiacepina: junto con opioides hay riesgo de depresión respiratoria." }, source: "FDA boxed warning: opioids with benzodiazepines", url: LABEL },
  { id: "benzo-opioid", exposure: "benzodiazepine", patient: "med:opioid", level: "alert",
    why: { en: "Takes an opioid: benzodiazepines together risk respiratory depression.", es: "Toma opioide: junto con benzodiacepinas hay riesgo de depresión respiratoria." }, source: "FDA boxed warning: opioids with benzodiazepines", url: LABEL },
  { id: "pcn-ceph", exposure: "cephalosporin", patient: "allergy:penicillin", level: "relevant",
    why: { en: "Penicillin allergy on record: cephalosporin cross-reactivity is low but check the reaction type.", es: "Alergia a penicilina: la reactividad cruzada con cefalosporinas es baja; revise el tipo de reacción." },
    source: "AAAAI/ACAAI drug allergy practice parameter (2022)", url: "https://www.aaaai.org/" },
  { id: "pcn-carbapenem", exposure: "carbapenem", patient: "allergy:penicillin", level: "relevant",
    why: { en: "Penicillin allergy on record: carbapenem cross-reactivity is very low; check the reaction type.", es: "Alergia a penicilina: reactividad cruzada con carbapenémicos muy baja." },
    source: "AAAAI/ACAAI drug allergy practice parameter (2022)", url: "https://www.aaaai.org/" },
];

// ---------------------------------------------------------------- whole-section questions
// "What medicines do you take?" brings up every medicine row; "any other allergies?" every allergy. Needs a question
// (a "?" or a question opener) so a statement like "the medicines are in my bag" stays quiet.
export const SECTIONS = {
  medications: ["what … medi*", "what … meds", "what … pills", "what … taking", "taking any … medi*", "taking anything", "on anything", "any … medication*", "any … medicine*", "any … meds",
    "take … medication*", "take … medicine*", "on any medic*", "other medication*", "other medicine*", "medicines … take", "medications … take", "all … medi*", "pills … take", "current medic*", "medication list", "list … medi*",
    "que medicamento*", "que medicina*", "que … toma", "que … esta tomando", "toma … medicamento*", "toma algun*", "algun medicamento", "otro* medicamento*",
    "medicamentos actuales", "何か薬", "飲んでいる薬", "お薬", "薬を全部", "कुन औषधि", "के औषधि"],
  allergies: ["allerg*", "alergi*", "alergic*", "アレルギー", "एलर्जी"],
  conditions: ["medical condition*", "medical problem*", "health problem*", "chronic …", "medical history", "past history", "any … illness*", "any … disease*",
    "other conditions", "enfermedad*", "padece …", "problemas de salud", "antecedentes", "condiciones medicas", "持病", "既往歴", "रोग"],
  // Past care, not any mention of a hospital: "do you want me to call the hospital?" is not a question about the record.
  documents: ["been … hospital*", "in the hospital before", "hospital stay*", "hospitaliz*", "admitted", "any … surger*", "had … surger*", "previous surger*", "past surger*",
    "any … operation*", "had … operation*", "operated", "emergency room", "hospital before", "been to … hospital*", "er visit*", "cirugi*", "operad*", "alguna operacion", "operaciones",
    "ha estado … hospital*", "ha estado internad*", "internad*", "estuvo … hospital*", "入院", "手術", "अस्पताल", "शल्यक्रिया"],
};
export const QUESTION = ["what", "which", "do you", "are you", "have you", "any", "anything", "tell me", "can you tell", "list", "que", "cual*", "tiene",
  "toma", "ha tenido", "ha estado", "alguna", "algun", "algo", "digame", "usted", "ですか", "ますか", "何", "教えて", "छ?", "के", "कुन"];

// Small talk that never brings anything up, even when a word in it matches.
export const QUIET = ["thank*", "gracias", "bye", "adios", "goodbye", "hello", "hola", "buenos dias", "good morning", "ありがとう", "お大事に", "धन्यवाद", "नमस्ते"];

// ---------------------------------------------------------------- labs said aloud
// A line naming a lab ("your A1c", "el potasio") brings up the patient's rows for it. Record lab names are matched the same way.
export const LABS = {
  a1c: ["a1c", "hba1c", "hemoglobin a1c", "glycated hemoglobin", "hemoglobina glucosilada", "hemoglobina glicada"],
  glucose: ["glucose", "blood sugar", "fasting sugar", "glucosa", "azucar en ayuno"],
  creatinine: ["creatinin*"],
  egfr: ["egfr", "gfr", "tfg*", "filtrado glomerular", "kidney function test"],
  potassium: ["potassium", "potasio"],
  sodium: ["sodium", "sodio"],
  "uric-acid": ["uric acid", "acido urico", "urate"],
  bnp: ["bnp", "nt probnp", "pro bnp"],
  inr: ["inr", "pt inr"],
  ketones: ["ketone*", "cetona*"],
  eosinophils: ["eosinophil*", "eosinofil*"],
  hemoglobin: ["hemoglobin", "hemoglobina", "hgb"],
  tsh: ["tsh", "thyroid stimulating hormone", "tirotropina", "hormona estimulante de tiroides"],
};
