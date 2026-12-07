import model from "../../knowledge/distilled-terms.json" with { type: "json" };

// Quantized projection of multilingual MiniLM features. Works in browsers and in
// Apple's JavaScriptCore, which has typed arrays but no browser base64 API.
const positions = new Map(model.terms.map((term, index) => [term, index]));
const stop = new Set("the a an is was were be been i my me your our you he she we they their and or of for with to at are do does did have has had can could would should en el la los las un una de del es son era por para con mi mis su sus yo me se que y o como sido ha han".split(" "));
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
let matrix: Int8Array | undefined;

export function decodeInt8(base64: string, length: number) {
  const inverse = new Uint8Array(128);
  for (let i = 0; i < alphabet.length; i++) inverse[alphabet.charCodeAt(i)] = i;
  const bytes = new Int8Array(length);
  let offset = 0;
  for (let i = 0; i < base64.length; i += 4) {
    const n = (inverse[base64.charCodeAt(i)] << 18) | (inverse[base64.charCodeAt(i+1)] << 12)
      | (inverse[base64.charCodeAt(i+2)] << 6) | inverse[base64.charCodeAt(i+3)];
    bytes[offset++] = n >> 16;
    if (offset < bytes.length) bytes[offset++] = n >> 8;
    if (offset < bytes.length) bytes[offset++] = n;
  }
  return bytes;
}

function weights() {
  matrix ??= decodeInt8(model.values, model.terms.length * model.dimension);
  return matrix;
}

export function denseVector(text: string) {
  const vector = new Float32Array(model.dimension);
  const tokens = text.slice(0,2000).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().match(/[a-z0-9]+/g) || [];
  let count = 0;
  for (let i = 0; i < tokens.length;) {
    let consumed = 1;
    for (let n = Math.min(3,tokens.length-i); n >= 1; n--) {
      if (n === 1 && stop.has(tokens[i])) continue;
      const row = positions.get(tokens.slice(i,i+n).join(" "));
      if (row === undefined) continue;
      consumed = n;
      const values = weights();
      const offset = row * vector.length;
      let norm = 0;
      for (let j = 0; j < vector.length; j++) norm += values[offset+j] ** 2;
      const scale = Math.sqrt(n / (norm || 1));
      for (let j = 0; j < vector.length; j++) vector[j] += values[offset+j] * scale;
      count++;
      break;
    }
    i += consumed;
  }
  if (!count) return null;
  const norm = Math.sqrt(vector.reduce((a,b) => a + b*b, 0)) || 1;
  for (let j = 0; j < vector.length; j++) vector[j] /= norm;
  return vector;
}

export function denseScore(a: Float32Array | null, b: Float32Array | null) {
  if (!a || !b) return 0;
  return a.reduce((sum, value, i) => sum + value * b[i], 0);
}
