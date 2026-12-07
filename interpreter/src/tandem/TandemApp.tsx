import EncoderPreference from "../components/EncoderPreference";
// Tandem (press 3): a second app over the same interpreter. Navy and gold, three buttons on a glowing arch:
// interpret (mic), home (the T), documents. Every screen slides in from the side its button sits on, the arch
// morphs between screens instead of being redrawn, and the nav stays put while the screens change under it.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Persona } from "../lib/types";
import { equivalents } from "../lib/api";
import { langName } from "../lib/langs";
import { loadTrip, norm, saveEquivalents, type Settings, type TripCache } from "../lib/store";
import { Sheet } from "../components/bits";
import Icon from "../components/Icon";
import Flag from "../components/Flag";
import { TandemMark } from "../components/TandemLogo";
import { LanguageFields } from "../components/Home";
import { Ctx, UI_LANG_KEY, type Route, type TandemCtx } from "./context";
import { tr, type Key } from "./i18n";
import HomeScreen from "./HomeScreen";
import DocsScreen from "./DocsScreen";
import DocsAllScreen from "./DocsAllScreen";
import InterpretScreen from "./InterpretScreen";
import MedsScreen from "./MedsScreen";
import "./tandem.css";
import "./home.css";
import "./docs.css";
import "./interpret.css";
import "./meds.css";
import "./talk.css";
import Portrait from "./Portrait";

type Props = {
  persona: Persona;
  personas: Persona[];
  settings: Settings;
  setSettings: (f: (s: Settings) => Settings) => void;
  onStart: () => void;
  onDemo: () => void;
};

// Where each screen sits along the nav (left to right), so a move slides the right way.
const SLOT: Record<Route, number> = { interpret: 0, home: 1, meds: 1.5, docs: 2, docsAll: 2.5 };
const NAV_OF: Record<Route, "interpret" | "home" | "docs"> = { interpret: "interpret", home: "home", meds: "home", docs: "docs", docsAll: "docs" };

// Survives the trip into the conversation and back: coming back lands where you left.
// ?screen=docs opens a screen directly (handy for checks and for sharing one screen).
const ROUTES: Route[] = ["home", "docs", "docsAll", "interpret", "meds"];
const asked = new URLSearchParams(location.search).get("screen") as Route | null;
let lastRoute: Route = asked && ROUTES.includes(asked) ? asked : "home";
function readUiLang(id: string, fallback: string) {
  try {
    return localStorage.getItem(UI_LANG_KEY + id) || fallback;
  } catch {
    return fallback;
  }
}

const SCREENS: Record<Route, () => ReactNode> = {
  home: () => <HomeScreen />,
  docs: () => <DocsScreen />,
  docsAll: () => <DocsAllScreen />,
  interpret: () => <InterpretScreen />,
  meds: () => <MedsScreen />,
};

