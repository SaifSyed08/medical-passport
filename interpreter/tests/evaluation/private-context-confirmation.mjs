// Second, independently authored acceptance set. The initial expected outputs were written
// without executing these inputs or inspecting the retrieval implementation or its scores.
// Each turn starts with the same synthetic record; the examples are independent.
export const record = {
  patient: { homeCountry: "US", recordLanguage: "en" },
  allergies: [
    { id:"al-r", substance:"Rifampin", reaction:"hives", severity:"moderate" },
    { id:"al-p", substance:"Penicillin", reaction:"rash", severity:"moderate" },
  ],
  medications: [
    { id:"med-t", name:"Timolol", generic:"timolol", dose:"", schedule:"" },
    { id:"med-f", name:"Folic acid", generic:"folic acid", dose:"", schedule:"" },
  ],
  conditions: [
    { id:"dx-t", name:"Hypothyroidism", note:"previously documented" },
    { id:"dx-g", name:"Glaucoma", note:"previously documented" },
    { id:"dx-i", name:"Insomnia", note:"previously documented" },
    { id:"dx-o", name:"Osteoporosis", note:"previously documented" },
  ],
  labs: [], documents: [],
};

export const cases = [
  { id:"a01",category:"exposure",lang:"en",text:"We'll start rifampin this afternoon.",alerts:["al-r"] },
  { id:"a02",category:"scope",lang:"en",text:"My cousin started rifampin this afternoon.",alerts:[] },
  { id:"a03",category:"exposure",lang:"es",text:"Para usted, el medicamento que voy a recetar es rifampin.",alerts:["al-r"] },
  { id:"a04",category:"scope",lang:"es",text:"Para mi primo, el medicamento que recetaron es rifampin.",alerts:[] },
  { id:"a05",category:"exposure",lang:"en",text:"I'm taking penicillin for this infection.",speaker:"patient",alerts:["al-p"] },
  { id:"a06",category:"scope",lang:"en",text:"I'm picking up penicillin for my neighbor.",speaker:"patient",alerts:[] },
  { id:"a07",category:"exposure",lang:"es",text:"Tomé una dosis de penicilina hace veinte minutos.",speaker:"patient",alerts:["al-p"] },
  { id:"a08",category:"scope",lang:"es",text:"Evitemos la penicilina por la alergia ya registrada.",alerts:[] },
  { id:"a09",category:"paraphrase",lang:"en",text:"Can we review the entry about my underactive thyroid?",relevant:["dx-t"],alerts:[] },
  { id:"a10",category:"paraphrase",lang:"es",text:"¿Dónde está el diagnóstico de tiroides poco activa?",relevant:["dx-t"],alerts:[] },
  { id:"a11",category:"paraphrase",lang:"en",text:"Where is the record about my ongoing trouble falling asleep?",relevant:["dx-i"],alerts:[] },
  { id:"a12",category:"paraphrase",lang:"es",text:"¿Está anotada mi dificultad persistente para conciliar el sueño?",relevant:["dx-i"],alerts:[] },
  { id:"a13",category:"paraphrase",lang:"en",text:"I want to review the diagnosis about my bones becoming fragile.",relevant:["dx-o"],alerts:[] },
  { id:"a14",category:"retrieval",lang:"es",text:"Busco el registro de mi osteoporosis.",relevant:["dx-o"],alerts:[] },
  { id:"a15",category:"retrieval",lang:"en",text:"I brought in the timolol from my medication list.",relevant:["med-t"],alerts:[] },
  { id:"a16",category:"retrieval",lang:"es",text:"¿Sigue timolol en mi lista de medicamentos?",relevant:["med-t"],alerts:[] },
  { id:"a17",category:"quiet",lang:"en",text:"I fell asleep watching a movie once.",relevant:[],alerts:[] },
  { id:"a18",category:"quiet",lang:"es",text:"Anoche dormí en el sofá porque pintaron mi cuarto.",relevant:[],alerts:[] },
  { id:"a19",category:"quiet",lang:"en",text:"The package is marked fragile.",relevant:[],alerts:[] },
  { id:"a20",category:"quiet",lang:"es",text:"¿Me indica dónde se recogen las maletas?",relevant:[],alerts:[] },
];
