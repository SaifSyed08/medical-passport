// Interpret: a check-in in the local language (the patient's underneath), the gold button into the interpreter,
// and the conversations kept on this phone. Before there are any, the patient's recorded visit stands in.
import { useMemo, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { hasDemo } from "../data/personas";
import { dir } from "../lib/langs";
import Icon from "../components/Icon";
import { Sheet } from "../components/bits";
import { useTandem } from "./context";
import { loadHistory, setStarred, shortDate, titleIn, topicOf, type PastConversation } from "./history";
import { Gear, Sliders, Star } from "./InterpretBits";

export default function InterpretScreen() {
  const { persona, t, tl, uiLang, localLang, first, onStart, onDemo, openSettings } = useTandem();
  const [list, setList] = useState<PastConversation[]>(() => loadHistory(persona.id));
  const [starredOnly, setStarredOnly] = useState(false);
  const [open, setOpen] = useState<PastConversation | null>(null);
  // The star that was just tapped pops; the others stay still.
  const [popped, setPopped] = useState("");
  const shown = starredOnly ? list.filter((c) => c.starred) : list;
  const demoTitle = useMemo(() => {
    const s = persona.script.find((l) => l.speaker === "patient");
    return titleIn({ title: topicOf(s ? [{ speaker: "patient", original: s.text, translation: "", lang: persona.language, listenerLang: "" }] : [], persona.trip.reason) }, uiLang);
  }, [persona, uiLang]);

  const star = (c: PastConversation) => {
    setStarred(c.id, !c.starred);
    setList((all) => all.map((x) => (x.id === c.id ? { ...x, starred: !x.starred } : x)));
    setPopped(c.id + (c.starred ? ":off" : ":on"));
  };

  return (
    <>
      <header className="t-head t-interp-head">
        <div className="t-head-row">
          <div>
            <h1 className="t-title" lang={localLang}>
              {tl("allOk", { name: first })}
            </h1>
            {uiLang !== localLang && (
              <p className="t-sub" lang={uiLang}>
                {t("allOkSub")}
              </p>
            )}
          </div>
          <button className="t-icon-btn t-interp-gear" onClick={openSettings} aria-label={t("settings")}>
            <Gear size={24} />
          </button>
        </div>
      </header>
      <div className="t-interp-cta">
        <button className="t-gold t-interp-start" onClick={onStart}>
          <span>{t("startInterpreting")}</span>
          <Icon name="chevron" size={20} />
        </button>
      </div>
      <div className="t-body t-interp-body">
        <div className="t-interp-sec">
          <h2>{t("pastConversations")}</h2>
          {list.length > 0 && (
            <button className={`t-icon-btn t-interp-filter${starredOnly ? " on" : ""}`} onClick={() => setStarredOnly((v) => !v)} aria-pressed={starredOnly} aria-label={t("starredOnly")} title={t("starredOnly")}>
              <Sliders size={22} />
            </button>
          )}
        </div>
        {list.length === 0 ? (
          <>
            {hasDemo(persona.id) && (
              <div className="t-interp-grid">
                <div className="t-interp-cell" style={{ "--i": 0 } as CSSProperties}>
                  <button className="t-card t-interp-card demo" onClick={onDemo}>
                    <span className="t-tag">{t("demoTag")}</span>
                    <strong>{demoTitle}</strong>
                    <span className="t-interp-play" aria-hidden>
                      <Icon name="play" size={14} />
                    </span>
                  </button>
                </div>
              </div>
            )}
            <p className="t-interp-empty">
              <span className="t-interp-empty-ico" aria-hidden>
                <Icon name="chat" size={22} />
              </span>
              {t("noConversations")}
            </p>
          </>
        ) : (
          <div className="t-interp-grid" key={starredOnly ? "starred" : "all"}>
            {shown.map((c, i) => (
              <div key={c.id} className="t-interp-cell" style={{ "--i": Math.min(i, 8) } as CSSProperties}>
                <button className="t-card t-interp-card" onClick={() => setOpen(c)}>
                  <strong lang={c.title[uiLang as "en" | "es"] ? uiLang : undefined}>{titleIn(c, uiLang)}</strong>
                  <span className="t-interp-date">{shortDate(c.at, uiLang)}</span>
                </button>
                <button
                  className={`t-interp-star${c.starred ? " on" : ""}${popped.startsWith(c.id + ":") ? " pop" : ""}`}
                  key={popped.startsWith(c.id + ":") ? popped : "still"}
                  onClick={() => star(c)}
                  aria-pressed={c.starred}
                  aria-label={titleIn(c, uiLang)}
                >
                  <Star on={c.starred} size={20} />
                </button>
              </div>
            ))}
            {shown.length === 0 && <p className="t-interp-empty wide">{t("noStarred")}</p>}
          </div>
        )}
      </div>
      {open && <PastSheet c={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/** One past conversation, read-only: who said what, and what the other person heard. */
function PastSheet({ c, onClose }: { c: PastConversation; onClose: () => void }) {
  const { persona, uiLang, first, t } = useTandem();
  // Over the whole phone, nav included (the screen itself sits under the nav).
  return createPortal(
    <div className="t-interp-over">
    <Sheet title={titleIn(c, uiLang)} onClose={onClose}>
      <div className="t-past">
        <p className="t-past-date">{shortDate(c.at, uiLang)}</p>
        {c.lines.map((l, i) => (
          <div key={i} className={`t-past-line ${l.speaker || "unknown"}`} style={{ "--i": Math.min(i, 10) } as CSSProperties}>
            <span className="t-past-who">{l.speaker === "clinician" ? t("doctor") : l.speaker === "patient" ? first : ""}</span>
            <p className="t-past-orig" lang={l.lang} dir={dir(l.lang)}>
              {l.original}
            </p>
            <p className="t-past-tr" lang={l.listenerLang} dir={dir(l.listenerLang)}>
              {l.translation}
            </p>
          </div>
        ))}
        {!c.lines.length && <p className="t-past-date">{persona.name}</p>}
      </div>
    </Sheet>
    </div>,
    document.querySelector(".app") || document.body,
  );
}
