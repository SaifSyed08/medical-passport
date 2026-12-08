// All inference assets are installed beside the app. Messages carry in-memory record
// titles. Fetches are restricted to immutable pack files and never carry user text.
const pack = new URL("encoder-pack/", self.location.href);
const fetchAsset = self.fetch.bind(self);
self.fetch = (resource, options) => {
  const req = new Request(resource, options);
  if (req.method !== "GET" || !req.url.startsWith(pack.href) || new URL(req.url).search) {
    throw new Error("Unexpected encoder resource");
  }
  return fetchAsset(req, { redirect: "error", credentials: "omit", referrerPolicy: "no-referrer" });
};
const { env, pipeline } = await import(new URL("transformers.min.js", pack));
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = pack.href;
env.useBrowserCache = false;
env.backends.onnx.wasm.wasmPaths = pack.href;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;
const encoder = await pipeline("feature-extraction", "model", { device: "wasm", dtype: "int8", local_files_only: true });

const definitions = await (await fetch(new URL("topic-vectors.json", pack))).json();
const descriptions = new Map();
function vectors(topic) {
  if (topic === undefined) return [];
  if (!descriptions.has(topic)) {
    const rows = (definitions[topic] || []).map(encoded => {
      const binary = atob(encoded);
      const ints = Int8Array.from(binary, ch => ch.charCodeAt(0));
      const norm = Math.sqrt(ints.reduce((s,v)=>s+v*v,0)) || 1;
      return Float32Array.from(ints,v=>v/norm);
    });
    descriptions.set(topic,rows);
  }
  return descriptions.get(topic);
}
const cosine = (a,b) => a.reduce((sum,v,i)=>sum+v*b[i],0);
let cached = new Map();
let queue = Promise.resolve();
async function embed(text) {
  const tensor = await encoder(text, { pooling: "mean", normalize: true, truncation: true, max_length: 128 });
  const vector = Float32Array.from(tensor.data);
  tensor.dispose();
  return vector;
}
async function rank({ token, rows, text }) {
  const query = await embed(text);
  const next = new Map();
  const scores = [];
  for (const { id, title, topic } of rows) {
    const previous = cached.get(id);
    const vector = previous?.title === title ? previous.vector : await embed(title);
    next.set(id, { title, vector });
    const direct = cosine(query, vector);
    let score = direct;
    if (direct >= 0.28) {
      for (const description of vectors(topic)) score = Math.max(score, 0.75*cosine(query,description) + 0.25*direct);
    }
    scores.push({id,score});
  }
  cached = next;
  scores.sort((a,b) => b.score - a.score);
  const [first, second] = scores;
  // Abstain on weak matches or near-ties. This channel only produces relevant cards.
  const id = first && first.score >= 0.5 && first.score - (second?.score || 0) >= 0.08 ? first.id : null;
  self.postMessage({ token, id });
}
self.onmessage = ({ data }) => { queue = queue.then(() => rank(data)).catch(() => self.postMessage({ token: data.token, id: null })); };
self.postMessage({ ready: true });
