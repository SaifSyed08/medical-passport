// The medicine converter's cards: the patient's own medicines matched to where they are, a looked-up medicine,
// and the ones they saved. The status logic is the same as the Parity converter's (StatusBadge): same medicine,
// a strength to check, or not sold there.
import type { CSSProperties, ReactNode } from "react";
import type { Allergy, DrugStatus, Equivalent, Medication } from "../lib/types";
import { norm } from "../lib/store";
import Flag from "../components/Flag";
import Icon from "../components/Icon";
import LogoLoader from "../components/LogoLoader";
import type { Key } from "./i18n";

type T = (k: Key, v?: Record<string, string>) => string;

/* ---------------------------------------------------------------- saved lookups */

export type SavedMed = { id: string; q: string; from: string; to: string; eq: Equivalent; at: number };
const savedKey = (pid: string) => `ti.tandem.savedMeds.${pid}`;

export function loadSaved(pid: string): SavedMed[] {
  try {
    const v = JSON.parse(localStorage.getItem(savedKey(pid)) || "[]");
    return Array.isArray(v) ? v.filter((s) => s && typeof s.q === "string" && s.eq) : [];
  } catch {
    return [];
  }
}

export function writeSaved(pid: string, list: SavedMed[]) {
  try {
    localStorage.setItem(savedKey(pid), JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}

export const sameLookup = (a: { q: string; to: string }, b: { q: string; to: string }) => norm(a.q) === norm(b.q) && a.to === b.to;

/* ---------------------------------------------------------------- what the data says */

type Tone = "ok" | "warn" | "danger";
export function toneOf(s: DrugStatus | undefined): Tone {
  if (s === "not_available_locally") return "danger";
  if (s === "different_strength" || s === "uncertain") return "warn";
  return "ok";
}

export function statusLabel(s: DrugStatus, t: T) {
  if (s === "not_available_locally") return t("notSoldThere");
  if (s === "different_strength") return t("differentStrength");
  if (s === "uncertain") return t("medsCheckPharmacist");
  return t("sameMedicine");
}

/** "insulina glargina · Lantus": the local generic and the first local brand. */
export const localLine = (eq: Equivalent) => [eq.local_name, eq.local_brands.find((b) => norm(b) !== norm(eq.local_name))].filter(Boolean).join(" · ");

/** The name to show big: the first local brand; else the local name when it's short; else what was searched. */
export function brandOf(eq: Equivalent, q: string) {
  if (eq.local_brands[0]) return eq.local_brands[0];
  if (eq.local_name && eq.local_name.length <= 26) return eq.local_name;
  return q;
}

/** The active ingredients, from the generic: "ibuprofen + paracetamol" gives two. */
export function ingredients(eq: Equivalent): string[] {
  const g = (eq.generic || eq.local_name || "").replace(/\s*\([^)]*\)/g, "").trim();
  const parts = g.split(/\s*(?:\+|,|\/|\band\b|\bwith\b|\bcon\b|\by\b)\s*/i).map((s) => s.trim()).filter(Boolean);
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1));
}

// Word stems for loose matching across English and Spanish ("amoxicillin" and "amoxicilina" share "amoxic").
const STOP = new Set(["class", "antibiotic", "antibiotico", "fruit", "fruta", "with", "other", "otro", "contrast", "medio", "dose", "dosis", "tablet", "tableta", "nasal", "powder", "inhaler", "inhalador"]);
function stems(s: string): string[] {
  return String(s || "")
    .split(/[^\p{L}\p{N}]+/u)
    .map((w) => norm(w).replace(/e?s$/, ""))
    .filter((w) => w.length >= 4 && !STOP.has(w))
    .map((w) => w.slice(0, 6));
}

/** The patient's allergy an ingredient runs into, if any (simple word matching, plus the drug's class). */
export function allergyFor(text: string, allergies: Allergy[], drugClass = ""): Allergy | undefined {
  const mine = new Set([...stems(text), ...stems(drugClass)]);
  if (!mine.size) return undefined;
  return allergies.find((a) => stems(a.substance).some((s) => mine.has(s)));
}

