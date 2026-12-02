// Medicine Converter: the patient's own medicines as they're sold where they are now, a search for any other
// medicine (from their home country to the trip's by default), and the lookups they chose to keep.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import type { Equivalent } from "../lib/types";
import { equivalents } from "../lib/api";
import { COUNTRIES, langName } from "../lib/langs";
import { norm } from "../lib/store";
import Flag from "../components/Flag";
import Icon from "../components/Icon";
import LogoLoader from "../components/LogoLoader";
import Picker, { type PickerOption } from "../components/Picker";
import { useTandem } from "./context";
import { FlagDot, loadSaved, MineCard, ResultCard, ResultLoading, SavedCard, sameLookup, toneOf, writeSaved, type Lookup, type SavedMed } from "./MedsCards";

const COUNTRY_OPTIONS: PickerOption[] = Object.entries(COUNTRIES).map(([c, x]) => ({ value: c, label: x.name, icon: <Flag code={c} size={20} /> }));

/** A language's name in the app's language ("Spanish", or "inglés" for a Spanish reader). */
function nameOf(code: string, inLang: string) {
  try {
    const n = new Intl.DisplayNames([inLang], { type: "language" }).of(code);
    if (n && n !== code) return n.charAt(0).toUpperCase() + n.slice(1);
  } catch {
    /* no Intl.DisplayNames */
  }
  return langName(code);
}

type Look = { kind: "idle" } | { kind: "busy"; q: string; n: number } | { kind: "done"; look: Lookup; eq: Equivalent | null; n: number } | { kind: "error"; msg: string; n: number };

