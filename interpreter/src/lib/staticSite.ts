// The GitHub Pages build (VITE_STATIC=1): no server behind it. Everything the screens fetch from the server was
// saved ahead of time by scripts/pages.mjs (crawling the app against a running server) into snap/<key>.json, keyed
// by the request itself; anything not saved (live speech, a new medicine search) says it needs the app.
// Vite fills import.meta.env; under Node (the tests) it isn't there, so fall back to the app's defaults.
const env: Partial<ImportMetaEnv> = import.meta.env ?? {};
export const STATIC = env.VITE_STATIC === "1";

/** A path under the site's base ("/" in the app, "/medical-passport/" on Pages). */
export const asset = (p: string) => (env.BASE_URL ?? "/") + p.replace(/^\//, "");

export const NOT_HERE = "Not available in the web version: this needs the app's server.";

/** FNV-1a of the request: the same function names the files when they're saved (scripts/pages.mjs). */
export function snapKey(path: string, body: string) {
  let h = 0x811c9dc5;
  const s = `${path}\n${body}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export async function snapPost<T>(path: string, body: string): Promise<T> {
  let r: Response;
  try {
    r = await fetch(asset(`snap/${snapKey(path, body)}.json`));
  } catch {
    throw new Error(NOT_HERE);
  }
  if (!r.ok) throw new Error(NOT_HERE);
  return (await r.json()) as T;
}
