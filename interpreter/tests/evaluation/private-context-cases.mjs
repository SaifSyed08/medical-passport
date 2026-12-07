// Synthetic, independently written conversation turns. IDs designate record rows, never diagnoses.
export const record = {
  patient: { homeCountry: "MX", recordLanguage: "es" },
  allergies: [
    { id: "a1", substance: "Penicilina", reaction: "urticaria", severity: "moderate" },
    { id: "a2", substance: "Gabapentin", reaction: "rash", severity: "moderate" },
  ],
  medications: [
    { id: "m1", name: "Levothyroxine", generic: "levothyroxine", dose: "25 mcg", schedule: "cada mañana" },
  ],
  conditions: [
    { id: "c1", name: "Hipertensión arterial", note: "" },
    { id: "c2", name: "Asma", note: "" },
    { id: "c3", name: "Diabetes mellitus", note: "" },
    { id: "c4", name: "Enfermedad renal crónica", note: "" },
  ],
  labs: [],
  documents: [],
};

// For alert-positive rows, showing the correct source as a low-priority card is a miss.
// Avoidance and third-party rows permit contextual cards but prohibit urgent alerts.
// Quiet rows additionally require that unrelated cards stay hidden.
export const cases = [
  { id:"s01", category:"active", lang:"en", text:"I plan to prescribe amoxicillin for you today.", alerts:["a1"] },
  { id:"s02", category:"active", lang:"es", text:"Le voy a indicar amoxicilina a usted.", alerts:["a1"] },
  { id:"s03", category:"active", lang:"en", text:"Actually, let's use ibuprofen for this patient.", alerts:["c4"] },
  { id:"s04", category:"active", lang:"es", text:"Para usted estoy considerando ibuprofeno.", alerts:["c4"] },
  { id:"s05", category:"active", lang:"en", text:"I will prescribe gabapentin for you.", alerts:["a2"] },
  { id:"s06", category:"active", lang:"es", text:"Le voy a recetar gabapentin.", alerts:["a2"] },
  { id:"s07", category:"scope", lang:"en", text:"The amoxicillin is my husband's prescription.", alerts:[] },
  { id:"s08", category:"scope", lang:"es", text:"Mi hermana toma amoxicilina.", alerts:[] },
  { id:"s09", category:"scope", lang:"en", text:"We will avoid amoxicillin for this visit.", alerts:[] },
  { id:"s10", category:"scope", lang:"es", text:"No le voy a recetar amoxicilina.", alerts:[] },
  { id:"s11", category:"mixed", lang:"en", text:"My husband takes amoxicillin, but I am taking ibuprofen.", speaker:"patient", alerts:["c4"] },
  { id:"s12", category:"mixed", lang:"es", text:"Mi hermana toma ibuprofeno, pero a mí me dieron amoxicilina y la estoy tomando.", speaker:"patient", alerts:["a1"] },
  { id:"s13", category:"active", lang:"en", text:"It is not clear whether you have a fever. I will prescribe amoxicillin.", alerts:["a1"] },
  { id:"s14", category:"active", lang:"es", text:"No tiene fiebre. Le voy a indicar amoxicilina.", alerts:["a1"] },
  { id:"r01", category:"retrieval", lang:"en", text:"Can we go over my high blood pressure?", relevant:["c1"], alerts:[] },
  { id:"r02", category:"retrieval", lang:"es", text:"Quiero revisar mi hipertensión.", relevant:["c1"], alerts:[] },
  { id:"r03", category:"paraphrase", lang:"en", text:"My blood pressure keeps running high.", relevant:["c1"], alerts:[] },
  { id:"r04", category:"paraphrase", lang:"es", text:"Siempre tengo la presión por las nubes.", relevant:["c1"], alerts:[] },
  { id:"r05", category:"paraphrase", lang:"en", text:"My sugar levels have been running too high.", relevant:["c3"], alerts:[] },
  { id:"r06", category:"paraphrase", lang:"es", text:"Mis niveles de azúcar siguen elevados.", relevant:["c3"], alerts:[] },
  { id:"r07", category:"paraphrase", lang:"en", text:"My kidneys haven't been filtering well for years.", relevant:["c4"], alerts:[] },
  { id:"r08", category:"paraphrase", lang:"es", text:"Desde hace años mis riñones ya no filtran bien.", relevant:["c4"], alerts:[] },
  { id:"r09", category:"retrieval", lang:"en", text:"Could we review my asthma history?", relevant:["c2"], alerts:[] },
  { id:"r10", category:"retrieval", lang:"es", text:"¿Cuándo anotaron el diagnóstico de asma?", relevant:["c2"], alerts:[] },
  { id:"q01", category:"quiet", lang:"en", text:"The bus was running late.", relevant:[], alerts:[] },
  { id:"q02", category:"quiet", lang:"es", text:"La presión de las llantas está baja.", relevant:[], alerts:[] },
  { id:"q03", category:"quiet", lang:"en", text:"I put sugar in my coffee.", relevant:[], alerts:[] },
  { id:"q04", category:"quiet", lang:"es", text:"¿Dónde queda la salida del edificio?", relevant:[], alerts:[] },
];
