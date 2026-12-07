import { patientDialogue } from "../../server/dialogueScope.mjs";
import { topicFor } from "./topicAnchors.ts";
import type { ContextResult } from "./api.ts";
import { asset } from "./staticSite.ts";

export const encoderInstalled = import.meta.env?.VITE_PRIVATE_ENCODER === "installed";

let worker: Worker | undefined;
let ready = false;
let sequence = 0;
const calls = new Map<number, (id: string | null) => void>();

export function stopEncoder() {
  worker?.terminate();
  worker = undefined;
  ready = false;
  for (const finish of calls.values()) finish(null);
  calls.clear();
}

export function warmEncoder() {
  if (worker || !encoderInstalled || typeof Worker === "undefined") return;
  try {
    worker = new Worker(asset("encoder-worker.mjs"), { type: "module" });
    worker.onmessage = ({ data }) => {
      if (data.ready) ready = true;
      else calls.get(data.token)?.(data.id);
    };
    worker.onerror = stopEncoder;
  } catch { stopEncoder(); }
}

export async function refineContext(base: ContextResult, record: unknown, dialogue: string, lang: string): Promise<ContextResult> {
  if (!ready || !worker || base.items.length >= 3 || base.items.some(i => i.level === "alert") || !record || typeof record !== "object") return base;
  const text = patientDialogue(dialogue.slice(0, 2000));
  if (!text.trim()) return base;
  const rows: {id: string; title: string; detail: string}[] = [];
  const sections = record as Record<string, unknown>;
  for (const section of ["conditions", "labs", "documents"]) {
    const list = sections[section];
    if (!Array.isArray(list)) continue;
    for (const row of list) {
      const title = row?.title || row?.name;
      if (typeof row?.id !== "string" || typeof title !== "string") continue;
      rows.push({ id: row.id, title, detail: typeof row.note === "string" ? row.note : "" });
    }
  }
  if (!rows.length || rows.length > 100 || calls.size) return base;
  const token = ++sequence;
  const active = worker;
  const id = await new Promise<string | null>((resolve) => {
    const finish = (value: string | null) => {
      clearTimeout(timer);
      calls.delete(token);
      resolve(value);
    };
    const timer = setTimeout(() => { finish(null); stopEncoder(); }, 2500);
    calls.set(token, finish);
    try { active.postMessage({ token, rows: rows.map(({id,title}) => ({id,title,topic:topicFor(title)})), text }); }
    catch { finish(null); }
  });
  const row = rows.find(r => r.id === id);
  if (!row || base.items.some(i => i.id === row.id)) return base;
  const why = lang === "es" ? "Tema relacionado en el expediente · MiniLM local" : "Related topic in the record · local MiniLM";
  return { ...base, items: [...base.items, { ...row, level: "relevant", why }] };
}
