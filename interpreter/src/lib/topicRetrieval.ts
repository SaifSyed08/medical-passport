import model from "../../knowledge/medline-topic-vectors.json" with { type: "json" };
import { definitions } from "./topicAnchors.ts";
import { denseVector, denseScore } from "./denseRetrieval.ts";
import type { ContextResult } from "./api.ts";

// Shared topic coordinates come from NLM's explicit English/Spanish topic mappings.
// The projection weights are fitted once at development time (build-topic-embeddings.py).
const projection: Readonly<Record<string, readonly number[]>> = model.vectors;
type Vector = Map<number, number>;

function encode(sentence: string): Vector {
  const words = sentence.slice(0, 2000).normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z0-9]+/g) || [];
  const features = new Set<string>();
  for (let i = 0; i < words.length; i++) {
    for (let n = 1; n <= 3 && i + n <= words.length; n++) {
      features.add(words.slice(i, i + n).join(" "));
    }
  }
  const v: Vector = new Map();
  for (const word of features) {
    if (!Object.hasOwn(projection, word)) continue;
    const coordinates = projection[word];
    for (let i = 0; i < coordinates.length; i += 2) {
      const axis = coordinates[i];
      v.set(axis, (v.get(axis) || 0) + coordinates[i + 1]);
    }
  }
  const length = Math.sqrt([...v.values()].reduce((total, value) => total + value * value, 0));
  for (const [axis, value] of v) v.set(axis, value / length);
  return v;
}

function similarity(a: Vector, b: Vector) {
  let score = 0;
  for (const [axis, weight] of a) score += weight * (b.get(axis) || 0);
  return score;
}

// The browser reuses its record objects. A changed title forces a fresh vector even
// when an editor modifies the same row object in place. Dropping the row releases the cache.
const cached = new WeakMap<object, { title: string; vector: Vector; dense: Float32Array | null }>();

function embedRow(row: object, title: string) {
  let entry = cached.get(row);
  if (!entry || entry.title !== title) {
    entry = { title, vector: encode(title), dense: denseVector(title) };
    cached.set(row, entry);
  }
  return entry;
}

type Candidate = { item: ContextResult["items"][number]; score: number };

/** Rank existing condition, lab and document titles. Only the record supplies display facts. */
export function semanticHistory(record: object, text: string, doctorLang: string, mode: "topic" | "dense" | "combined" = "combined", only: readonly string[] = ["conditions", "labs", "documents"]): ContextResult["items"] {
  const query = encode(text);
  const denseQuery = mode === "topic" ? null : denseVector(text);
  if (query.size === 0 && !denseQuery) return [];
  const candidates: Candidate[] = [];
  const sections = record as Record<string, unknown>;
  for (const section of only) {
    const rows = sections[section];
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      if (!row || typeof row.id !== "string") continue;
      const title = section === "documents" ? row.title : row.name;
      if (typeof title !== "string" || !title.trim()) continue;
      const vector = embedRow(row, title);
      const topic = similarity(query, vector.vector);
      const titleScore = denseScore(denseQuery, vector.dense);
      let dense = titleScore;
      if (titleScore >= 0.28) {
        for (const description of definitions(title)) {
          dense = Math.max(dense, 0.75 * denseScore(denseQuery, description) + 0.25 * titleScore);
        }
      }
      const score = mode === "dense" ? dense : Math.max(topic, topic >= 0.13 ? dense : 0);
      if (score < 0.55) continue;
      const detail = section === "labs" ? [row.value, row.unit, row.date].filter(Boolean).join(" · ") :
        section === "documents" ? [row.facility, row.date].filter(Boolean).join(" · ") : row.note;
      candidates.push({ score, item: {
        id: row.id, level: "relevant", title, detail: typeof detail === "string" ? detail : "",
        why: doctorLang === "es" ? "Tema relacionado del expediente · MedlinePlus.gov" : "Related topic in the patient’s record · MedlinePlus.gov",
      } });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  // Similar siblings (e.g. two forms of diabetes) should not select a subtype by chance.
  if (!candidates.length || candidates[0].score < 0.64) return [];
  if (candidates.length > 1 && candidates[0].score - candidates[1].score < 0.08) return [];
  return candidates.slice(0, 1).map(match => match.item);
}