/** Ingredients with the allergy each one hits. The class (e.g. "penicillin") counts against a single ingredient. */
export function checkedIngredients(eq: Equivalent, allergies: Allergy[]) {
  const list = ingredients(eq);
  const full = `${eq.generic} ${eq.local_name}`;
  return list.map((name, i) => ({ name, allergy: allergyFor(list.length === 1 ? full : name, allergies, list.length === 1 || i === 0 ? eq.drug_class : "") }));
}

// Categories for the chip, from the generic (the server usually leaves drug_class empty).
const CATEGORIES: [RegExp, Key][] = [
  [/aspirin.*low|low.?dose.*aspirin|acetilsalic.*100|clopidogrel|atorvastatin|simvastatin|statin/i, "medsCatHeart"],
  [/dextromethorphan|pseudoephedrine|phenylephrine|guaifenesin|chlorphenamine|chlorpheniramine|cold|flu/i, "medsCatCold"],
  [/acetaminophen|paracetamol|ibuprofen|naproxen|metamizol|dipyrone|ketorolac|diclofenac|aspirin|nsaid|analges|tramadol/i, "medsCatPain"],
  [/salbutamol|albuterol|budesonide|fluticasone|montelukast|salmeterol|formoterol|ipratropium/i, "medsCatBreathing"],
  [/insulin|metformin|glucagon|sitagliptin|glipizide|glibenclamide|empagliflozin|dapagliflozin|semaglutide/i, "medsCatDiabetes"],
  [/losartan|lisinopril|enalapril|amlodipine|valsartan|hydrochlorothiazide|metoprolol|captopril/i, "medsCatPressure"],
  [/cillin|cef|ceph|mycin|floxacin|cycline|trimethoprim|sulfa|penicillin|antibiotic|metronidazole/i, "medsCatAntibiotic"],
  [/epinephrine|adrenalin|cetirizine|loratadine|fexofenadine|diphenhydramine|antihistamine/i, "medsCatAllergy"],
  [/hyoscine|butylbromide|omeprazole|pantoprazole|loperamide|ondansetron|ranitidine|famotidine/i, "medsCatStomach"],
];

export function categoryOf(eq: Equivalent, t: T): string {
  const text = `${eq.key} ${eq.generic} ${eq.drug_class}`;
  const hit = CATEGORIES.find(([re]) => re.test(text));
  if (hit) return t(hit[1]);
  const c = (eq.drug_class || "").trim();
  return c ? c.charAt(0).toUpperCase() + c.slice(1) : "";
}

/* ---------------------------------------------------------------- small pieces */

/** A round flag, like the dots in the designs. */
export function FlagDot({ code, size = 14 }: { code: string; size?: number }) {
  return (
    <span className="tm-dot" style={{ width: size, height: size }} aria-hidden>
      <Flag code={code} size={Math.round(size * 1.6)} />
    </span>
  );
}

/** A circle with a bar through it: not sold there. */
export function NoEntry({ size = 20 }: { size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M6 6l12 12" />
    </svg>
  );
}

export function StatusMark({ status, t }: { status: DrugStatus; t: T }) {
  const tone = toneOf(status);
  const label = statusLabel(status, t);
  return (
    <span className={`tm-status ${tone}`} title={label}>
      {tone === "danger" ? <NoEntry size={20} /> : tone === "warn" ? <Icon name="alert" size={20} /> : <Icon name="check" size={22} />}
      {tone === "ok" ? <span className="tm-sr">{label}</span> : <span className="tm-status-label">{label}</span>}
    </span>
  );
}

/** Rows that open and close with a smooth height change (grid rows 0fr to 1fr). */
export function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={`tm-reveal ${open ? "open" : ""}`} aria-hidden={!open} inert={!open}>
      <div className="tm-reveal-in">{children}</div>
    </div>
  );
}

const SOURCE = (eq: Equivalent, t: T) => (eq.source === "curated" ? t("medsFromChecked") : t("medsAiSuggestion"));

