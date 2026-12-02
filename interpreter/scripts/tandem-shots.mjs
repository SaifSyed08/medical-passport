// Tandem screens, headless, for comparing against the designs. Needs a running server (npm run dev).
//   node scripts/tandem-shots.mjs [home docs docsAll interpret meds talk] [--persona=jordan] [--mx] [--out=dir]
// --mx puts the patient in Mexico City with a Spanish-speaking doctor, which is how the designs show Jordan's record.
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE || "http://localhost:5173";
const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1] || d;
const persona = opt("persona", "jordan");
const mx = args.includes("--mx") || persona === "jordan";
const OUT = path.resolve(opt("out", ".cache/tandem"));
const screens = args.filter((a) => !a.startsWith("--"));
const list = screens.length ? screens : ["home", "docs", "docsAll", "interpret", "meds", "talk"];
fs.mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--disable-audio-output"] });
const errors = [];
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // Wide enough for the desktop phone frame, so the status bar and the frame show like the designs.
  await page.setViewport({ width: 700, height: 940, deviceScaleFactor: 2 });
  await page.goto(BASE, { waitUntil: "networkidle0" });
  await page.evaluate((persona, mx) => {
    const pairs = mx && persona === "jordan" ? { jordan: { patientLang: "en", doctorLang: "es", local: "MX" } } : {};
    localStorage.setItem("ti.settings.v1", JSON.stringify({ personaId: persona, mode: "auto", speak: true, pairs, brand: "tandem", lookV: 2, layout: "classic", tab: "card" }));
  }, persona, mx);
  for (const s of list) {
    const url = s === "talk" ? `${BASE}/?talk` : `${BASE}/?screen=${s}`;
    await page.goto(url, { waitUntil: "networkidle0" });
    await sleep(1200);
    const file = path.join(OUT, `${persona}-${s}.png`);
    await (await page.$(".app")).screenshot({ path: file });
    console.log(file);
  }
} finally {
  await browser.close();
}
if (errors.length) console.log("page errors:\n" + errors.join("\n"));
