// Tandem (press 3), headless: every screen, the nav, the Medical ID drawer, and the trip into a conversation and back.
// Needs a running server.   node scripts/tandem-check.mjs [--persona=sofia]
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE || "http://localhost:5173";
const persona = (process.argv.find((a) => a.startsWith("--persona=")) || "--persona=sofia").split("=")[1];
const CHROME = process.env.CHROME || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}`);
  if (!ok) failed++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--disable-audio-output"] });
const errors = [];
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: "networkidle0" });
  // A new phone opens in Tandem, and so does one that saved Parity back when Parity was the default.
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle0" });
  check((await page.title()) === "Tandem" && (await page.$(".t-root")), "Tandem is the default look");
  await page.evaluate(() => localStorage.setItem("ti.settings.v1", JSON.stringify({ personaId: "sofia", brand: "parity", tab: "card" })));
  await page.reload({ waitUntil: "networkidle0" });
  check(await page.$(".t-root"), "a phone that saved Parity before moves to Tandem once");
  // Start in Parity (chosen with 3, so it's remembered), and press 3.
  await page.evaluate((persona) => {
    localStorage.clear();
    localStorage.setItem("ti.settings.v1", JSON.stringify({ personaId: persona, mode: "auto", speak: true, pairs: {}, brand: "parity", lookV: 2, layout: "classic", tab: "card" }));
  }, persona);
  await page.reload({ waitUntil: "networkidle0" });
  check(await page.$(".tabbar"), "Parity has its tab bar");
  await page.keyboard.press("3");
  await sleep(700);
  check((await page.title()) === "Tandem" && (await page.$(".t-root[data-route=home]")), "3 opens Tandem on Home");
  check(!(await page.$(".tabbar")), "no Parity tab bar in Tandem");
  check((await page.$$(".t-nav .t-nav-btn")).length === 3, "three nav buttons");

  const route = () => page.$eval(".t-root", (e) => e.dataset.route);
  const links = await page.$$(".t-home-link");
  check(links.length === 3, "Home: three shortcuts");
  await links[0].click();
  await sleep(700);
  check((await route()) === "meds", "Find Local Medicine opens the converter");
  check((await page.$$(".t-layer")).length === 1, "the old screen is gone after its exit");
  await page.click(".t-nav-btn.right");
  await sleep(700);
  check((await route()) === "docs", "nav: documents");
  check((await page.$$(".t-docs-tile")).length === 4, "documents: four tiles");
  await page.click(".t-docs-doctor");
  await sleep(600);
  check(await page.$(".t-modal svg"), "Doctor View shows a QR");
  await page.keyboard.press("Escape");
  await sleep(500);
  check(!(await page.$(".t-modal")), "Esc closes Doctor View");
  await page.click('.t-docs-tile[data-tile="all"], .t-docs-tile:nth-child(4)');
  await sleep(700);
  check((await route()) === "docsAll", "View All opens All Documents");
  check((await page.$$(".t-docsall-hit")).length > 0, "All Documents lists the record's documents");
  await page.click(".t-nav-btn.left");
  await sleep(700);
  check((await route()) === "interpret", "nav: interpret");
  await page.click(".t-interp-start");
  await page.waitForSelector(".talk", { timeout: 8000 });
  check(true, "Start Interpreting opens the conversation");
  check(await page.$(".talk .orb, .talk .f-top"), "conversation has its mic");
  await page.click('.talk [aria-label="Back"], .talk-bar .icon-btn');
  await page.waitForSelector(".t-root", { timeout: 8000 });
  check((await route()) === "interpret", "Back returns to Interpret");
  await page.click(".t-nav-btn.mid");
  await sleep(900);
  check((await route()) === "home", "nav: home");
  await page.click(".t-home-grip");
  await sleep(1200);
  check(await page.$(".t-home[data-up]"), "the Medical ID opens");
  await page.click(".t-home-grip");
  await sleep(1200);
  check(!(await page.$(".t-home[data-up]")), "and closes");
  await page.keyboard.press("3");
  await sleep(700);
  check((await page.title()) === "Parity" && (await page.$(".tabbar")), "3 again goes back to Parity");
} finally {
  await browser.close();
}
check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
