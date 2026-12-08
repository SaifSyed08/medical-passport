// A test bench for private mode's record check (src/engine): pick a patient, say or type a line, see the cards.
// Runs entirely in the browser, like the app's private mode; no server call is made for the check.
// Open /playground.html on the dev server.
import { StrictMode, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { PERSONAS } from "./data/personas.ts";
import { recordForContext } from "./lib/record.ts";
import { checkPrivateContext } from "./lib/privateContext.ts";
import type { ContextResult } from "./lib/api.ts";

type Item = ContextResult["items"][number];
type Line = { text: string; speaker: string; items: Item[]; ms: number };

const EXAMPLES: Record<string, string[]> = {
  sofia: ["Let's give you ibuprofen, 600 mg every eight hours.", "We'll do a CT scan with contrast this afternoon.", "Me duele el pecho cuando subo las escaleras.",
    "What medicines are you taking?", "Mi esposo se toma un Advil diario.", "Hace cinco años me dieron amoxicilina y se me cerró la garganta.", "Your potassium was 5.2 in August."],
  jordan: ["Have you ever taken Augmentin?", "I'm allergic to penicillin.", "Any other allergies?", "My ProAir inhaler is almost empty.", "動悸にはプロプラノロールを処方します。"],
  sita: ["I'll give you a ketorolac injection for the pain.", "No ibuprofen or aspirin for you, only acetaminophen.", "मलाई ढाड दुख्छ, फ्लेक्सन खाँदा पनि कम भएन।",
    "Let's start with a chest X-ray today.", "Take Excedrin for the headache."],
  ramesh: ["Have you ever taken amoxicillin?", "I can't breathe and my Ventolin isn't helping.", "Have you been in the hospital before?", "Thank you, doctor."],
};

type Recognition = { lang: string; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const SpeechRecognition = (globalThis as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }).SpeechRecognition
  || (globalThis as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition;
const SPEECH_LANG: Record<string, string> = { en: "en-US", es: "es-MX", ja: "ja-JP", ne: "ne-NP" };

function Playground() {
  const [pid, setPid] = useState(PERSONAS[0].id);
  const [custom, setCustom] = useState("");
  const [speaker, setSpeaker] = useState<"clinician" | "patient">("clinician");
  const [text, setText] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);

  const persona = PERSONAS.find((p) => p.id === pid) || PERSONAS[0];
  const { record, customError } = useMemo(() => {
    if (!custom.trim()) return { record: recordForContext(persona), customError: "" };
    try { return { record: JSON.parse(custom), customError: "" }; } catch (e) { return { record: recordForContext(persona), customError: (e as Error).message }; }
  }, [custom, persona]);
  const doctorLang = persona.trip.doctorLanguage;
  const lineLang = speaker === "clinician" ? doctorLang : persona.language;

  function run(line = text) {
    if (!line.trim()) return;
    const r = checkPrivateContext({ text: line, speaker, record, doctorLang, local: persona.trip.country });
    setLines((l) => [{ text: line, speaker, items: r.items, ms: r.ms }, ...l]);
    setText("");
  }

  function listen() {
    if (!SpeechRecognition) return;
    if (listening) { rec.current?.stop(); return; }
    const r = new SpeechRecognition();
    r.lang = SPEECH_LANG[lineLang] || "en-US";
    r.interimResults = false;
    r.onresult = (e) => { const said = e.results[0][0].transcript; setText(said); run(said); };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  }

  const sections: [string, { id: string; label: string }[]][] = [
    ["Allergies", (record.allergies || []).map((a: Record<string, string>) => ({ id: a.id, label: `${a.substance}${a.reaction ? ` — ${a.reaction}` : ""}` }))],
    ["Medicines", (record.medications || []).map((m: Record<string, string>) => ({ id: m.id, label: `${m.name}${m.generic ? ` (${m.generic})` : ""}` }))],
    ["Conditions", (record.conditions || []).map((c: Record<string, string>) => ({ id: c.id, label: c.name }))],
    ["Labs", (record.labs || []).map((l: Record<string, string>) => ({ id: l.id, label: `${l.name} ${l.value ?? ""} ${l.unit ?? ""}${l.flag ? ` (${l.flag})` : ""}` }))],
    ["Documents", (record.documents || []).map((d: Record<string, string>) => ({ id: d.id, label: d.title }))],
  ];
  const lit = new Map<string, Item["level"]>((lines[0]?.items || []).map((i) => [i.id, i.level]));

  return (
    <div className="pg">
      <header>
        <div className="mark">T</div>
        <div>
          <h1>Record check playground</h1>
          <p>Private mode's offline knowledge engine, running in this browser. No model, no server call. Demo patients; not for clinical use.</p>
        </div>
      </header>
      <div className="grid">
        <aside>
          <label>Patient</label>
          <div className="chips">
            {PERSONAS.filter((p) => EXAMPLES[p.id]).map((p) => (
              <button key={p.id} className={p.id === pid && !custom ? "on" : ""} onClick={() => { setPid(p.id); setCustom(""); setLines([]); }}>{p.name.split(" ")[0]}</button>
            ))}
          </div>
          <p className="muted">{persona.name} · {persona.home} → {persona.trip.country} · doctor speaks {doctorLang}, patient {persona.language}</p>
          {sections.map(([title, rows]) => rows.length ? (
            <div key={title} className="sec">
              <h3>{title}</h3>
              {rows.map((r) => <div key={r.id} className={`row ${lit.get(r.id) || ""}`}>{r.label}</div>)}
            </div>
          ) : null)}
          <details>
            <summary>Use your own record (JSON)</summary>
            <textarea value={custom} onChange={(e) => setCustom(e.target.value)} placeholder='{"patient":{"homeCountry":"MX","recordLanguage":"es"},"allergies":[{"id":"a1","substance":"Sulfa","reaction":"rash"}],"medications":[],"conditions":[],"labs":[],"documents":[]}' />
            {customError && <p className="err">{customError}</p>}
          </details>
        </aside>
        <main>
          <div className="who">
            <button className={speaker === "clinician" ? "on" : ""} onClick={() => setSpeaker("clinician")}>Clinician speaks</button>
            <button className={speaker === "patient" ? "on" : ""} onClick={() => setSpeaker("patient")}>Patient speaks</button>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); run(); }} className="say">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={speaker === "clinician" ? "Type what the doctor says…" : "Type what the patient says…"} autoFocus />
            {SpeechRecognition && <button type="button" className={`mic ${listening ? "live" : ""}`} onClick={listen} title={`Speak (${SPEECH_LANG[lineLang]})`}>{listening ? "■" : "🎤"}</button>}
            <button type="submit">Check</button>
          </form>
          <div className="examples">
            {(EXAMPLES[pid] || []).map((ex) => <button key={ex} onClick={() => run(ex)}>{ex}</button>)}
          </div>
          {SpeechRecognition && <p className="muted small">The mic uses the browser's own speech recognition (in Chrome it is sent to Google), only to stand in for the app's on-device transcription here.</p>}
          {lines.map((l, i) => (
            <div key={lines.length - i} className="line">
              <div className="said"><span className="tag">{l.speaker}</span> {l.text} <span className="ms">{l.ms} ms</span></div>
              {l.items.length === 0 && <div className="none">Nothing from the record.</div>}
              {l.items.map((it) => (
                <div key={it.id} className={`card ${it.level}`}>
                  <div className="top"><b>{it.title}</b><span>{it.level === "alert" ? "ALERT" : "relevant"}</span></div>
                  {it.detail && <div className="detail">{it.detail}</div>}
                  <div className="why">{it.why}</div>
                </div>
              ))}
            </div>
          ))}
        </main>
      </div>
      <style>{CSS}</style>
    </div>
  );
}

