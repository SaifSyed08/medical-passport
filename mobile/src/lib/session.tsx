import { Directory, File, Paths } from "expo-file-system";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Me } from "@shared/tessera";
import { api, setToken, setUnauthorizedHandler } from "./api";
import { PREF_KEY as AUTOFILL_PREF_KEY } from "./autofill";
import { clearCache } from "./cache";
import { clearConversations } from "./conversations";
import { clearMarks } from "./doc-marks";
import { APP_LANGUAGES, strings, type AppLanguage, type Strings } from "./i18n";
import { storage } from "./storage";

const TOKEN_KEY = "tessera.token";
const UI_LANG_KEY = "tessera.uiLang";
// Only the card URL (a random link, no PII) is kept on the device so the QR still shows offline.
export const CARD_KEY = "tessera.card";

/** Removes documents downloaded for viewing (record/[id]) so nothing patient-related stays on disk. */
function clearDownloadedFiles() {
  try {
    for (const entry of new Directory(Paths.cache).list()) if (entry instanceof File && entry.name.startsWith("tessera-")) entry.delete();
  } catch {
    // Best effort.
  }
}

type Session = {
  ready: boolean;
  signedIn: boolean;
  me: Me | null;
  setMe: (m: Me) => void;
  /** The patient's own language for the app (kept on the device). */
  uiLang: AppLanguage;
  setUiLang: (l: AppLanguage) => void;
  /** The language the app is showing right now: the patient's, or the local one if they flipped it on Home. */
  lang: AppLanguage;
  t: Strings;
  /**
   * The local (doctor's) language when the app has its words and it differs from the patient's, else null.
   * Big titles show in it, with the patient's language underneath (Saif's Tandem).
   */
  localLang: AppLanguage | null;
  /** The same strings in the local language (or the current ones when there is none). */
  tl: Strings;
  /**
   * Showing the local language instead of the patient's (the switch on Home): the record shows as a doctor there reads
   * it, and the app's words follow when the app is written in that language. Not saved: each launch starts in theirs.
   */
  flipped: boolean;
  setFlipped: (v: boolean) => void;
  /** "jordan-rivera" = the sample traveler; "blank" = a fresh empty profile. */
  signIn: (code: "jordan-rivera" | "blank") => Promise<void>;
  refreshMe: () => Promise<Me>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [uiLang, setUiLangState] = useState<AppLanguage>("en");
  const [flipped, setFlipped] = useState(false);

  const signOut = useCallback(async () => {
    api("/auth/logout", { method: "POST", body: {} }).catch(() => {});
    setToken(null);
    clearCache();
    clearConversations();
    clearMarks();
    clearDownloadedFiles();
    setMe(null);
    setSignedIn(false);
    // The auto-fill opt-in belongs to this traveler; the next one on the device is asked again.
    await Promise.all([storage.remove(TOKEN_KEY), storage.remove(CARD_KEY), storage.remove(AUTOFILL_PREF_KEY)]);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => void signOut());
    (async () => {
      const [stored, lang] = await Promise.all([storage.get(TOKEN_KEY), storage.get(UI_LANG_KEY)]);
      if (APP_LANGUAGES.includes(lang as AppLanguage)) setUiLangState(lang as AppLanguage);
      if (stored) {
        setToken(stored);
        setSignedIn(true);
        api<Me>("/me").then(setMe).catch(() => {});
      }
      setReady(true);
    })();
  }, [signOut]);

  const signIn = useCallback(async (code: "jordan-rivera" | "blank") => {
    clearCache();
    clearConversations();
    clearMarks();
    const { token } = await api<{ token: string; expires: string }>("/auth/demo-login", { body: { code } });
    setToken(token);
    await storage.set(TOKEN_KEY, token);
    setMe(await api<Me>("/me"));
    setSignedIn(true);
  }, []);

  const refreshMe = useCallback(async () => {
    const m = await api<Me>("/me");
    setMe(m);
    return m;
  }, []);

  const setUiLang = useCallback((l: AppLanguage) => {
    setUiLangState(l);
    setFlipped(false);
    storage.set(UI_LANG_KEY, l).catch(() => {});
  }, []);

  const local = me?.language;
  const localLang = local && local !== uiLang && APP_LANGUAGES.includes(local as AppLanguage) ? (local as AppLanguage) : null;
  const lang = flipped && localLang ? localLang : uiLang;

  const value = useMemo(
    () => ({
      ready, signedIn, me, setMe, uiLang, setUiLang, lang, t: strings[lang], localLang, tl: strings[localLang ?? lang], flipped: flipped && !!local && local !== uiLang, setFlipped,
      signIn, signOut, refreshMe,
    }),
    [ready, signedIn, me, uiLang, setUiLang, lang, localLang, flipped, local, signIn, signOut, refreshMe],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession outside SessionProvider");
  return s;
}
