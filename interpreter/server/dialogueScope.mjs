// Remove clauses that explicitly assign a medication or condition to someone else.
// A relative who administers or reports the patient's treatment is a different case.
const relative = /\b(?:(?:my|your|his|her|our|the patient's)\s+(?:mother|father|mom|mum|dad|sister|brother|wife|husband|partner|son|daughter|grandmother|grandfather|cousin|aunt|uncle|neighbou?r|friend)|(?:mi|tu|su|nuestra?|el|la)\s+(?:madre|padre|mam[aá]|pap[aá]|hermana|hermano|esposa|esposo|pareja|hija|hijo|abuela|abuelo|prim[oa]|t[ií][oa]|vecin[oa]|amig[oa]))\b/iu;
const ownsHistory = /^(?:'s\s+(?:prescription|medicine|medication|allergy)|\s+(?:(?:also|usually|currently|previously|también|antes)\s+)*(?:takes?|took|uses?|used|has|had|is allergic|was prescribed|is on|is taking|started|stopped|was taking|tiene|ten[ií]a|tomaba|tom[oó]|toma|usa|usaba|padece|es al[eé]rgic[oa]))\b/iu;
const jointOrPatient = /\b(?:me|for me|for you|my own|the patient|el paciente|la paciente|para m[ií]|para usted|ambos|both of us)\b/i;
const clauseBoundary = /(?:[;!?.](?!\d)|\n|\b(?:but|whereas|pero|mientras que)\b|,?\s+\b(?:and|y)\b(?=\s+(?:I|we|you|yo|usted|me|voy|tomo|my|mi|the patient|el paciente|la paciente)\b)|,(?=\s*(?:I|we|you|yo|usted|me|voy|tomo)\b))/iu;

export function patientDialogue(text) {
  const original = String(text || "");
  const clauses = original.replaceAll("’", "'").split(clauseBoundary);
  const kept = clauses.filter(clause => {
    const who = relative.exec(clause);
    if (!who || jointOrPatient.test(clause.slice(0, who.index) + clause.slice(who.index + who[0].length))) return true;
    if (/\b(?:for|para)\s*$/iu.test(clause.slice(0, who.index))) return false;
    return !ownsHistory.test(clause.slice(who.index + who[0].length));
  });
  return kept.length === clauses.length ? original : kept.map(part => part.trim()).filter(Boolean).join("; ");
}