const CSS = `
body{margin:0;background:#f6f1e7;color:#14213d;font:15px/1.45 -apple-system,system-ui,"Segoe UI",sans-serif}
.pg{max-width:1180px;margin:0 auto;padding:24px}
header{display:flex;gap:16px;align-items:center;margin-bottom:20px}
.mark{width:44px;height:44px;border-radius:12px;background:#14213d;color:#e0b44c;display:grid;place-items:center;font:700 24px Georgia,serif}
h1{margin:0;font:600 24px Georgia,serif}header p{margin:2px 0 0;color:#5b6475}
.grid{display:grid;grid-template-columns:330px 1fr;gap:20px}@media(max-width:820px){.grid{grid-template-columns:1fr}}
aside,main{background:#fff;border-radius:16px;padding:16px;box-shadow:0 1px 3px #14213d14}
label{font-weight:600;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:#5b6475}
.chips,.who,.examples{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
button{border:1px solid #d9d2c3;background:#fbf8f2;color:#14213d;border-radius:999px;padding:6px 12px;font:inherit;cursor:pointer}
button.on{background:#14213d;color:#fff;border-color:#14213d}
.examples button{font-size:13px;border-radius:10px;text-align:left}
.muted{color:#5b6475;font-size:13px}.small{font-size:12px}
.sec h3{margin:14px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:#8a6d1f}
.row{font-size:13px;padding:5px 8px;border-radius:8px;margin:2px 0;transition:background .2s}
.row.alert{background:#fde2e1;color:#9b1c1c;font-weight:600}.row.relevant{background:#fff3cf}
textarea{width:100%;min-height:120px;box-sizing:border-box;font:12px ui-monospace,monospace;margin-top:8px}
.err{color:#b42318;font-size:12px}
.say{display:flex;gap:8px;margin-top:6px}
.say input{flex:1;font:inherit;font-size:17px;padding:12px 14px;border:1px solid #d9d2c3;border-radius:12px}
.say button[type=submit]{background:#e0b44c;border-color:#e0b44c;font-weight:600;border-radius:12px}
.mic{border-radius:12px;font-size:18px}.mic.live{background:#b42318;color:#fff}
.line{border-top:1px solid #eee5d3;padding:14px 0}
.said{font-size:17px;margin-bottom:8px}.tag{font-size:11px;text-transform:uppercase;background:#eee5d3;border-radius:6px;padding:2px 6px;margin-right:6px}
.ms{color:#9aa0ab;font-size:12px;margin-left:6px}
.none{color:#9aa0ab;font-style:italic}
.card{border-radius:12px;padding:10px 12px;margin:6px 0;border:1px solid #eee5d3;background:#fffdf8}
.card.alert{border-color:#f3b4b0;background:#fff1f0}
.card .top{display:flex;justify-content:space-between;gap:8px}.card .top span{font-size:11px;font-weight:700;color:#8a6d1f}
.card.alert .top span{color:#b42318}
.detail{font-size:13px;color:#3b4456;margin-top:2px}.why{font-size:13px;color:#5b6475;margin-top:4px}
`;

createRoot(document.getElementById("root")!).render(<StrictMode><Playground /></StrictMode>);
