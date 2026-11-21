// What every Tandem screen can reach: the patient, navigation, the shared bottom arch, and words in two languages.
import { createContext, useContext, useEffect } from "react";
import type { Persona } from "../lib/types";
import type { Settings, TripCache } from "../lib/store";
import type { Key } from "./i18n";

/** Where the language a patient flipped Tandem to is kept (per patient). */
export const UI_LANG_KEY = "ti.tandem.uiLang.";

export type Route = "home" | "docs" | "docsAll" | "interpret" | "meds";

export type TandemCtx = {
  persona: Persona;
  personas: Persona[];
  settings: Settings;
  setSettings: (f: (s: Settings) => Settings) => void;
  route: Route;
  /** Move to another screen; the shell picks the direction of the slide from where the screens sit in the nav. */
  go: (r: Route, params?: Record<string, string>) => void;
  /** What the last go() passed along (e.g. { filter: "xray" } to open All Documents filtered). */
  params: Record<string, string>;
  /** Open the live interpreter (the conversation screen). */
  onStart: () => void;
  /** Play the recorded demo conversation. */
  onDemo: () => void;
  /** The patient's medicines matched to the country they're in (fetched once, cached per trip). */
  trip: TripCache;
  prep: "idle" | "busy" | "error";
  prepError: string;
  prepare: () => void;
  /** The language the app's own words are in: the patient's by default, the local one if they flip it on Home. */
  uiLang: string;
  setUiLang: (lang: string) => void;
  /** The local language (the doctor's): big titles show in it, with the patient's language underneath. */
  localLang: string;
  /** A string in the app's language. */
  t: (key: Key, vars?: Record<string, string>) => string;
  /** The same string in the local language. */
  tl: (key: Key, vars?: Record<string, string>) => string;
  /** The patient's first name. */
  first: string;
  /**
   * The navy arch at the bottom of the phone is one shared piece that morphs between screens. A screen can move
   * its top edge (px from the top of the phone); null hands it back to the screen's default. `instant` skips the
   * easing, for following a finger.
   */
  setArch: (top: number | null, instant?: boolean) => void;
  /** Open the Settings sheet (patient, languages, look). */
  openSettings: () => void;
};

export const Ctx = createContext<TandemCtx | null>(null);

export function useTandem(): TandemCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTandem outside the Tandem shell");
  return c;
}

/** Hold the arch at a spot while this screen is up (null = the default for the screen). */
export function useArchAt(top: number | null) {
  const { setArch } = useTandem();
  useEffect(() => {
    setArch(top);
    return () => setArch(null);
  }, [top, setArch]);
}
