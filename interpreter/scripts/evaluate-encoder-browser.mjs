// Run against a local interpreter with the checksum-verified encoder pack installed.
// The browser harness uses the real context API. No synthetic turns go to a server.
import assert from "node:assert/strict";
import { build } from "esbuild";
import puppeteer, { KnownDevices } from "puppeteer-core";
const { cases, record } = process.argv.includes("--confirmation")
  ? await import("../tests/evaluation/private-context-confirmation.mjs")
  : await import("../tests/evaluation/private-context-cases.mjs");

const base = process.env.BASE_URL || "http://localhost:5173/";
const harness = await build({
  stdin: {contents: 'export {context} from "./src/lib/api.ts"; export {warmEncoder} from "./src/lib/fullEncoder.ts";', resolveDir:process.cwd()},
  write:false, bundle:true, globalName:"interpreter",format:"iife", platform:"browser",
  define:{"import.meta.env":JSON.stringify({BASE_URL:new URL(base).pathname,VITE_PRIVATE_ENCODER:"installed"}),"process.env.NODE_ENV":'"production"'},
});
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
try {
  const page = await browser.newPage();
  await page.emulate(KnownDevices["iPhone 13"]);
  const apiRequests = [];
  page.on("request",r=>{if(new URL(r.url()).pathname.startsWith("/api/")) apiRequests.push(r.url());});
  const harnessURL = new URL("encoder-evaluation.html", base).href;
  await page.setRequestInterception(true);
  page.on("request", r => r.url() === harnessURL
    ? r.respond({ status: 200, contentType: "text/html", body: "<!doctype html><title>Encoder evaluation</title>" })
    : r.continue());
  await page.goto(harnessURL);
  await page.addScriptTag({content:harness.outputFiles[0].text});
  const warmMs = await page.evaluate(async () => {
    const start = performance.now();
    await new Promise((resolve,reject) => {
      const timer=setTimeout(()=>reject(new Error("Encoder did not become ready")),30000);
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args);
          this.addEventListener("message",({data})=>{if(data.ready){clearTimeout(timer);resolve();}});
          this.addEventListener("error",e=>reject(new Error(e.message)));
        }
      };
      window.interpreter.warmEncoder();
    });
    return Math.round(performance.now()-start);
  });
  await page.setOfflineMode(true);
  const results = await page.evaluate(async ({cases,record}) => {
    const results = [];
    for (const turn of cases) {
      const start = performance.now();
      const {items} = await window.interpreter.context({
        record,text:turn.text,speaker:turn.speaker ?? "clinician",local:"US",doctorLang:turn.lang,history:[],shown:[],
      });
      results.push({ turn:turn.id, ms:Math.round(performance.now()-start),
        alerts:items.filter(i=>i.level==="alert").map(i=>i.id),
        relevant:items.filter(i=>i.level==="relevant").map(i=>i.id) });
    }
    return results;
  },{cases,record});
  const equal = (a,b) => a.length===b.length && a.every(x=>b.includes(x));
  const failures = results.filter((result,i)=> !equal(result.alerts,cases[i].alerts)
    || (cases[i].relevant && !equal(result.relevant,cases[i].relevant)));
  assert.deepEqual(apiRequests,[]);
  console.log(JSON.stringify({warmMs,passed:cases.length-failures.length,total:cases.length,failures,results,apiRequests},null,2));
} finally { await browser.close(); }
