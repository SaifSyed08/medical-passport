// Past conversations, kept on this phone only (localStorage). The conversation screen saves one as soon as a line
// has been translated and keeps it up to date; the Interpret screen lists them. Reads and writes never throw.
import type { Speaker } from "../lib/types";
import { embedded, notifyHost } from "../lib/host";

export type PastLine = { speaker: Speaker | null; original: string; translation: string; lang: string; listenerLang: string };
export type PastConversation = {
  id: string;
  personaId: string;
  /** When the first line was said. */
  at: number;
  /** A short topic, per language where we could name it ("Chest Pain" / "Dolor de pecho"); `text` is the fallback. */
  title: { en?: string; es?: string; text?: string };
  starred: boolean;
  lines: PastLine[];
};

const KEY = "ti.tandem.history.v1";
const MAX = 40;

function readAll(): PastConversation[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function writeAll(all: PastConversation[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all.slice(0, MAX)));
  } catch {
    /* storage unavailable */
  }
}

/** This patient's conversations, newest first. */
export const loadHistory = (personaId: string) => readAll().filter((c) => c.personaId === personaId).sort((a, b) => b.at - a.at);

/** Add or update one (keeps its star). */
export function saveConversation(c: Omit<PastConversation, "starred">) {
  // Inside the phone app the conversation goes to the app (it keeps it in memory, never on disk), not this page.
  if (embedded()) return notifyHost({ type: "tessera:conversation", conversation: { ...c, starred: false } });
  const all = readAll();
  const old = all.find((x) => x.id === c.id);
  writeAll([{ ...c, starred: old?.starred ?? false }, ...all.filter((x) => x.id !== c.id)]);
}

export function setStarred(id: string, starred: boolean) {
  writeAll(readAll().map((c) => (c.id === id ? { ...c, starred } : c)));
}

/** The title in a language, falling back to whatever we have. */
export const titleIn = (c: Pick<PastConversation, "title">, lang: string) =>
  (c.title as Record<string, string | undefined>)[lang] || c.title.text || c.title.en || c.title.es || "";

// What a visit is about, from the words people used. English and Spanish cover every demo pair (each has one side
// in one of them); the first match in the patient's first line wins, then the rest of the conversation.
const TOPICS: { re: RegExp; en: string; es: string }[] = [
  { re: /\blower back\b|\bespalda baja\b|\blumbar/i, en: "Lower Back Pain", es: "Dolor lumbar" },
  { re: /\bchest\b|\bpecho\b/i, en: "Chest Pain", es: "Dolor de pecho" },
  { re: /\bback (pain|hurts)|\bmy back\b|\bespalda\b/i, en: "Back Pain", es: "Dolor de espalda" },
  { re: /\bankle\b|\btobillo\b/i, en: "Ankle Sprain", es: "Esguince de tobillo" },
  { re: /\bsprain|\btwisted\b|\besguince|\btorc[ií]/i, en: "Sprain", es: "Esguince" },
  { re: /\bthrow(ing)? up\b|\bvomit|\bv[oó]mit|\bnause|\bn[aá]usea/i, en: "Vomiting", es: "Vómitos" },
  { re: /\bheadache|\bhead hurts|\bcabeza\b|\bmigra/i, en: "Headache", es: "Dolor de cabeza" },
  { re: /\bstomach|\bbelly\b|\babdom|\best[oó]mago|\bbarriga|\bpanza/i, en: "Stomach Pain", es: "Dolor de estómago" },
  { re: /\bbreath|\bwheez|\basthma|\brespir|\basma\b/i, en: "Trouble Breathing", es: "Dificultad para respirar" },
  { re: /\bfever\b|\bfiebre\b|\bcalentura/i, en: "Fever", es: "Fiebre" },
  { re: /\bcough|\btos\b/i, en: "Cough", es: "Tos" },
  { re: /\bdizz|\bmare(o|ad)/i, en: "Dizziness", es: "Mareo" },
  { re: /\brash\b|\bitch|\bhives\b|\bsarpullido|\bcomez[oó]n|\burticaria/i, en: "Skin Rash", es: "Sarpullido" },
  { re: /\bsugar\b|\bglucose|\binsulin|\bdiabet|\baz[uú]car|\bglucosa|\binsulina/i, en: "Blood Sugar", es: "Azúcar en la sangre" },
];

/** A short topic for a conversation from its lines (no API call). */
export function topicOf(lines: PastLine[], fallback = ""): PastConversation["title"] {
  const ordered = [...lines.filter((l) => l.speaker === "patient").slice(0, 1), ...lines];
  for (const l of ordered) {
    for (const t of TOPICS) if (t.re.test(`${l.original} ${l.translation}`)) return { en: t.en, es: t.es };
  }
  // Nothing we know: the first few words of the first line, in the patient's words.
  const first = ordered[0];
  const words = (first ? first.original : fallback).replace(/[¿¡"“”]/g, "").split(/\s+/).filter(Boolean);
  const text = words.slice(0, 4).join(" ").replace(/[.,;:!?。、]+$/u, "");
  return { text: text ? text[0].toUpperCase() + text.slice(1) + (words.length > 4 ? "…" : "") : fallback };
}

/** A date the way each side writes it: 11.12.26 (month first in English, day first elsewhere). */
export function shortDate(at: number, lang: string) {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, "0");
  const [a, b] = lang === "en" ? [d.getMonth() + 1, d.getDate()] : [d.getDate(), d.getMonth() + 1];
  return `${p(a)}.${p(b)}.${p(d.getFullYear() % 100)}`;
}
