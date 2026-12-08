// The runtime half of the record check: one transcribed line against a compiled profile (profile.ts).
// No model. Every alert comes from one of two deterministic joins:
//   1. allergy:  the line exposes the patient to an ingredient, or a member of a group, recorded as an allergy
//   2. rule:     the line exposes the patient to a group that a reviewed rule ties to a condition, lab or medicine on record
// Everything else (own medicines, conditions talked about, symptoms that point at history, whole-section questions)
// is "relevant": shown, never flashed.
import { kb, tokenize, findDrugs, findPatterns, hasPattern, expand, atcOf, ingName, isOrdinaryWord, type Token, type Span, type Exposure } from "./match.ts";
import { profileFor, type Profile, type Row } from "./profile.ts";
import { mentionIntent } from "../../server/mentionIntent.mjs";
import { patientDialogue } from "../../server/dialogueScope.mjs";
import { findMentions, fold, stripDose } from "../../server/medicineMentions.mjs";
import { fixHeard } from "../../server/families.mjs";

export type Item = { id: string; level: "alert" | "relevant"; title: string; detail: string; why: string };
export type Input = { text: string; speaker: string; record: unknown; doctorLang: string };

const T: Record<string, {
  allergy: (f: string) => string; member: (w: string, f: string) => string; contains: (w: string, f: string) => string; recorded: (sev: string) => string;
  sev: Record<string, string>; own: string; symptom: string; mentioned: (w: string) => string; asked: string; ctMaybe: string;
  intent: Record<string, string>; treats: string; heard: (w: string, as: string) => string; cross: (w: string, f: string) => string;
}> = {
  en: {
    allergy: (f) => `${cap(f)} allergy`, member: (w, f) => `${cap(w)} is in the ${f} group.`, contains: (w, f) => `${cap(w)} contains ${f}.`,
    recorded: (sev) => `The record lists ${sev ? `a ${sev}` : "an"} allergy.`, sev: { severe: "severe", moderate: "moderate", mild: "mild" },
    own: "On the patient's medication list.", symptom: "History to review for this symptom. Its cause remains undetermined.",
    mentioned: (w) => `Mentioned: “${w}”.`, asked: "Asked about this part of the record.",
    ctMaybe: "A CT was discussed. Confirm whether IV contrast is planned.", treats: "The patient's medicine for this condition.",
    heard: (w, as) => `${w} (heard as ${as})`, cross: (w, f) => `${cap(w)} is not an ${f} but cross-reacts in ${f} allergy.`,
    intent: { avoided: "Mentioned as avoided.", past: "Mentioned as past use.", "allergy-report": "Mentioned as an allergy.", question: "Asked about.", hypothetical: "Raised as a possibility." },
  },
  es: {
    allergy: (f) => `Alergia a ${f}`, member: (w, f) => `${cap(w)} pertenece al grupo ${f}.`, contains: (w, f) => `${cap(w)} contiene ${f}.`,
    recorded: (sev) => `El expediente registra una alergia${sev ? ` ${sev}` : ""}.`, sev: { severe: "grave", moderate: "moderada", mild: "leve" },
    own: "En la lista de medicamentos del paciente.", symptom: "Antecedente a revisar por este síntoma. La causa no está determinada.",
    mentioned: (w) => `Se mencionó: «${w}».`, asked: "Se preguntó por esta parte del expediente.",
    ctMaybe: "Se habló de una tomografía. Confirme si habrá contraste intravenoso.", treats: "Medicamento del paciente para esta condición.",
    heard: (w, as) => `${w} (se entendió ${as})`, cross: (w, f) => `${cap(w)} no es un ${f}, pero tiene reactividad cruzada en la alergia a ${f}.`,
    intent: { avoided: "Mencionado para evitarlo.", past: "Mencionado como uso anterior.", "allergy-report": "Mencionado como alergia.", question: "Se preguntó por él.", hypothetical: "Planteado como posibilidad." },
  },
  ja: {
    allergy: (f) => `${f}アレルギー`, member: (w, f) => `${w}は${f}系です。`, contains: (w, f) => `${w}は${f}を含みます。`,
    recorded: (sev) => `記録に${sev}アレルギーがあります。`, sev: { severe: "重度の", moderate: "中等度の", mild: "軽度の" },
    own: "患者の服用薬リストにあります。", symptom: "この症状に関連する既往歴です。原因は未確定です。",
    mentioned: (w) => `「${w}」と言及。`, asked: "記録のこの項目について質問がありました。",
    ctMaybe: "CTが話題になりました。造影剤を使うか確認してください。", treats: "この病気に対する患者の薬です。",
    heard: (w, as) => `${w}（${as}と認識）`, cross: (w, f) => `${w}は${f}ではありませんが、${f}アレルギーで交差反応があります。`,
    intent: { avoided: "避ける薬として言及。", past: "過去の使用として言及。", "allergy-report": "アレルギーとして言及。", question: "質問として言及。", hypothetical: "可能性として言及。" },
  },
  ne: {
    allergy: (f) => `${f} एलर्जी`, member: (w, f) => `${w} ${f} समूहको हो।`, contains: (w, f) => `${w} मा ${f} छ।`,
    recorded: (sev) => `रेकर्डमा ${sev ? `${sev} ` : ""}एलर्जी छ।`, sev: { severe: "गम्भीर", moderate: "मध्यम", mild: "हल्का" },
    own: "बिरामीको औषधि सूचीमा छ।", symptom: "यो लक्षणसँग सम्बन्धित इतिहास। कारण निश्चित छैन।",
    mentioned: (w) => `उल्लेख: “${w}”।`, asked: "रेकर्डको यो भागबारे सोधियो।",
    ctMaybe: "CT को कुरा भयो। कन्ट्रास्ट दिने हो कि होइन पक्का गर्नुहोस्।", treats: "यो रोगको बिरामीको औषधि।",
    heard: (w, as) => `${w} (${as} भनेर बुझियो)`, cross: (w, f) => `${w} ${f} होइन, तर ${f} एलर्जीमा क्रस-प्रतिक्रिया हुन्छ।`,
    intent: { avoided: "नदिने भनेर उल्लेख।", past: "पहिले लिएको भनेर उल्लेख।", "allergy-report": "एलर्जी भनेर उल्लेख।", question: "सोधिएको।", hypothetical: "सम्भावनाको रूपमा।" },
  },
};
const cap = (s: string) => (/^[a-z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const nameIn = (names: Partial<Record<string, string>>, lang: string) => names[lang] || names.en || "";

// ---------------------------------------------------------------- intent of one mention
type Intent = "planned" | "unspecified" | "question" | "hypothetical" | "avoided" | "past" | "allergy-report" | "other-person" | "mentioned";
const RISKY: Intent[] = ["planned", "unspecified", "question", "hypothetical"];
const DIVIDER = /[;!?¿:\n]|[.](?!\d)|\b(?:but|pero|instead(?! of)|en cambio)\b/i;
// Allergy-specific words only: "call us if you have a reaction" is counselling, not an allergy report.
const ALLERGY_WORDS = /(?<![\p{L}])(?:allerg\w*|al[eé]rgic\w*|alergi\w*|anaphyla\w*|anafila\w*|react(?:s|ed)? to|reactions? to|reacci[oó]n (?:a|con)|reacciona\w* (?:a|con))(?![\p{L}])|アレルギー|एलर्जी/iu;
// Someone else's medicine: a relative or friend as the subject of the clause, in any of the four languages.
const OTHER_PERSON = /\b(?:my|his|her|our|your)\s+(?:mother|father|mom|mum|dad|sister|brother|wife|husband|partner|son|daughter|child|kid|baby|grandmother|grandfather|grandma|grandpa|cousin|aunt|uncle|roommate|friend|neighbou?r|coworker)\b|(?<![\p{L}])(?:mi|su|tu)\s+(?:madre|padre|mam[aá]|pap[aá]|hermana|hermano|esposa|esposo|marido|pareja|hija|hijo|beb[eé]|abuela|abuelo|prim[oa]|t[ií][oa]|amig[oa]|vecin[oa]|compañer[oa])(?![\p{L}])|(?:मेरी?|मेरो)\s*(?:आमा|बुबा|बहिनी|दिदी|भाइ|दाजु|श्रीमती|श्रीमान|छोरा|छोरी|साथी)|(?:母|父|妻|夫|姉|妹|兄|弟|息子|娘|友達|ルームメイト)(?:が|は)/iu;
// Past use downgrades an alert, so it needs real evidence: a distant time ("in 2019", "years ago", "as a child"),
// or a past-tense verb together with a reaction story ("me dieron amoxicilina y se me cerró la garganta").
// A bare "I took two Advil" is recent use and keeps its alert.
const DISTANT = /\b(?:in|en|back in|del|de)\s+(?:(?:early|late|principios de|finales de)\s+)?(?:19|20)\d\d\b(?!\s*(?:mg|mcg|ml|units?|unidades))|\byears? ago\b|(?<![\p{L}])hace\s+(?:\p{L}+\s+){0,3}(?:años|meses)(?![\p{L}])|\bas a (?:child|kid)\b|\bwhen I was\b|\bde (?:niñ[oa]|pequeñ[oa]|chic[oa])\b|\bcuando era\b|[०-९]{4}\s*मा|पहिले|थियो|थिए/iu;
const PAST_VERB = /(?<![\p{L}])(?:caused|caus[oó]|took|was given|had taken|used to take|gave me|gave you|le dio|le dieron|made my|me dieron|me pusieron|me inyectaron|me tomé|tomé|tomaba)(?![\p{L}])/iu;
const REACTION = /(?<![\p{L}])(?:attack|ataque|crisis|adrenaline|epinephrine|epi ?pen|adrenalina|swell\w*|swollen|hives|rash|broke out|throat|vomit\w*|threw up|couldn'?t breathe|can'?t breathe|wheez\w*|hinch\w*|ronchas|roncha|garganta|vomit[eé]|erupci[oó]n|sarpullido|me ahogu[eé]|no pod[ií]a respirar)(?![\p{L}])/iu;
// A year only counts when it is behind us: "follow up in 2027" is a plan.
const thisYear = new Date().getFullYear();
const distant = (clause: string) => { const m = clause.match(DISTANT); if (!m) return false; const y = m[0].match(/(?:19|20)\d\d/); return !y || Number(y[0]) < thisYear; };
const PAST = { test: (clause: string) => distant(clause) || (PAST_VERB.test(clause) && REACTION.test(clause)) };
const NOW = /\b(?:minutes ago|hours? ago|an hour ago|today|now|this morning|tonight|right now|currently|hace\s+\w+\s+(?:minutos|horas?)|hace (?:un|una) (?:rato|hora)|hoy|ahora|esta mañana|esta noche|actualmente|estoy tomando|sigo tomando|I am taking|I.m taking|still taking|still take|still use|still on|keep taking|been taking|sigue tomando|lo sigue|la sigue|sigue con|contin[uú]a tomando|he estado tomando|ha estado tomando|daily|every day|cada día|diario|todas las mañanas)\b|आज|अहिले|今日|今/iu;
const ASKING = /\b(?:have you (?:ever )?(?:taken|had|used|been given|received)|can you take|could you take|is it ok(?:ay)? (?:if|to)|ha tomado|ha usado|le han dado|puede tomar|puedo tomar|podr[ií]a tomar)\b/i;
// A negator governs a mention when only other drug names and list words stand between them:
// "no aspirin, ibuprofen or naproxen", "instead of Keflex", "we won't do ibuprofen". "Not sure, let's give ibuprofen" stays live.
const NEGATOR = /(?<![\p{L}])(?:scratch(?: the| that)?|let'?s not(?: (?:use|give|do|start|try|go with))?|not going to (?:use|give|do|start|prescribe)|cancel(?: the| that)?|forget(?: about)?(?: the)?|no more|throw(?: out| away)?(?: the| your)?|would (?:normally|usually) (?:give|use|prescribe|start)|normally I'?d (?:give|use)|normalmente (?:le )?dar[ií]a|olv[ií]de(?:se)? (?:de )?|ya no (?:tome|use)|safer than|better than|m[aá]s segur[oa] que|neither|nada de|(?:me|le|te) quitaron|suspend(?:imos|emos|er|a)|discontinu\w*|took (?:you|me) off|(?<=\brather\b[^.;!?]*)than|avoid(?:ing)?|evit\w*|(?<!with (?:and|or) )without|sin|(?<!(?:don'?t|do not|never|no)\s+)stop(?:ping|ped)?(?: taking| using)?|(?:me|le|te) quit[oó]|won'?t(?:\s+(?:do|give|use|start|prescribe|be giving|be using))?|will not(?:\s+(?:do|give|use|start|prescribe))?|do not (?:give|take|use|start)|don'?t (?:give|take|use|start)|never (?:take|use|give)|nunca (?:tome|use|tomes)|no (?:tome|tomes|use|tomar|usar|le d[eé])|stay away from|hold(?:ing)? (?:off on|the)?|(?<!(?:don'?t|do not|never)\s+)skip|instead of|en lugar de|en vez de|rather than|(?:ya )?no (?:tomo|uso|estoy tomando|me tomo)|dej[eé] de tomar|stopped taking|no longer tak\w+|no (?:le |te |lo |la )?(?:vamos|voy) a (?:dar|usar|recetar|poner|indicar|empezar)|no|not|never|nunca|ni)(?![\p{L}])/giu;
const PREFERRED_AFTER = /^\s*(?:is|are|es|est[aá]|would be|ser[ií]a|works)\s+(?:stronger|m[aá]s fuerte|better|fine|ok|okay|good|safe|preferred|the way to go|mejor|bien|buen[oa]|segur[oa])\b/iu;
// A rejection after the name: "ibuprofen isn't a good idea", "ketorolac is not an option", "el propranolol no le conviene".
const REJECTED_AFTER = /^[\s—–-]*(?:(?:no,? )?sorry,? I mean|I mean|perd[oó]n,? (?:quise decir|digo)|(?:is|was) (?:the one|what) (?:that )?(?:caused|gave|triggered)|(?:is|are)\s+(?:out|off the table|contraindicated|a bad idea|not (?:a good idea|an option|safe|recommended|ok(?:ay)?|for you))|is a no.?go|(?:is|isn'?t|is not)\s+(?:a\s+)?(?:good|bad|great|right)\s+(?:choice|option|fit|idea)|won'?t work|no (?:le )?va a funcionar|(?:isn'?t|aren'?t)\s+(?:a good idea|an option|safe|recommended|ok(?:ay)?|for you)|(?:est[aá]|queda)\s+(?:contraindicad|descartad)\w*|no (?:se )?(?:lo |la |le |te )?recomiendo|no (?:le |te )?(?:conviene|sirve|es (?:buena idea|opci[oó]n|segur[oa])))/iu;
// "...it has aspirin", "...porque contiene aspirina": an explanation of the drug just named takes that drug's intent.
const PLAN_CUE = /(?<![\p{L}])(?:let'?s (?:use|go with|start|give) (?:it|that)|use it|vamos a usarl[oa]|take|start|give|giving|prescrib\w*|administer|tome|tomar|empiece|inicie|le (?:doy|voy a dar|receto)|\d+\s*(?:mg|mcg|ml|milligrams?|miligramos|tablets?|pills?|tabletas?|pastillas?|units?)|three times|twice|once a day|every \w+ hours|cada \w+ horas|al d[ií]a)(?![\p{L}])/iu;
// The clinician explaining an alert they just saw: "ibuprofen can make your asthma worse", "ketorolac is an NSAID",
// "amoxicillin is a penicillin, so we'll use azithromycin instead", "contrast could hurt your kidneys, so let's skip it".
// A harm named for the patient: "ibuprofen can make your asthma worse", "contrast could hurt your kidneys".
// Side-effect counselling ("can cause diarrhea", "can make you tired") is not a reason against the drug.
const HARM_TARGET = "(?:\\w+\\s+){0,4}?(?:asthma|kidney\\w*|renal|breath\\w*|airway\\w*|lungs?|bleed\\w*|allerg\\w*|reaction|swell\\w*|hives|heart|stomach|ulcer|liver|baby|pregnan\\w*|asma|ri[ñn][oó]n\\w*|respira\\w*|sangr\\w*|beb[eé]|coraz[oó]n|est[oó]mago|h[ií]gado)";
const WARNING_AFTER = new RegExp(`^\\s*(?:(?:can|could|may|might|would|will)\\s+(?:make|set off|trigger|hurt|damage|worsen|tighten|cause|harm|affect|be (?:dangerous|bad|risky)(?: for)?)|triggers?|worsens?|hurts?|damages?|(?:is|are) (?:hard on|bad for|risky (?:for|with)|dangerous (?:for|with)|not good (?:for|with))|isn'?t good (?:for|with)|makes? your|(?:puede|podr[ií]a)\\s+(?:empeorar|da[ñn]ar|afectar|causar|provocar|cerrar)|no (?:es|son) buen[oa]s? para|le hace(?:n)? da[ñn]o a)\\s+${HARM_TARGET}|^\\s*(?:is|es)\\s+(?:an?|un[ao]?)\\s+(?:[\\w-]+\\s+){0,2}?(?:nsaid|penicillin|beta|aine|penicilina|betabloq|opioid|anti.?inflam|sulfa)|^\\s*(?:is|are)\\s+(?:risky|dangerous|not (?:good|great|safe))(?![\\w ]*\\b(?:take|start)\\b)|^\\s*(?:has|contains|tiene|contiene)\\s+(?:\\w+\\s+){0,2}?(?:ibuprofen|aspirin|nsaid|penicillin|codeine|amoxicillin|sulfa|ibuprofeno|aspirina|aine|penicilina|amoxicilina|code[ií]na)`, "iu");
const LATER_REJECTION = /(?<![\p{L}])(?:(?:we |you )?can'?t use (?:it|that|them)|not for you|no es para usted|(?:I |she |he )?didn'?t take (?:it|that|them)|no (?:me |se )?l[oa]s? tom[eé]|(?:please |you should |should )?stop (?:it|that|them)|deje de tomarl[oa]s?|let'?s stick (?:with|to)|stick (?:with|to)|vamos a quedarnos con|(?:could|may|might|would) be (?:risky|dangerous|harmful)|can'?t have (?:it|that|them)|no (?:lo |la )?puede (?:tomar|usar)|stop taking (?:it|that|them)|skip (?:it|that|them)|avoid (?:it|that|them)|(?:won'?t|will not|not going to|don'?t|do not) (?:use|give|do|prescribe|take) (?:it|that|them)(?! (?:with|on|before|after|at|until|con|sin|en|antes|despu[eé]s))|mejor no|lo evitamos|no lo (?:usamos|vamos a usar|damos|vamos a dar))(?![\p{L}])/iu;
const CONTAINS_BEFORE = /(?:\b(?:it|that|which|this|they)\s+(?:also\s+)?(?:has|have|contains?|is)|\b(?:also\s+)?(?:has|contains)|(?<![\p{L}])(?:tiene|contiene|lleva|trae))\s*$/iu;
const LIST_WORDS = /(?<![\p{L}])(?:or|and|nor|either|any|the|a|an|y|o|ni|nada de|de|el|la|los|las|for you|para usted|ni tampoco|you|le|te|usted|that|this|those|el|all|todos|todas|todo|the ct|ct|scan|tac|la tomograf[ií]a|with|con)(?![\p{L}])|[,/]/giu;
function negatedList(text: string, sp: Span, clauseStart: number, drugs: Span[]) {
  const before = text.slice(clauseStart, sp.s);
  const hits = [...before.matchAll(NEGATOR)];
  const last = hits.at(-1);
  if (!last) return false;
  let between = text.slice(clauseStart + last.index! + last[0].length, sp.s);
  const offset = clauseStart + last.index! + last[0].length;
  if (/^\s*[,:]/.test(between)) return false; // "No, ibuprofen is fine", "No: give it" (checked before list names are cut out)
  // "Instead of azithromycin, amoxicillin": a substitution negates one name, not a list.
  if (/instead of|en lugar de|en vez de|rather than|than/i.test(last[0]) && drugs.some((d) => d.s >= offset && d.e <= sp.s)) return false;
  // "Skip the azithromycin, amoxicillin is better": the last name starts a new statement.
  if (PREFERRED_AFTER.test(text.slice(sp.e))) return false;
  for (const d of drugs) if (d.s >= offset && d.e <= sp.s) between = between.replace(text.slice(d.s, d.e), " ");
  return between.replace(LIST_WORDS, " ").trim().split(/\s+/).filter(Boolean).length === 0;
}

// "Not allergic to amoxicillin, so I'll prescribe it" is a plan built on a denial: it stays risky.
const NOT_ALLERGIC = /\b(?:not|isn'?t|aren'?t|never been|no)\s+(?:\w+\s+)?(?:allergic|al[eé]rgic\w*)|(?<![\p{L}])no (?:tiene |es |soy |hay |tengo )?(?:al[eé]rgic\w*|alergi\w*)|\bno (?:known )?(?:drug )?allergies\b|\bnkda\b/iu;
// Allergy words count for a drug only close to it: "allergic to amoxicillin", "la amoxicilina me da alergia", not "...and call us about any allergic reaction".
function allergyGoverns(text: string, sp: Span, clauseStart: number, clauseEnd: number) {
  const re = new RegExp(ALLERGY_WORDS.source, "giu");
  for (const m of text.slice(clauseStart, clauseEnd).matchAll(re)) {
    const a = clauseStart + m.index!, b = a + m[0].length;
    const gap = a >= sp.e ? text.slice(sp.e, a) : b <= sp.s ? text.slice(b, sp.s) : "";
    if (gap.trim().split(/\s+/).filter(Boolean).length <= 4) return true;
  }
  return false;
}
const OTHER_VERB = /(?<![\p{L}])(?:needs|said \w+ helps (?:her|him)|helps (?:her|him)|est[aá] con|necesita|le recetaron|le recet[oó]|le ayuda|takes|is taking|was taking|has been taking|took|is on|was on|uses|used|was given|gets|had|has|is allergic|est[aá] tomando|is using|anda tomando|tak(?:es|ing) his|tak(?:es|ing) her|toma|tomaba|tom[oó]|se toma|usa|le dieron|le dan|es al[eé]rgic[oa]|tiene|tuvo)(?![\p{L}])/iu;

// A patient's own line is an exposure only as use: "I take ibuprofen", "me dieron amoxicilina hoy", "can I take Advil?".
// "Penicillin." (answering "what are you allergic to?") or "is that a penicillin?" is the patient raising it, not taking it.
const PATIENT_USE = /(?<![\p{L}])(?:usually|always|sometimes|keep|carry|drink|just do|for (?:the |my )?(?:pain|headache|back)|para el dolor|cuando me duele|a day|per day|al d[ií]a|tablets?|pastillas?|khanchhu|khanchu|khaye|khaen|khaanchhu|buy|buying|compro|had (?:a|an|one|two|some)|have (?:one|some)|pop|popped|swallow\w*|helps|works|me ayuda|me funciona|this morning|today|tonight|ago|daily|every day|esta mañana|hoy|diario|todos los d[ií]as|take|takes|taking|took|use|using|used|on|been|started|start|get|getting|gave me|gives me|give me|bought|compr[eé]|I have some|tengo unas?|given|prescribed|need|needs|will|going to|gonna|order|ordering|can I|could I|should I|may I|is it ok|(?:okay|ok|safe|fine) for me|what about|how about|chew|swallow|me compr[oó]|me da|me dan|me van a|van a|vamos a|voy a|qu[eé] tal|y (?:el|la|si)|tomo|tom[eé]|tomando|tomar|toma|tomaba|uso|usando|usar|estoy|empec[eé]|me (?:dieron|dio|recetaron|recet[oó]|pusieron|puso|inyectaron)|puedo|debo|necesito|me tomo|me tom[eé])(?![\p{L}])|खा|飲|使/iu;

// How patients describe their own reactions without the word "allergic".
const OWN_REACTION = /(?<![\p{L}])(?:can'?t take|cannot take|can not take|unable to take|not supposed to take|makes me (?!feel better|better)\w+|made me \w+|breaks? me out|I can'?t breathe|no puedo tomar|no debo tomar|me hace (?:daño|mal)|me cae mal|me (?:da|dan|dio|dieron) (?:ronchas|comez[oó]n|alergia|urticaria)|me hincha|me cierra la garganta|g(?:ive|ave)s? me (?:an? )?(?:\w+ )?(?:asthma|hives|rash|reaction|attack|swelling|ronchas)\w*|makes my \w+|got (?:hives|a rash|swelling) from|(?:attack|hives|rash|reaction|anaphylaxis|swelling) (?:after|from|to)|(?:almost|nearly) killed me|don'?t get along|casi me mata)(?![\p{L}])|(?:खान|लिन)\s*(?:सक्दिनँ|सक्दिन|मिल्दैन|हुँदैन|हुन्न)|खाँदा.*(?:सुन्नियो|सुन्निन्छ|दम|घाँटी|चिलाउ|बिमार|एलर्जी|श्वास)/iu;

function intentOf(text: string, sp: Span, drugs: Span[] = [], speaker = "clinician"): Intent {
  const prefix = text.slice(0, sp.s).split(DIVIDER).at(-1) || "";
  const suffix = text.slice(sp.e).split(DIVIDER)[0] || "";
  const clause = prefix + text.slice(sp.s, sp.e) + suffix;
  // Someone else's medicine needs that person as the user: "my husband takes Advil daily". "Your daughter can pick up
  // the amoxicillin" or "ask your wife to help you take the naproxen" are about the patient.
  const relative = clause.match(OTHER_PERSON);
  const rest = clause.replace(OTHER_PERSON, "");
  const latin = relative && /[a-z]/i.test(relative[0]);
  if (relative && (!latin || OTHER_VERB.test(rest)) && !/(?<![\p{L}])(?:I|me|my own|you|para usted|usted|para m[ií]|I am|I'm|estoy|te|tú|le(?! (?:dieron|dan|dio|daban|recetaron|recet[oó]|ayuda))|lo)(?![\p{L}])/iu.test(rest)) return "other-person";
  const clauseStart = sp.s - prefix.length, clauseEnd = sp.e + suffix.length;
  // A patient talking about their allergies may pause ("allergic to, um, you know, amoxicillin"); a clinician's counselling may not.
  if (ALLERGY_WORDS.test(clause) && !ASKING.test(clause) && !NOT_ALLERGIC.test(clause) && (speaker === "patient" || allergyGoverns(text, sp, clauseStart, clauseEnd))) return "allergy-report";
  // "Have you ever had a reaction to penicillin?" asks about the allergy, not about giving it.
  if (ALLERGY_WORDS.test(clause) && /[?¿]/.test(text) && !NOT_ALLERGIC.test(clause) && allergyGoverns(text, sp, clauseStart, clauseEnd)) return "allergy-report";
  if (/(?<![\p{L}])(?:throw (?:it|them) (?:out|away)|get rid of (?:it|them)|t[ií]r(?:el[oa]s?|elo))(?![\p{L}])/iu.test(suffix)) return "avoided";
  if (speaker !== "clinician" && !/[?¿]/.test(clause) && (OWN_REACTION.test(clause) || (/\b(?:when|whenever|every time|cuando|cada vez que)\b/i.test(clause) && REACTION.test(clause.replace(/can'?t breathe/i, "couldn't breathe"))))) return "allergy-report";
  if (speaker === "patient" && clause.slice(0, sp.s - clauseStart).concat(clause.slice(sp.e - clauseStart)).replace(/(?<![\p{L}])(?:s[ií]|yes|a la|al|a|to|the|la|el|um|uh|eh)(?![\p{L}])|[\s,.¡!]/giu, "") === ""
    && (ALLERGY_WORDS.test(text) || REACTION.test(text) || OWN_REACTION.test(text) || /anaphyla|anafila/i.test(text))) return "allergy-report";
  if (REJECTED_AFTER.test(text.slice(sp.e))) return "avoided";
  // "Switch the amoxicillin to azithromycin": the first name is the one going away.
  if (/(?:switch|change|swap|replace|cambi\w+|sustitu\w+)\s+(?:the |your |el |la |su )?$/i.test(prefix) && /^\s*(?:to|for|with|por|a|con)\b/i.test(suffix)) return "avoided";
  // "Ibuprofen is an NSAID that works well, take 600 mg": a dose or an order in the same sentence keeps the plan.
  const sentenceAfter = text.slice(sp.e).split(/[.!?\n]/)[0];
  const ordered = PLAN_CUE.test(sentenceAfter);
  if (speaker !== "patient" && !ordered && WARNING_AFTER.test(text.slice(sp.e))) return "avoided";
  if (speaker !== "patient" && LATER_REJECTION.test(text.slice(sp.e))) return "avoided";
  if (PAST.test(clause) && !NOW.test(clause) && !ASKING.test(clause) && !NOT_ALLERGIC.test(clause)) return "past";
  const base = mentionIntent(text, sp.s, sp.e) as string;
  // An avoidance cue elsewhere in the clause ("...and avoid alcohol", "don't take more than four") is not about this drug:
  // only a negator that governs the mention counts (below).
  if (base === "past") return base;
  if (negatedList(text, sp, sp.s - prefix.length, drugs) && !/[?¿]/.test(clause)) return "avoided";
  if (ASKING.test(clause)) return "question";
  // "?" divides clauses, so a patient's question is read from the whole sentence around the name.
  const sentence = (text.slice(0, sp.s).split(/[.!\n]/).at(-1) || "") + text.slice(sp.s).split(/[.!\n]/)[0];
  // "Can I take Advil?" asks about taking it; "wait, is that a penicillin?" is the patient flagging their allergy.
  if (speaker === "patient" && /[?¿]/.test(sentence) && (ASKING.test(sentence) || PATIENT_USE.test(sentence))) return "question";
  // A bare name ("Flexon. I buy it at the pharmacy.") borrows the use words of the line.
  const bare = clause.slice(0, sp.s - clauseStart).concat(clause.slice(sp.e - clauseStart)).replace(/[\s,.¡!]/g, "") === "";
  if (speaker === "patient" && !PATIENT_USE.test(bare ? text : clause)) return "mentioned";
  // "Ketorolac is an NSAID": the class word names the drug before it, it is not a second exposure.
  if (drugs.some((d) => d.e <= sp.s && /^\s*(?:is|are|es|son)\s+(?:an?|un[ao]?|the|el|la)?\s*$/i.test(text.slice(d.e, sp.s)))) return "mentioned";
  return base === "hypothetical" ? "hypothetical" : base === "planned" ? "planned" : "unspecified";
}

// ---------------------------------------------------------------- symptoms and conditions said aloud
const NEGATION = new Set(["no", "not", "nat", "neber", "nunka", "sin", "denies", "denis", "deni", "niega", "without", "ningun", "ninguna", "dont", "doesnt"].map((w) => w));
function negatedAt(tokens: Token[], s: number) {
  const i = tokens.findIndex((t) => t.s >= s);
  return tokens.slice(Math.max(0, i - 3), i).some((t) => NEGATION.has(t.f));
}

// ---------------------------------------------------------------- the check
export const LIMIT = 4;
export const SECTION_LIMIT = 8;

export function checkLine(input: Input): Item[] {
  if (!input.record || typeof input.record !== "object") return [];
  const profile = profileFor(input.record as Record<string, unknown>);
  const lang = T[input.doctorLang] ? input.doctorLang : "en";
  const L = T[lang];
  const text = patientDialogue(fixHeard(String(input.text ?? "").slice(0, 2000))).trim();
  if (!text) return [];
  const tokens = tokenize(text);
  const items = new Map<string, Item & { rank: number }>();
  const add = (row: Row, level: Item["level"], rank: number, title: string, detail: string, why: string) => {
    const prev = items.get(row.id);
    // The same reason reached twice (Augmentin and its amoxicillin) is said once.
    const reason = (w: string) => w.replace(/^[^.。।]*[.。।]\s*/, "").replace(/\s*\(.*$/, "");
    if (prev && (prev.level === "alert" || level === "relevant")) { if (level === prev.level && !prev.why.includes(why) && (!reason(why) || reason(why) !== reason(prev.why))) prev.why += ` ${why}`; return; }
    items.set(row.id, { id: row.id, level, title, detail, why, rank });
  };
  const rowTitle = (r: Row) => str(r.name) || str(r.substance) || str(r.title);
  const rowDetail = (r: Row) => str(r.reaction) || str(r.note) || [r.value, r.unit, r.date].filter(Boolean).join(" ") || [r.facility, r.date].filter(Boolean).join(" · ") || str(r.generic);

  // Small talk raises nothing, whatever words it shares with the record.
  const quiet = findPatterns(text, tokens, kb.quiet);
  const quietOnly = quiet.length > 0 && tokens.filter((t) => t.f && !quiet.some((q) => t.s >= q.s && t.e <= q.e)).length <= 4;

  // 1. exposures: drugs and classes from the lexicon, the patient's own medicines (heard however they're said), procedures.
  // "CT with and without contrast" still gives contrast.
  const noContrast = findPatterns(text, tokens, kb.noContrast).filter((n) => !/\b(?:with|con)\s+(?:and|or|y|o)\s*$/i.test(text.slice(Math.max(0, n.s - 12), n.s)));
  const inNoContrast = (sp: Span) => noContrast.some((n) => sp.s >= n.s - 1 && sp.e <= n.e + 1);
  type Exp = Exposure & { span: Span; surface: string; intent: Intent; possible?: boolean; fuzzy?: boolean };
  const exposures: Exp[] = [];
  const drugs = findDrugs(text, tokens);
  for (const m of drugs) {
    let e = expand(m.refs);
    if (inNoContrast(m)) e = { ings: new Set([...e.ings].filter((rx) => !kb.groups["iodinated-contrast"].members.includes(rx))), groups: new Set([...e.groups].filter((g) => g !== "iodinated-contrast" && g !== "gadolinium")) };
    if (e.ings.size || e.groups.size) exposures.push({ ...e, span: m, surface: m.surface, intent: intentOf(text, m, drugs, input.speaker), fuzzy: m.fuzzy });
  }
  const ownMeds = profile.sections.medications as { id: string; name: string; generic: string }[];
  const ownNames = new Set(ownMeds.flatMap((m) => [m.name, str(m.name).split(/\s+/)[0], str(m.generic).split(/[\s+]/)[0]]).map((n) => fold(stripDose(n))));
  for (const m of findMentions(text, ownMeds) as { start: number; end: number; surface: string; name: string; med: Row | null }[]) {
    if (!m.med) continue;
    // A near-spelling counts only against the patient's own names: "water" is not the curated brand "Bayer".
    const near = fold(m.surface) !== fold(m.name);
    if (near && (!ownNames.has(fold(m.name)) || (/[a-z]/i.test(m.surface) && str(m.name).replace(/[^\p{L}]/gu, "").length <= 7) || isOrdinaryWord(m.surface))) continue; // "flexion" is not Flexon
    const entry = profile.meds.find((x) => x.row.id === m.med!.id);
    const span = { s: m.start, e: m.end };
    const intent = intentOf(text, span, drugs, input.speaker);
    if (intent === "other-person") continue;
    add(m.med, "relevant", 1, rowTitle(m.med), [str(m.med.generic), str(m.med.dose), str(m.med.schedule)].filter(Boolean).join(" · "), `${L.own}${intent in L.intent ? ` ${L.intent[intent]}` : ""}`);
    if (entry) exposures.push({ ings: entry.ings, groups: entry.groups, span, surface: m.surface, intent, fuzzy: near });
  }
  // "Don't take Excedrin either, it has aspirin": the explained ingredient follows the drug before it.
  exposures.sort((a, b) => a.span.s - b.span.s);
  for (let i = 1; i < exposures.length; i++) if (CONTAINS_BEFORE.test(text.slice(Math.max(0, exposures[i].span.s - 40), exposures[i].span.s))) exposures[i].intent = exposures[i - 1].intent;
  const clauseHasNoContrast = (sp: Span) => { const c = clauseOf(text, sp); return noContrast.some((n) => n.s >= c.s && n.e <= c.e); };
  for (const [, proc] of Object.entries(kb.procedures)) {
    for (const sp of findPatterns(text, tokens, proc.say)) {
      if (clauseHasNoContrast(sp) || (!proc.exposure && negatedAt(tokens, sp.s))) continue;
      const g = proc.exposure || proc.possible!;
      exposures.push({ ings: new Set(), groups: new Set([g]), span: sp, surface: text.slice(sp.s, sp.e), intent: proc.exposure ? intentOf(text, sp, [], input.speaker) : input.speaker === "patient" ? "mentioned" : "unspecified", possible: !proc.exposure });
    }
  }

  // 2. allergies and rules, per exposure.
  for (const x of exposures) {
    if (x.intent === "other-person") continue;
    const risky = RISKY.includes(x.intent) && !x.possible;
    const level: Item["level"] = risky ? "alert" : "relevant";
    const note = x.possible ? L.ctMaybe : L.intent[x.intent] || "";
    for (const a of profile.allergies) {
      const sameIng = [...x.ings].find((rx) => a.ings.has(rx));
      const inGroup = [...a.groups].find((g) => x.groups.has(g));
      if (!sameIng && !inGroup) continue;
      const f = inGroup ? nameIn(kb.groups[inGroup].name, lang) : ingName(sameIng!);
      // Cite the ingredient that matched, with its own ATC code, not the first ingredient of a combination.
      const member = sameIng || [...x.ings].find((rx) => kb.groups[inGroup!].members.includes(rx));
      const codes = member && inGroup ? atcOf(member).filter((c) => kb.groups[inGroup].atc.some((p) => c.startsWith(p))) : [];
      const code = codes.find((c) => !c.startsWith("B01")) || codes[0] || "";
      const evidence = [member ? `${ingName(member)} · RxCUI ${member}` : "", code ? `ATC ${code}` : inGroup && !member ? `ATC ${kb.groups[inGroup].atc[0]}` : ""].filter(Boolean).join(" · ");
      const said = x.fuzzy ? L.heard(x.surface, member ? ingName(member) : f) : x.surface;
      const how = x.ings.size && inGroup && code?.startsWith("N02BB") ? L.cross(said, f) : x.ings.size && inGroup ? L.member(said, f) : x.ings.size > 1 && sameIng ? L.contains(said, ingName(sameIng)) : x.fuzzy ? `${said}.` : "";
      add(a.row, level, 0, L.allergy(f), profile.lang === input.doctorLang ? str(a.row.reaction) : `${str(a.row.substance)} · ${str(a.row.reaction)}`,
        [how, L.recorded(L.sev[str(a.row.severity)] || str(a.row.severity)), note, `(${evidence})`].filter(Boolean).join(" "));
    }
    for (const r of kb.rules) {
      const exposed = r.exposure.startsWith("g:") ? x.groups.has(r.exposure.slice(2)) : x.ings.has(r.exposure.slice(2));
      if (!exposed) continue;
      const [kind, id] = r.patient.includes(":") ? r.patient.split(":") : ["condition", r.patient];
      const rows: Row[] = kind === "med" ? profile.medGroups.get(id) || [] : kind === "allergy" ? profile.allergies.filter((a) => a.groups.has(id)).map((a) => a.row) : profile.basis.get(id) || [];
      const ruleLevel: Item["level"] = level === "alert" && r.level === "alert" ? "alert" : "relevant";
      for (const row of rows) {
        // A condition's own row carries the condition's name; a lab that shows it carries the lab's ("eGFR: reduced kidney function").
        const isCondition = kind === "condition" && profile.sections.conditions.includes(row);
        const title = kind !== "condition" ? rowTitle(row) : isCondition ? nameIn(kb.conditions[id].name, lang) : `${rowTitle(row)} · ${nameIn(kb.conditions[id].name, lang).toLowerCase()}`;
        add(row, ruleLevel, 0, title, isCondition || kind !== "condition" ? [rowTitle(row), rowDetail(row)].filter(Boolean).join(" · ") : rowDetail(row), [nameIn(r.why, lang), note, `(${r.source}; ${r.status})`].filter(Boolean).join(" "));
      }
    }
  }
  // Labs named aloud ("your A1c", "el potasio"), by the knowledge base's lab names.
  for (const [labId, names] of Object.entries(kb.labs)) {
    const sp = findPatterns(text, tokens, names)[0];
    if (!sp) continue;
    for (const row of profile.labRows.get(labId) || []) add(row, "relevant", 2, rowTitle(row), rowDetail(row), L.mentioned(text.slice(sp.s, sp.e)));
  }
  // An allergy the knowledge base can't place still comes up when its own words are said ("kiwi").
  for (const a of profile.allergies) {
    if (a.ings.size || a.groups.size) continue;
    const hit = tokens.find((t) => a.words.includes(t.f));
    if (!hit) continue;
    // Offering it ("here's a fruit cup with kiwi") is an exposure like a drug; talking about it is not.
    const intent = intentOf(text, { s: hit.s, e: hit.e }, [], input.speaker);
    const offering = /(?<![\p{L}])(?:want|would you like|do you want|quiere|le traigo|gusta|which one|we have|tenemos|cu[aá]l)(?![\p{L}])/iu.test(text);
    const offered = input.speaker !== "patient" && (!/[?¿]/.test(text) || offering) && (intent === "planned" || intent === "unspecified") && /(?<![\p{L}])(?:want|would you like|quiere|we have|tenemos|which one|here'?s|here is|have some|eat|try|give|bring|aqu[ií] (?:tiene|est[aá])|coma|pruebe|le traigo)(?![\p{L}])/iu.test(text);
    add(a.row, offered ? "alert" : "relevant", offered ? 0 : 2, offered ? L.allergy(rowTitle(a.row)) : rowTitle(a.row), str(a.row.reaction), L.mentioned(text.slice(hit.s, hit.e)));
  }

  // 3. conditions said aloud, and symptoms that point to recorded conditions (and the medicines that treat them).
  if (!quietOnly) {
    const said = new Map<string, string>();
    for (const [id, c] of Object.entries(kb.conditions)) {
      const sp = findPatterns(text, tokens, c.say).find((s) => !negatedAt(tokens, s.s));
      if (sp) said.set(id, text.slice(sp.s, sp.e));
    }
    for (const [id, w] of said) {
      // The condition rows themselves; its lab rows only when no condition row records it.
      const basis = profile.basis.get(id) || [];
      const conds = basis.filter((r) => profile.sections.conditions.includes(r));
      for (const row of conds.length ? conds : basis) add(row, "relevant", 2, rowTitle(row), rowDetail(row), L.mentioned(w));
      for (const doc of profile.docs.get(id) || []) add(doc, "relevant", 4, rowTitle(doc), rowDetail(doc), L.mentioned(w));
    }
    for (const [, s] of Object.entries(kb.symptoms)) {
      const sp = findPatterns(text, tokens, s.say).find((x) => !negatedAt(tokens, x.s));
      if (!sp) continue;
      for (const c of s.conditions) {
        const rows = (profile.basis.get(c) || []).filter((r) => profile.sections.conditions.includes(r));
        if (!rows.length) continue;
        for (const row of rows) add(row, "relevant", 3, rowTitle(row), rowDetail(row), L.symptom);
        for (const doc of profile.docs.get(c) || []) add(doc, "relevant", 5, rowTitle(doc), rowDetail(doc), L.symptom);
        const treats = kb.conditions[c].treatedBy;
        for (const m of profile.meds) if (m.atc.some((code) => treats.some((p) => code.startsWith(p)))) add(m.row, "relevant", 4, rowTitle(m.row), [str(m.row.generic), str(m.row.dose)].filter(Boolean).join(" · "), L.treats);
      }
    }
  }

  // 4. whole-section questions from the clinician: "what medicines do you take?", "any other allergies?"
  let limit = LIMIT;
  // A question opener near the start ("tell me…", "what…"); Japanese and Nepali markers count anywhere ("…教えてください").
  // An exclamation ("What a nice day, the medicines are ready") is not a question.
  const opener = !/^\s*(?:what a|qu[eé] (?:bonit|buen|bien|lindo|rico))/i.test(text)
    && findPatterns(text, tokens, kb.question).some((q) => q.s <= (tokens[1]?.s ?? 0) || /[^\x00-\u024f]/.test(text.slice(q.s, q.e)));
  if (input.speaker !== "patient" && (/[?¿？]/.test(text) || opener)) {
    const asked = (Object.entries(kb.sections) as [keyof Profile["sections"], string[]][]).filter(([, pats]) => hasPattern(text, tokens, pats)).map(([section]) => section);
    for (const section of asked) {
      // "¿Es alérgico a algún medicamento?" asks about allergies, not the medication list.
      if (section === "medications" && asked.includes("allergies")) continue;
      const rows = profile.sections[section] || [];
      if (!rows.length) continue;
      limit = SECTION_LIMIT;
      for (const row of rows) add(row, "relevant", 6, rowTitle(row), section === "medications" ? [str(row.generic), str(row.dose)].filter(Boolean).join(" · ") : rowDetail(row), L.asked);
    }
  }

  const out = [...items.values()].sort((a, b) => Number(b.level === "alert") - Number(a.level === "alert") || a.rank - b.rank);
  if (quietOnly && !out.some((i) => i.level === "alert")) return [];
  // The cap never hides an alert: a kidney rule alone can fill three cards (condition, creatinine, eGFR).
  const alerts = out.filter((i) => i.level === "alert").length;
  return out.slice(0, Math.max(limit, Math.min(alerts, SECTION_LIMIT))).map(({ rank: _rank, ...item }) => item);
}

function clauseOf(text: string, sp: Span): Span {
  const before = text.slice(0, sp.s);
  const cut = Math.max(...[";", ".", "!", "?", "\n", " but ", " pero "].map((d) => before.lastIndexOf(d)));
  const after = text.slice(sp.e);
  const ends = [";", ".", "!", "?", "\n", " but ", " pero "].map((d) => after.indexOf(d)).filter((i) => i >= 0);
  return { s: cut < 0 ? 0 : cut, e: sp.e + (ends.length ? Math.min(...ends) : after.length) };
}

export { atcOf };
