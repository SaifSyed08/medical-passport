// Builds the GitHub Pages version: the app with no server behind it.
//   npm run dev   (in another terminal; private mode, so saving the answers costs nothing)
//   node scripts/pages.mjs [--out=dir]
// 1. Opens every screen for every patient (both looks, the doctor's card in each language, the recorded demo) in
//    headless Chrome and saves each answer the server gives, keyed by the request (src/lib/staticSite.ts reads them).
// 2. Builds with VITE_STATIC=1 under /medical-passport/, adds the answers, 404.html (so /card/ links work) and .nojekyll.
// Live interpreting and new medicine searches need the server, so the Pages version says so.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE || "http://localhost:5173";
const OUT = path.resolve((process.argv.find((a) => a.startsWith("--out=")) || "--out=.cache/pages/site").split("=")[1]);
const SNAP = path.resolve(".cache/pages/snap");
const CHROME = process.env.CHROME || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));
const PERSONAS = { sofia: ["es", "en"], jordan: ["en", "ja"], sita: ["ne", "en"], ramesh: ["ne", "en"] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Same as snapKey in src/lib/staticSite.ts.
function snapKey(p, body) {
  let h = 0x811c9dc5;
  const s = `${p}\n${body}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

fs.rmSync(SNAP, { recursive: true, force: true });
fs.mkdirSync(SNAP, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--disable-audio-output", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844 });
let saved = 0;
const failed = [];
page.on("response", async (res) => {
  const req = res.request();
  const url = new URL(req.url());
  if (req.method() !== "POST" || !url.pathname.startsWith("/api/")) return;
  const body = req.postData() || "";
  try {
    if (!res.ok()) return failed.push(`${url.pathname} ${res.status()}`);
    const json = await res.json();
    fs.writeFileSync(path.join(SNAP, `${snapKey(url.pathname, body)}.json`), JSON.stringify(json));
    saved++;
  } catch (e) {
    failed.push(`${url.pathname} ${e.message}`);
  }
});

async function open(settings, q = "") {
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem("ti.settings.v1", JSON.stringify({ mode: "auto", speak: true, pairs: {}, layout: "classic", lookV: 2, ...s }));
  }, settings);
  await page.goto(`${BASE}/${q}`, { waitUntil: "networkidle0" });
  await sleep(600);
}

await page.goto(BASE, { waitUntil: "networkidle0" });
for (const [id, langs] of Object.entries(PERSONAS)) {
  console.log(id);
  for (const screen of ["home", "meds", "docs", "docsAll", "interpret"]) await open({ personaId: id, brand: "tandem", tab: "card" }, `?screen=${screen}`);
  for (const tab of ["card", "docs", "meds", "talk"]) await open({ personaId: id, brand: "parity", tab });
  for (const lang of new Set([...langs, "en", "es", "ja", "ne"])) {
    await page.goto(`${BASE}/card/${id}?lang=${lang}`, { waitUntil: "networkidle0" });
    await sleep(300);
  }
  // The recorded demo, fast, start to end (it may ask for the record in the doctor's language).
  await open({ personaId: id, brand: "tandem", tab: "card" }, "?screen=interpret");
  await page.keyboard.press("f");
  await page.click(".t-interp-card.demo");
  const t0 = Date.now();
  const lines = JSON.parse(fs.readFileSync(`public/demo/${id}.json`, "utf8")).lines.length;
  await page.waitForFunction((n) => document.querySelectorAll(".turn.done").length >= n, { timeout: 150000, polling: 1000 }, lines).catch(() => console.log("  demo did not finish"));
  await sleep(1500);
  console.log(`  demo ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
await browser.close();
console.log(`saved ${saved} answers${failed.length ? `; failed: ${[...new Set(failed)].join(", ")}` : ""}`);

const vite = path.resolve("node_modules/vite/bin/vite.js");
execFileSync(process.execPath, [vite, "build", "--outDir", OUT, "--emptyOutDir"], { stdio: "inherit", env: { ...process.env, VITE_STATIC: "1", PAGES_BASE: "/medical-passport/" } });
fs.cpSync(SNAP, path.join(OUT, "snap"), { recursive: true });
fs.copyFileSync(path.join(OUT, "index.html"), path.join(OUT, "404.html"));
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
console.log(`site in ${OUT}`);