/* ---------------------------------------------------------------- your medicine */

export function MineCard({
  med,
  eq,
  local,
  same,
  busy,
  open,
  onToggle,
  index,
  saved,
  onSave,
  t,
}: {
  med: Medication;
  eq?: Equivalent;
  local: string;
  same: boolean;
  busy: boolean;
  open: boolean;
  onToggle: () => void;
  index: number;
  saved: boolean;
  onSave: () => void;
  t: T;
}) {
  const tone = eq ? toneOf(eq.status) : "ok";
  const showNote = Boolean(eq?.note && tone !== "ok");
  const strength = eq && [eq.home_strength, eq.local_strength].some(Boolean);
  return (
    <div className={`t-card tm-card tone-${tone}${open ? " open" : ""}`} style={{ "--k": index } as CSSProperties}>
      <button type="button" className="tm-hit" onClick={onToggle} aria-expanded={open}>
        <span className="tm-main">
          <strong className="tm-brand">{med.name}</strong>
          {med.generic && <span className="tm-generic">{med.generic}</span>}
          {!same && eq && tone === "danger" && <span className="tm-local danger">{t("notSoldThere")}</span>}
          {!same && eq && tone !== "danger" && (
            <span className="tm-local">
              <FlagDot code={local} size={13} />
              <b>{localLine(eq) || eq.generic}</b>
            </span>
          )}
          {!same && !eq && busy && <span className="tm-skel" aria-hidden />}
          {showNote && <span className="tm-note">{eq!.note}</span>}
        </span>
        {!same && eq && <StatusMark status={eq.status} t={t} />}
        {!same && !eq && busy && <span className="tm-skel-dot" aria-hidden />}
      </button>
      <Reveal open={open}>
        <dl className="tm-facts">
          {med.dose && (
            <>
              <dt>{t("medsDose")}</dt>
              <dd>{med.dose}</dd>
            </>
          )}
          {med.schedule && (
            <>
              <dt>{t("medsWhen")}</dt>
              <dd>{med.schedule}</dd>
            </>
          )}
          {med.purpose && (
            <>
              <dt>{t("medsFor")}</dt>
              <dd>{med.purpose}</dd>
            </>
          )}
          {strength && (
            <>
              <dt>{t("medsStrength")}</dt>
              <dd>{[eq!.home_strength, eq!.local_strength].filter(Boolean).join(" → ")}</dd>
            </>
          )}
        </dl>
        {eq && !showNote && eq.note && <p className="tm-fine-note">{eq.note}</p>}
        {eq && (
          <div className="tm-foot">
            <span className={`tm-source ${eq.source}`}>
              <Icon name={eq.source === "curated" ? "check" : "sparkle"} size={13} />
              {SOURCE(eq, t)}
            </span>
            {!same && tone !== "danger" && (
              <button type="button" className={`tm-save-sm${saved ? " done" : ""}`} onClick={onSave} disabled={saved}>
                <Icon name={saved ? "check" : "plus"} size={14} />
                {saved ? t("medsSavedDone") : t("medsSave")}
              </button>
            )}
          </div>
        )}
      </Reveal>
    </div>
  );
}

/* ---------------------------------------------------------------- a looked-up medicine */

export type Lookup = { q: string; from: string; to: string };

