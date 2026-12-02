// Small pieces the Interpret screens share: a few icons the app's set doesn't have, round flag dots, and where
// the patient is right now.
import type { Persona } from "../lib/types";
import { country } from "../lib/langs";
import Flag from "../components/Flag";
import { UI_LANG_KEY } from "./context";

export function Gear({ size = 22 }: { size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function Star({ on, size = 20 }: { on: boolean; size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" aria-hidden>
      <path d="M12 2.8l2.85 5.78 6.38.93-4.62 4.5 1.09 6.35L12 17.36l-5.7 3 1.09-6.35-4.62-4.5 6.38-.93z" />
    </svg>
  );
}

export function Sliders({ size = 20 }: { size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
      <path d="M4 8h9 M17 8h3 M15 6v4 M4 16h3 M11 16h9 M9 14v4" />
    </svg>
  );
}

/** A flag cropped to a round dot (the designs mark each language with one). */
export function FlagDot({ code, size = 14 }: { code: string; size?: number }) {
  return (
    <span className="t-dot" style={{ width: size, height: size }} aria-hidden>
      <Flag code={code} size={Math.round(size * 1.5)} />
    </span>
  );
}

/** "Mexico City, Mexico": where the patient is right now. */
export function whereNow(p: Persona) {
  // App's effectivePersona already names a city for a trip moved to another country.
  const name = country(p.trip.country).name;
  const city = p.trip.city;
  if (!city) return name;
  return city.includes(",") ? city : `${city}, ${name}`;
}

/** The record's birth date, short: 03/12/04 in English (month first), 12/03/04 elsewhere. */
export function shortDob(dob: string, lang: string) {
  const [y, m, d] = dob.split("-");
  if (!y || !m || !d) return dob;
  return lang === "en" ? `${m}/${d}/${y.slice(2)}` : `${d}/${m}/${y.slice(2)}`;
}

/** The language the Tandem screens use for this patient (they can flip it on Home). Same key as the shell's. */
export function tandemUiLang(p: Persona) {
  try {
    const v = localStorage.getItem(UI_LANG_KEY + p.id);
    return v === p.trip.doctorLanguage || v === p.language ? v : p.language;
  } catch {
    return p.language;
  }
}
