// Favourites and "shared with a doctor" marks on documents (All Documents' ⋯ menu, Saif's DocsData useIdSet).
// Just marks on this phone, in memory like the rest of the patient's data: marking a document as shared doesn't send
// it anywhere (records are only shared through an approved full-record request).
import { useEffect, useState } from "react";

const sets = { fav: new Set<string>(), shared: new Set<string>() };
const listeners = new Set<() => void>();

export type Mark = keyof typeof sets;

export function toggleMark(mark: Mark, id: string) {
  const s = sets[mark];
  if (s.has(id)) s.delete(id);
  else s.add(id);
  listeners.forEach(l => l());
}

export function clearMarks() {
  sets.fav.clear();
  sets.shared.clear();
  listeners.forEach(l => l());
}

export function useMarks() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force(n => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return { fav: sets.fav, shared: sets.shared };
}