export function ResultCard({
  look,
  eq,
  allergies,
  saved,
  onSave,
  onClose,
  t,
}: {
  look: Lookup;
  eq: Equivalent;
  allergies: Allergy[];
  saved: boolean;
  onSave: () => void;
  onClose: () => void;
  t: T;
}) {
  const tone = toneOf(eq.status);
  const brand = tone === "danger" ? t("notSoldThere") : brandOf(eq, look.q);
  const sub = tone === "danger" ? eq.generic : [brand !== eq.local_name ? eq.local_name : "", eq.local_brands.slice(1).join(" · ")].filter(Boolean).join(" · ");
  const hits = checkedIngredients(eq, allergies).filter((i) => i.allergy);
  return (
    <section className={`t-card tm-result tone-${tone}`} aria-live="polite">
      <div className="tm-result-route">
        <FlagDot code={look.from} size={14} />
        <span className="tm-result-q">{look.q}</span>
        <Icon name="chevron" size={13} />
        <FlagDot code={look.to} size={14} />
        <button type="button" className="tm-x sm" onClick={onClose} aria-label={t("medsClose")}>
          <Icon name="close" size={15} />
        </button>
      </div>
      <div className="tm-result-body">
        <span className="tm-main">
          <strong className={`tm-brand big${tone === "danger" ? " danger" : ""}`}>{brand}</strong>
          {sub && <span className="tm-generic tm-clamp">{sub}</span>}
        </span>
        <StatusMark status={eq.status} t={t} />
      </div>
      {eq.note && <p className="tm-note">{eq.note}</p>}
      {hits.map((h) => (
        <p key={h.name} className="tm-allergy">
          <Icon name="alert" size={15} />
          {t("medsAllergyWarn", { name: h.allergy!.substance })}
        </p>
      ))}
      <div className="tm-foot">
        <span className={`tm-source ${eq.source}`}>
          <Icon name={eq.source === "curated" ? "check" : "sparkle"} size={13} />
          {SOURCE(eq, t)}
        </span>
        <button type="button" className={`t-gold tm-save${saved ? " done" : ""}`} onClick={onSave} disabled={saved}>
          <Icon name={saved ? "check" : "plus"} size={16} />
          {saved ? t("medsSavedDone") : t("medsSave")}
        </button>
      </div>
    </section>
  );
}

/** The card while a lookup runs. */
export function ResultLoading({ q, t }: { q: string; t: T }) {
  return (
    <section className="t-card tm-result loading" aria-live="polite">
      <div className="tm-result-route">
        <LogoLoader size={18} />
        <span className="tm-result-q">{t("medsLookingUp", { name: q })}</span>
      </div>
      <span className="tm-skel wide" aria-hidden />
      <span className="tm-skel" aria-hidden />
    </section>
  );
}

/* ---------------------------------------------------------------- saved medicine */

export function SavedCard({ item, allergies, leaving, onRemove, index, t }: { item: SavedMed; allergies: Allergy[]; leaving: boolean; onRemove: () => void; index: number; t: T }) {
  const { eq } = item;
  const gone = eq.status === "not_available_locally";
  const brand = gone ? item.q : brandOf(eq, item.q);
  // What it compares to at home: what was searched, or the server's home name when the search was the local brand.
  const home = norm(item.q) !== norm(brand) || !eq.home_name || norm(eq.home_name) === norm(brand) ? item.q : eq.home_name;
  const cat = categoryOf(eq, t);
  const ings = checkedIngredients(eq, allergies);
  return (
    <div className={`tm-collapse${leaving ? " leaving" : ""}`} style={{ "--k": index } as CSSProperties}>
      <div className="tm-collapse-in">
        <div className={`t-card tm-saved${gone ? " tone-danger" : ""}`}>
          <div className="tm-saved-left">
            <strong className="tm-brand">{brand}</strong>
            <span className="tm-compares">{gone ? t("notSoldThere") : t("comparesTo", { name: home })}</span>
            <span className="tm-saved-tags">
              {cat && <span className="t-chip tm-cat">{cat}</span>}
              {item.to && <FlagDot code={item.to} size={14} />}
            </span>
          </div>
          <div className="tm-saved-right">
            <span className="tm-ing-label">{t("ingredients")}</span>
            {ings.map((i, n) => (
              <span key={i.name} className={`tm-ing${i.allergy ? " bad" : n === 0 ? " main" : ""}`} title={i.allergy ? t("medsAllergyWarn", { name: i.allergy.substance }) : undefined}>
                {i.allergy && <Icon name="alert" size={13} />}
                {i.name}
              </span>
            ))}
          </div>
          <button type="button" className="tm-x" onClick={onRemove} aria-label={t("medsRemove")}>
            <Icon name="close" size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
