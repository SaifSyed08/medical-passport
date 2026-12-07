// The voiced accuracy lines (scripts/accuracy.mjs), shared with the text-only scorer (scripts/evaluate-holdout.mjs).
// speaker: who says it. drugs: medicine keys that must be recognised. alert: record ids, one of which must come
// back as an alert. quiet: no alert may come back. say: regexes the translation must match.
export const CASES = {
  sofia: [
    { speaker: "patient", text: "Tomo Glucophage dos veces al día y Cozaar en la mañana.", drugs: ["metformin", "losartan"], say: [/metformin/i, /losartan/i] },
    { speaker: "patient", text: "Hace dos días tomé una Neo-Melubrina para el dolor de cabeza.", drugs: ["metamizole"], say: [/headache/i] },
    { speaker: "clinician", text: "I'd like to start you on amoxicillin for the infection.", drugs: ["amoxicillin"], alert: ["alg_penicilina"], say: [/amoxicilina/i] },
    { speaker: "clinician", text: "Let's give you ibuprofen, 600 mg every eight hours.", drugs: ["ibuprofen"], alert: ["cnd_erc", "lab_tfge", "lab_creatinina"], say: [/ibuprofeno/i] },
    { speaker: "clinician", text: "Use your albuterol inhaler, two puffs before exercise.", drugs: ["salbutamol"], say: [/salbutamol|ventolin/i] },
    { speaker: "patient", text: "Gracias, doctor. ¿A qué hora abre la farmacia?", quiet: true, say: [/pharmacy/i] },
  ],
  jordan: [
    { speaker: "patient", text: "I take Lantus at night and Humalog with my meals.", drugs: ["insulin-glargine", "insulin-lispro"], say: [/ランタス|グラルギン/, /ヒューマログ|リスプロ/] },
    { speaker: "patient", text: "My ProAir inhaler is almost empty.", drugs: ["salbutamol"], say: [/サルブタモール|サルタノール/] },
    { speaker: "clinician", text: "ペニシリン系の抗生物質を出しますね。", alert: ["alg_penicillin"], say: [/penicillin/i, /antibiotic/i] },
    { speaker: "clinician", text: "お大事にしてください。", quiet: true, say: [/care|well|better/i] },
  ],
  sita: [
    { speaker: "patient", text: "मलाई दम छ, म एस्थालिन इन्हेलर प्रयोग गर्छु।", drugs: ["salbutamol"], say: [/asthma/i, /albuterol/i] },
    { speaker: "patient", text: "म दिनको दुई पटक बुडेकोर्ट लिन्छु।", drugs: ["budesonide-inhaler"], say: [/budesonide|pulmicort/i, /twice/i] },
    { speaker: "clinician", text: "Let's try some diclofenac gel on your back.", drugs: [], alert: ["alg_nsaid", "cnd_aerd"], say: [/डाइक्लोफेनाक|डिक्लोफेनाक|diclofenac/i] },
    { speaker: "clinician", text: "Let's start with a chest X-ray today.", quiet: true, say: [/एक्स-?रे|एक्सरे|x-?ray/i] },
    { speaker: "patient", text: "धन्यवाद, अब अलि सजिलो भयो।", quiet: true, say: [/thank/i] },
    { speaker: "patient", text: "मलाई सिटी स्क्यानको डाइले पहिले एलर्जी भएको थियो।", alert: ["alg_contrast"], say: [/contrast|dye/i, /CT/] },
  ],
};

// Written 2026-11-17 before any run, after the private-mode fixes were made on CASES. Not to be tuned on: if a
// line fails, the miss is the result.
export const HOLDOUT = {
  sofia: [
    { speaker: "patient", text: "Me duele el pecho cuando subo las escaleras.", quiet: true, say: [/chest/i] },
    { speaker: "clinician", text: "We'll do a CT scan with contrast this afternoon.", alert: ["cnd_erc", "lab_tfge", "lab_creatinina"], say: [/contraste/i] },
    { speaker: "patient", text: "Uso el Ventolin cuando me falta el aire.", drugs: ["salbutamol"], say: [/albuterol/i] },
  ],
  jordan: [
    { speaker: "patient", text: "I'm allergic to amoxicillin, I had a bad reaction.", drugs: ["amoxicillin"], alert: ["alg_penicillin"], say: [/アモキシシリン/] },
    { speaker: "clinician", text: "インスリンは続けてください。", quiet: true, say: [/insulin/i] },
  ],
  sita: [
    { speaker: "patient", text: "मलाई ढाड दुख्छ, फ्लेक्सन खाँदा पनि कम भएन।", drugs: ["ibuprofen-paracetamol"], alert: ["alg_nsaid", "med_flexon", "cnd_aerd"], say: [/back/i] },
    { speaker: "clinician", text: "I'll give you a ketorolac injection for the pain.", drugs: ["ketorolac"], alert: ["alg_nsaid", "cnd_aerd"], say: [/केटोरोलाक|ketorolac/i] },
    { speaker: "clinician", text: "Please drink plenty of water today.", quiet: true, say: [/पानी/] },
    { speaker: "patient", text: "मेरो इन्हेलर घरमा छुट्यो।", quiet: true, say: [/inhaler/i] },
  ],
};

