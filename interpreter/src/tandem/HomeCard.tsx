// The Medical ID card on Home: the patient's face, name and blood type up top (what shows when it peeks),
// then allergies, medicines and history once it's pulled up.
import type { Persona } from "../lib/types";
import { country } from "../lib/langs";
import Icon from "../components/Icon";
import { useTandem } from "./context";
import Portrait from "./Portrait";

/** "Mexico City, Mexico": where the patient is now. */
export function placeLine(p: Persona) {
  const city = p.trip.city;
  const name = country(p.trip.country).name;
  return city ? `${city}, ${name}` : name;
}

/** 2004-03-12 -> 03/12/04 */
function shortDob(dob: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob);
  return m ? `${m[2]}/${m[3]}/${m[1].slice(2)}` : dob;
}

export function HomeIdRow({ persona, onOpen }: { persona: Persona; onOpen?: () => void }) {
  const Tag = onOpen ? "button" : "div";
  return (
    <Tag className="t-home-id" onClick={onOpen} {...(onOpen ? { type: "button" as const } : {})}>
      <span className="t-portrait t-home-face" aria-hidden>
        <Portrait persona={persona} />
      </span>
      <span className="t-home-who">
        <strong>{persona.name}</strong>
        <span>{shortDob(persona.dob)}</span>
      </span>
      {persona.bloodType && <span className="t-home-blood">{persona.bloodType}</span>}
    </Tag>
  );
}

export function HomeCardBody({ onAddAllergy }: { onAddAllergy: () => void }) {
  const { persona, t, go, openSettings } = useTandem();
  const sev = { severe: t("severe"), moderate: t("moderate"), mild: t("mild") };
  return (
    <div className="t-home-secs">
      <section className="t-home-sec" style={{ ["--o" as string]: 0.42 }}>
        <div className="t-home-sec-head">
          <Icon name="alert" size={17} />
          <h2>
            {t("allergies")}
            {persona.allergies.length > 0 && <sup>{persona.allergies.length}</sup>}
          </h2>
          <button className="t-home-add" onClick={onAddAllergy} aria-label={t("addAllergy")}>
            <Icon name="plus" size={16} />
          </button>
        </div>
        {persona.allergies.length ? (
          <ul className="t-home-box">
            {persona.allergies.map((a) => (
              <li key={a.id}>
                <span className="t-home-item">
                  <strong>{a.substance}</strong>
                  {a.reaction && <span>{a.reaction}</span>}
                </span>
                <span className={`t-sev ${a.severity}`}>{sev[a.severity]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="t-home-box empty">{t("noneAdded")}</div>
        )}
      </section>

      <section className="t-home-sec" style={{ ["--o" as string]: 0.5 }}>
        <div className="t-home-sec-head">
          <Icon name="pill" size={17} />
          <h2>{t("medications")}</h2>
        </div>
        {persona.medications.length ? (
          <ul className="t-home-box">
            {persona.medications.map((m) => (
              <li key={m.id}>
                <span className="t-home-item">
                  <strong>{m.name}</strong>
                  {(m.generic || m.dose) && <span>{[m.generic, m.schedule].filter(Boolean).join(" · ")}</span>}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="t-home-box empty">{t("noMedications")}</div>
        )}
      </section>

      <section className="t-home-sec" style={{ ["--o" as string]: 0.58 }}>
        <div className="t-home-sec-head">
          <LinkIcon />
          <h2>{t("history")}</h2>
        </div>
        {persona.conditions.length ? (
          <ul className="t-home-box dashed">
            {persona.conditions.map((c) => (
              <li key={c.id}>
                <span className="t-home-item">
                  <strong>{c.name}</strong>
                  {c.since && <span>{c.since}</span>}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="t-home-box dashed empty">{t("noHistory")}</div>
        )}
      </section>

      <div className="t-home-chips" style={{ ["--o" as string]: 0.64 }}>
        <button className="t-home-chip" onClick={() => go("docsAll", { filter: "vaccination" })}>
          {t("vaccinations")}
        </button>
        <button className="t-home-chip" onClick={() => go("docsAll", { filter: "xray" })}>
          {t("xrays")}
        </button>
        <button className="t-home-chip" onClick={openSettings}>
          {t("editShortcuts")}
        </button>
      </div>
    </div>
  );
}

export function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" />
      <path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4z" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" />
    </svg>
  );
}
