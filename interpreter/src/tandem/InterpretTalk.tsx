// The conversation's header under Tandem: the patient's name and the two languages on navy. Tapping it opens their
// ID card (languages, where they are, medicines, allergies, and the clinician's language) and tapping again closes it.
import { useEffect, useId, useState } from "react";
import type { Persona } from "../lib/types";
import type { Settings } from "../lib/store";
import { loadTrip, norm } from "../lib/store";
import { LANGS, langName } from "../lib/langs";
import Picker, { type PickerOption } from "../components/Picker";
import Icon from "../components/Icon";
import { DeviceTag } from "../components/bits";
import { tr } from "./i18n";
import { FlagDot, Gear, shortDob, whereNow } from "./InterpretBits";
import Portrait from "./Portrait";

type Props = {
  persona: Persona;
  /** The language the Tandem words are in. */
  lang: string;
  onDevice: boolean;
  setSettings: (f: (s: Settings) => Settings) => void;
  onBack: () => void;
  onMenu: () => void;
};

export function TalkHead({ persona, lang, onDevice, setSettings, onBack, onMenu }: Props) {
  const [open, setOpen] = useState(false);
  // The card clips while it grows and shrinks; once open it lets the language list spill out.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!open) setSettled(false);
  }, [open]);
  const id = useId();
  const t = (k: Parameters<typeof tr>[1], v?: Record<string, string>) => tr(lang, k, v);
  const pt = persona.language;
  const dr = persona.trip.doctorLanguage;

  const meds = persona.medications;
  const trip = persona.home !== persona.trip.country ? loadTrip(persona.home, persona.trip.country) : null;
  const matched = trip ? meds.filter((m) => trip.items[norm(m.name)]).length : 0;
  const medsText = !meds.length ? t("noneAdded") : trip && matched ? t("medsMatched", { n: String(meds.length), m: String(matched) }) : t("medsAdded", { n: String(meds.length) });
  const allergies = persona.allergies.map((a) => ({ id: a.id, name: a.substance.replace(/\s*\(.*\)\s*$/, ""), severe: a.severity === "severe" }));

  const options: PickerOption[] = Object.entries(LANGS).map(([c, l]) => ({
    value: c,
    label: l.name,
    hint: l.native !== l.name ? l.native : undefined,
    icon: c === dr ? <FlagDot code={persona.trip.country} size={16} /> : undefined,
  }));
  const setDoctorLang = (v: string) =>
    setSettings((s) => {
      const cur = s.pairs[persona.id] || { patientLang: persona.language, doctorLang: persona.trip.doctorLanguage, local: persona.trip.country };
      return { ...s, pairs: { ...s.pairs, [persona.id]: { ...cur, doctorLang: v } } };
    });

  return (
    <div className={`tt-top${open ? " open" : ""}`}>
      <header className={`talk-bar tt-head${open ? " open" : ""}`} onClick={() => setOpen((v) => !v)}>
        <button
          className="icon-btn tt-icon"
          onClick={(e) => {
            e.stopPropagation();
            onBack();
          }}
          aria-label={t("back")}
        >
          <Icon name="back" size={22} />
        </button>
        <button className="tt-title" aria-expanded={open} aria-controls={id} onClick={(e) => (e.stopPropagation(), setOpen((v) => !v))}>
          <strong>
            {persona.name}
            {onDevice && <DeviceTag />}
          </strong>
          <span className="tt-pair">
            <span className="tt-lang dr">
              <FlagDot code={persona.trip.country} size={14} />
              {langName(dr)}
            </span>
            <Icon name="swap" size={13} />
            <span className="tt-lang pt">
              <FlagDot code={persona.home} size={14} />
              {langName(pt)}
            </span>
          </span>
        </button>
        <button
          className="icon-btn tt-icon"
          onClick={(e) => {
            e.stopPropagation();
            onMenu();
          }}
          aria-label="Options"
        >
          <Gear size={22} />
        </button>
      </header>

      <div className={`tt-id${open ? " open" : ""}${settled ? " settled" : ""}`} id={id} inert={!open} onTransitionEnd={(e) => e.target === e.currentTarget && open && setSettled(true)}>
        <div className="tt-id-clip">
          <section className="tt-card" aria-label={persona.name}>
            <button className="tt-card-head" onClick={() => setOpen(false)} aria-label={`${persona.name}: close`}>
              <span className="tt-avatar"><Portrait persona={persona} /></span>
              <span className="tt-card-name">
                <strong>{persona.name}</strong>
                <span>
                  {shortDob(persona.dob, lang)} · {t("bloodType")} {persona.bloodType}
                </span>
              </span>
              <Icon name="chevron" size={18} className="tt-chev" />
            </button>
            <dl className="tt-rows">
              <div>
                <dt>{t("patient")}</dt>
                <dd>{langName(pt)}</dd>
              </div>
              <div>
                <dt>{t("nowIn")}</dt>
                <dd>{whereNow(persona)}</dd>
              </div>
              <div>
                <dt>{t("medicines")}</dt>
                <dd>{medsText}</dd>
              </div>
              <div>
                <dt>{t("allergy")}</dt>
                <dd className="tt-allergies">
                  {allergies.length
                    ? allergies.map((a, i) => (
                        <span key={a.id} className={a.severe ? "severe" : ""}>
                          {a.name}
                          {i < allergies.length - 1 ? ", " : ""}
                        </span>
                      ))
                    : t("noAllergies")}
                </dd>
              </div>
              <div>
                <dt>{t("clinician")}</dt>
                <dd>
                  <Picker label={t("clinician")} value={dr} options={options} onChange={setDoctorLang} className="inline tt-picker" />
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
