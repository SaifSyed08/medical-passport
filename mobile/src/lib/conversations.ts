// Past conversations for the Interpret screen. The embedded interpreter sends each one as it goes
// ({ type: "tessera:conversation" }, the shape of interpreter/src/tandem/history.ts); the app keeps them in memory
// only, like the rest of the patient's data, so they're gone when the app closes or the patient signs out.
import { useEffect, useState } from "react";

export type PastLine = { speaker: "patient" | "clinician" | null; original: string; translation: string; lang: string; listenerLang: string };
export type PastConversation = {
  id: string;
  at: number;
  title: { en?: string; es?: string; text?: string };
  starred: boolean;
  lines: PastLine[];
};

let all: PastConversation[] = [];
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());

/** Add or update one (keeps its star). */
export function saveConversation(c: PastConversation) {
  if (!c?.id || !Array.isArray(c.lines)) return;
  const old = all.find(x => x.id === c.id);
  all = [{ ...c, starred: old?.starred ?? false }, ...all.filter(x => x.id !== c.id)].slice(0, 40);
  changed();
}

export function setStarred(id: string, starred: boolean) {
  all = all.map(c => (c.id === id ? { ...c, starred } : c));
  changed();
}

export function clearConversations() {
  all = [];
  changed();
}

export function useConversations() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force(n => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return [...all].sort((a, b) => b.at - a.at);
}

/** The title in a language, falling back to whatever there is. */
export const titleIn = (c: Pick<PastConversation, "title">, lang: string) =>
  (c.title as Record<string, string | undefined>)[lang] || c.title.text || c.title.en || c.title.es || "";