export default function MedsScreen() {
  const { persona, trip, prep, prepError, prepare, t, uiLang, localLang, openSettings } = useTandem();
  const home = persona.home;
  const local = persona.trip.country;
  const same = home === local;

  /* ---------- the two tabs, the list cross-slides between them ---------- */
  const [tab, setTab] = useState<0 | 1>(0);
  const [slide, setSlide] = useState<{ from: 0 | 1; n: number } | null>(null);
  const slideN = useRef(0);
  const pick = (next: 0 | 1) => {
    if (next === tab) return;
    setSlide({ from: tab, n: ++slideN.current });
    setTab(next);
  };
  useEffect(() => {
    if (!slide) return;
    const id = window.setTimeout(() => setSlide((s) => (s && s.n === slide.n ? null : s)), 460);
    return () => window.clearTimeout(id);
  }, [slide]);

  /* ---------- saved lookups (on this phone, per patient) ---------- */
  const [saved, setSaved] = useState<SavedMed[]>(() => loadSaved(persona.id));
  const [leaving, setLeaving] = useState<Set<string>>(() => new Set());
  const [bump, setBump] = useState(0);
  useEffect(() => setSaved(loadSaved(persona.id)), [persona.id]);
  const save = useCallback(
    (look: Lookup, eq: Equivalent) => {
      setSaved((cur) => {
        if (cur.some((s) => sameLookup(s, look))) return cur;
        const next = [{ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, ...look, eq, at: Date.now() }, ...cur];
        writeSaved(persona.id, next);
        return next;
      });
      setBump((b) => b + 1);
    },
    [persona.id],
  );
  const remove = (id: string) => {
    setLeaving((s) => new Set(s).add(id));
    // Let the card fold away before it leaves the list.
    window.setTimeout(() => {
      setSaved((cur) => {
        const next = cur.filter((s) => s.id !== id);
        writeSaved(persona.id, next);
        return next;
      });
      setLeaving((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
    }, 380);
  };
  const isSaved = (look: { q: string; to: string }) => saved.some((s) => sameLookup(s, look));

  /* ---------- search ---------- */
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState(home);
  const [to, setTo] = useState(same ? (home === "US" ? "MX" : "US") : local);
  useEffect(() => {
    setFrom(home);
    setTo(home === local ? (home === "US" ? "MX" : "US") : local);
  }, [home, local]);
  const [tune, setTune] = useState(false);
  const tuneRef = useRef<HTMLDivElement>(null);
  const tuneBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!tune) return;
    const away = (e: PointerEvent) => !tuneRef.current?.contains(e.target as Node) && !tuneBtn.current?.contains(e.target as Node) && setTune(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setTune(false);
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", esc);
    };
  }, [tune]);

  const [look, setLook] = useState<Look>({ kind: "idle" });
  const lookN = useRef(0);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    if (from === to) {
      setTune(true);
      return;
    }
    setTune(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
    const n = ++lookN.current;
    setLook({ kind: "busy", q, n });
    try {
      const r = await equivalents({ home: from, local: to, items: [{ id: "lookup", name: q, generic: "" }] });
      if (n === lookN.current) setLook({ kind: "done", look: { q, from, to }, eq: r.items[0] || null, n });
    } catch {
      if (n === lookN.current) setLook({ kind: "error", msg: t("medsLookupFailed"), n });
    }
  };
  const closeLook = () => {
    lookN.current++;
    setLook({ kind: "idle" });
  };

  /* ---------- your medicines, matched ---------- */
  const [open, setOpen] = useState<string | null>(null);
  const mine = useMemo(
    () => persona.medications.map((m) => ({ med: m, eq: trip.items[norm(m.name)] || (m.generic ? trip.items[norm(m.generic)] : undefined) })),
    [persona.medications, trip],
  );
  const suggestions = same ? [] : mine.filter((x) => x.eq && toneOf(x.eq.status) !== "danger" && !isSaved({ q: x.med.name, to: local }));

  const pane = (which: 0 | 1) =>
    which === 0 ? (
      <div className="tm-list">
        {same && <p className="tm-calm">{t("medsSameCountry")}</p>}
        {prep === "error" && (
          <div className="tm-calm tm-retry" role="status">
            <span>{t("medsMatchFailed")}</span>
            <button type="button" className="t-chip" onClick={prepare}>
              <Icon name="refresh" size={13} />
              {t("medsTryAgain")}
            </button>
          </div>
        )}
        {prep === "busy" && (
          <p className="tm-matching" role="status">
            <LogoLoader size={16} />
            {t("medsMatching")}
          </p>
        )}
        {mine.length === 0 && <p className="tm-calm">{t("noMedications")}</p>}
        {mine.map(({ med, eq }, i) => (
          <MineCard
            key={med.id}
            med={med}
            eq={eq}
            local={local}
            same={same}
            busy={prep === "busy"}
            open={open === med.id}
            onToggle={() => setOpen((o) => (o === med.id ? null : med.id))}
            index={i}
            saved={isSaved({ q: med.name, to: local })}
            onSave={() => eq && save({ q: med.name, from: home, to: local }, eq)}
            t={t}
          />
        ))}
      </div>
    ) : (
      <div className="tm-list">
        {saved.map((s, i) => (
          <SavedCard key={s.id} item={s} allergies={persona.allergies} leaving={leaving.has(s.id)} onRemove={() => remove(s.id)} index={i} t={t} />
        ))}
        {saved.length === 0 && (
          <div className="tm-empty">
            <span className="tm-empty-icon" aria-hidden>
              <Icon name="pill" size={26} />
            </span>
            <p>{t("noSaved")}</p>
            {suggestions.length > 0 && (
              <>
                <span className="tm-empty-label">{t("medsQuickSave")}</span>
                <div className="tm-suggest">
                  {suggestions.map(({ med, eq }, i) => (
                    <button key={med.id} type="button" className="t-chip tm-suggest-chip" style={{ "--k": i } as CSSProperties} onClick={() => save({ q: med.name, from: home, to: local }, eq!)}>
                      <Icon name="plus" size={13} />
                      {eq!.local_brands[0] || eq!.local_name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    );

  const dir = tab === 1 ? "fwd" : "back";

  return (
    <div className="t-meds">
      <header className="t-head tm-head">
        <div className="t-head-row">
          <h1 className="t-title tm-title">{t("medicineConverter")}</h1>
          <button type="button" className="t-icon-btn tm-gear" onClick={openSettings} aria-label={t("settings")}>
            <Gear />
          </button>
        </div>
        <div className="t-pair tm-pair">
          <FlagDot code={local} size={15} />
          <span>{nameOf(localLang, uiLang)}</span>
          <Icon name="swap" size={13} />
          <FlagDot code={home} size={15} />
          <span>{nameOf(persona.language, uiLang)}</span>
        </div>
        <form className="t-search tm-search" onSubmit={submit} role="search">
          <button type="submit" className="tm-search-go" aria-label={t("searchMedicine")}>
            {look.kind === "busy" ? <LogoLoader size={20} /> : <Search />}
          </button>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchMedicine")} aria-label={t("searchMedicine")} autoComplete="off" enterKeyHint="search" />
          <button type="button" ref={tuneBtn} className={`tm-tune${tune ? " on" : ""}`} onClick={() => setTune((v) => !v)} aria-label={t("medsFilters")} aria-expanded={tune}>
            <Icon name="settings" size={20} />
          </button>
        </form>
        {tune && (
          <div className="tm-pop" ref={tuneRef} role="dialog" aria-label={t("medsFilters")}>
            <div className="tm-pop-row">
              <span className="tm-pop-label">{t("medsFrom")}</span>
              <Picker label={t("medsFrom")} value={from} options={COUNTRY_OPTIONS} onChange={setFrom} className="inline" />
            </div>
            <button
              type="button"
              className="tm-pop-swap"
              aria-label={t("medsSwap")}
              onClick={() => {
                setFrom(to);
                setTo(from);
              }}
            >
              <Icon name="swap" size={16} />
            </button>
            <div className="tm-pop-row">
              <span className="tm-pop-label">{t("medsTo")}</span>
              <Picker label={t("medsTo")} value={to} options={COUNTRY_OPTIONS} onChange={setTo} className="inline" />
            </div>
            {from === to && <p className="tm-pop-warn">{t("medsPickCountries")}</p>}
          </div>
        )}
      </header>

      <div className="t-body t-stagger tm-body">
        <div className="tm-slot">
          {look.kind === "busy" && <ResultLoading key={`b${look.n}`} q={look.q} t={t} />}
          {look.kind === "error" && (
            <div key={`e${look.n}`} className="tm-calm tm-lookup-msg" role="status">
              <span>{look.msg}</span>
              <button type="button" className="tm-x sm" onClick={closeLook} aria-label={t("medsClose")}>
                <Icon name="close" size={15} />
              </button>
            </div>
          )}
          {look.kind === "done" && !look.eq && (
            <div key={`m${look.n}`} className="tm-calm tm-lookup-msg" role="status">
              <span>{t("medsNoMatch", { name: look.look.q })}</span>
              <button type="button" className="tm-x sm" onClick={closeLook} aria-label={t("medsClose")}>
                <Icon name="close" size={15} />
              </button>
            </div>
          )}
          {look.kind === "done" && look.eq && (
            <ResultCard
              key={`r${look.n}`}
              look={look.look}
              eq={look.eq}
              allergies={persona.allergies}
              saved={isSaved(look.look)}
              onSave={() => look.eq && save(look.look, look.eq)}
              onClose={closeLook}
              t={t}
            />
          )}
        </div>

        <div className="t-seg tm-seg" role="tablist" style={{ "--i": tab, "--n": 2 } as CSSProperties}>
          <button type="button" role="tab" aria-selected={tab === 0} className={tab === 0 ? "on" : ""} onClick={() => pick(0)}>
            {t("yourMedicine")}
          </button>
          <button type="button" role="tab" aria-selected={tab === 1} className={tab === 1 ? "on" : ""} onClick={() => pick(1)}>
            <span key={bump} className={bump ? "tm-bump" : undefined}>
              {t("savedMedicine")}
            </span>
          </button>
        </div>

        <div className="tm-panes">
          {slide && (
            <div key={`out${slide.n}`} className={`tm-pane out ${dir}`} aria-hidden inert>
              {pane(slide.from)}
            </div>
          )}
          <div key={`in${tab}`} className={`tm-pane in${slide ? ` ${dir}` : ""}`} role="tabpanel">
            {pane(tab)}
          </div>
        </div>
        {prepError && prep === "error" && <span className="tm-sr">{prepError}</span>}
      </div>
    </div>
  );
}

function Search() {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={21} height={21} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 20 20" />
    </svg>
  );
}

function Gear() {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  );
}
