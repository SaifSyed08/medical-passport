// Classify explicit cues within one mention's clause. Multiple or mixed cues stay unspecified.
const cues = [
  ["avoided", /\b(?:avoid(?:ing|ed)?|will not (?:give|start|prescribe|use)|won't (?:give|start|prescribe|use)|do not (?:give|start|prescribe|take|use)|don't (?:give|start|prescribe|take|use)|never take|evit(?:e|en|emos|ar|amos|aremos)|no (?:tome|tomar|dar|daremos|usar|usaremos|recetar|recetaremos))\b/i],
  ["past", /\b(?:previously took|used to take|took yesterday|tomaba|tom[eé] ayer|antes tomaba)\b/i],
  ["hypothetical", /\b(?:what if|might try|could try|podr[ií]amos probar|qu[eé] pasar[ií]a si)\b/i],
  ["planned", /\b(?:will prescribe|will start|voy a recetar|voy a indicar)\b/i],
];

export function mentionIntent(text, start, end) {
  const divider = /[;!\n]|[.](?!\d)|\b(?:but|pero|instead|en cambio)\b|\b(?:and|y)\b(?=\s+(?:prescribe|give|start|take|use|recetar|dar|usar|tomar|iniciar|empiece|empieza)\b)/i;
  const prefix = text.slice(0, start).split(divider).at(-1);
  const suffix = text.slice(end).split(divider)[0];
  const clause = prefix + text.slice(start, end) + suffix;
  if (/[?¿]/u.test(clause) && /\b(?:avoid|evitar|evite)\b/i.test(clause)) return "hypothetical";
  if (/\b(?:without|sin)\s*$/i.test(prefix)) return "avoided";
  // Negation governs a following prescribing verb in both languages. A question or
  // conditional still leaves the decision open.
  if (!/[?¿]/u.test(clause) && /\b(?:no\s+(?:(?:le|te|lo|la)\s+)?(?:voy|vamos|va)\s+a\s+(?:recetar|dar|usar|indicar)|(?:will not|won't|not going to)\s+(?:prescribe|give|start|use))\b/i.test(clause)) return "avoided";
  const hits = cues.filter(([, pattern]) => pattern.test(clause));
  return hits.length === 1 ? hits[0][0] : "unspecified";
}
