// Classify explicit cues within one mention's clause. Multiple or mixed cues stay unspecified.
const cues = [
  ["avoided", /\b(?:avoid|do not take|don't take|never take|evite|evitar|no tome|no tomar)\b/i],
  ["past", /\b(?:previously took|used to take|took yesterday|tomaba|tom[eé] ayer|antes tomaba)\b/i],
  ["hypothetical", /\b(?:what if|might try|could try|podr[ií]amos probar|qu[eé] pasar[ií]a si)\b/i],
  ["planned", /\b(?:will prescribe|will start|voy a recetar|voy a indicar)\b/i],
];

export function mentionIntent(text, start, end) {
  const divider = /[.;!?\n]|\b(?:but|pero|instead|en cambio)\b/i;
  const prefix = text.slice(0, start).split(divider).at(-1);
  const suffix = text.slice(end).split(divider)[0];
  const clause = prefix + text.slice(start, end) + suffix;
  const hits = cues.filter(([, pattern]) => pattern.test(clause));
  return hits.length === 1 ? hits[0][0] : "unspecified";
}