export default function TandemApp({ persona, personas, settings, setSettings, onStart, onDemo }: Props) {
  const [route, setRoute] = useState<Route>(lastRoute);
  // The screen on its way out, kept for the length of its exit animation.
  const [leaving, setLeaving] = useState<{ route: Route; dir: "fwd" | "back"; n: number } | null>(null);
  const [dir, setDir] = useState<"fwd" | "back" | "none">("none");
  const seq = useRef(0);

  const [params, setParams] = useState<Record<string, string>>({});
  const go = useCallback((next: Route, p: Record<string, string> = {}) => {
    setParams(p);
    setRoute((cur) => {
      if (cur === next) return cur;
      const d = SLOT[next] >= SLOT[cur] ? "fwd" : "back";
      setDir(d);
      setLeaving({ route: cur, dir: d, n: ++seq.current });
      lastRoute = next;
      (document.activeElement as HTMLElement | null)?.blur?.();
      return next;
    });
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setLeaving((l) => (l && l.n === leaving.n ? null : l)), 520);
    return () => window.clearTimeout(t);
  }, [leaving]);

  // Medicines matched to where the patient is now (same lookup the interpreter uses).
  const home = persona.home;
  const local = persona.trip.country;
  const [trip, setTrip] = useState<TripCache>(() => loadTrip(home, local));
  const [prep, setPrep] = useState<"idle" | "busy" | "error">("idle");
  const [prepError, setPrepError] = useState("");
  const prepare = useCallback(async () => {
    if (home === local) return;
    setPrep("busy");
    setPrepError("");
    try {
      const r = await equivalents({ home, local, items: persona.medications.map((m) => ({ id: m.id, name: m.name, generic: m.generic })) });
      setTrip(saveEquivalents(home, local, r.items));
      setPrep("idle");
    } catch (e) {
      setPrep("error");
      setPrepError((e as Error).message);
    }
  }, [home, local, persona.medications]);
  useEffect(() => {
    const t = loadTrip(home, local);
    setTrip(t);
    if (home !== local && persona.medications.some((m) => !t.items[norm(m.name)])) void prepare();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home, local, persona.id, persona.medications.map((m) => m.name).join("|")]);

  // The app's words: the patient's language unless they flipped it.
  const localLang = persona.trip.doctorLanguage;
  const [uiLang, setUiLangState] = useState(() => readUiLang(persona.id, persona.language));
  useEffect(() => setUiLangState(readUiLang(persona.id, persona.language)), [persona.id, persona.language]);
  const setUiLang = useCallback(
    (l: string) => {
      setUiLangState(l);
      try {
        localStorage.setItem(UI_LANG_KEY + persona.id, l);
      } catch {
        /* storage unavailable */
      }
    },
    [persona.id],
  );
  const lang = uiLang === localLang || uiLang === persona.language ? uiLang : persona.language;

  // The arch: a screen can hold it somewhere else (Home's drawer does); null = the screen's default.
  const rootRef = useRef<HTMLDivElement>(null);
  const setArch = useCallback((top: number | null, instant?: boolean) => {
    const el = rootRef.current;
    if (!el) return;
    el.classList.toggle("arch-instant", !!instant);
    if (top == null) el.style.removeProperty("--arch-top");
    else el.style.setProperty("--arch-top", `${top}px`);
  }, []);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const first = persona.name.split(/\s+/)[0];

  const ctx: TandemCtx = useMemo(
    () => ({
      persona,
      personas,
      settings,
      setSettings,
      route,
      go,
      params,
      onStart,
      onDemo,
      trip,
      prep,
      prepError,
      prepare: () => void prepare(),
      uiLang: lang,
      setUiLang,
      localLang,
      t: (k: Key, v?: Record<string, string>) => tr(lang, k, v),
      tl: (k: Key, v?: Record<string, string>) => tr(localLang, k, v),
      first,
      setArch,
      openSettings: () => setSettingsOpen(true),
    }),
    [persona, personas, settings, setSettings, route, go, params, onStart, onDemo, trip, prep, prepError, prepare, lang, setUiLang, localLang, first, setArch],
  );

  return (
    <Ctx.Provider value={ctx}>
      <div className={`t-root dir-${dir}`} data-route={route} data-nav={NAV_OF[route]} ref={rootRef}>
        <div className="t-arch" aria-hidden />
        <div className="t-stage">
          {leaving && (
            <div key={`out-${leaving.n}`} className={`t-layer t-out ${leaving.dir}`} data-route={leaving.route} aria-hidden inert>
              {SCREENS[leaving.route]()}
            </div>
          )}
          <div key={`in-${route}`} className={`t-layer t-in ${dir === "none" ? "first" : dir}`} data-route={route}>
            {SCREENS[route]()}
          </div>
        </div>
        <TandemNav active={NAV_OF[route]} go={go} />
        <span className="t-home-ind" aria-hidden />
        {settingsOpen && <TandemSettings onClose={() => setSettingsOpen(false)} ctx={ctx} />}
      </div>
    </Ctx.Provider>
  );
}

function TandemNav({ active, go }: { active: "interpret" | "home" | "docs"; go: (r: Route) => void }) {
  return (
    <nav className="t-nav" aria-label="Sections">
      <button className={`t-nav-btn side left${active === "interpret" ? " on" : ""}`} onClick={() => go("interpret")} aria-label="Interpret" aria-current={active === "interpret" ? "page" : undefined}>
        <Icon name="mic" size={22} />
      </button>
      <button className={`t-nav-btn mid${active === "home" ? " on" : ""}`} onClick={() => go("home")} aria-label="Home" aria-current={active === "home" ? "page" : undefined}>
        <TandemMark size={30} />
      </button>
      <button className={`t-nav-btn side right${active === "docs" ? " on" : ""}`} onClick={() => go("docs")} aria-label="Documents" aria-current={active === "docs" ? "page" : undefined}>
        <Icon name="doc" size={22} />
      </button>
    </nav>
  );
}

function TandemSettings({ onClose, ctx }: { onClose: () => void; ctx: TandemCtx }) {
  const { persona, personas, setSettings } = ctx;
  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="group">
        <div className="group-title">Patient</div>
        {personas.map((p) => (
          <button key={p.id} className="row" onClick={() => setSettings((s) => ({ ...s, personaId: p.id }))}>
            <span className="avatar sm t-avatar"><Portrait persona={p} /></span>
            <span className="row-main">
              <strong>{p.name}</strong>
              <span className="pc-val">
                <Flag code={p.home} size={16} /> {langName(p.language)} → <Flag code={p.trip.country} size={16} /> {langName(p.trip.doctorLanguage)}
              </span>
            </span>
            {p.id === persona.id && <Icon name="check" className="accent" />}
          </button>
        ))}
      </div>
      <LanguageFields persona={persona} setSettings={setSettings} />
          <EncoderPreference settings={ctx.settings} setSettings={setSettings} />
      <div className="group">
        <div className="group-title">Look</div>
        <div className="seg">
          <button onClick={() => setSettings((s) => ({ ...s, brand: "parity" }))}>Parity</button>
          <button className="on">
            Tandem <kbd>3</kbd>
          </button>
        </div>
      </div>
    </Sheet>
  );
}
