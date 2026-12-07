import data from "../../knowledge/topic-anchors.json" with {type:"json"};
import { decodeInt8 } from "./denseRetrieval.ts";

const aliases: Readonly<Record<string,number>> = data.aliases;
const vectors: Readonly<Record<string,string[]>> = data.vectors;
const cache = new Map<number, Float32Array[]>();

export function topicFor(title: string) {
  const key = title.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  return Object.hasOwn(aliases,key) ? aliases[key] : undefined;
}

export function definitions(title: string) {
  const topic = topicFor(title);
  if (topic === undefined) return [];
  let result = cache.get(topic);
  if (result) return result;
  result = (vectors[topic] || []).map(encoded => {
    const ints = decodeInt8(encoded,96);
    const norm = Math.sqrt(ints.reduce((sum,v)=>sum+v*v,0)) || 1;
    return Float32Array.from(ints, v=>v/norm);
  });
  cache.set(topic,result);
  return result;
}
