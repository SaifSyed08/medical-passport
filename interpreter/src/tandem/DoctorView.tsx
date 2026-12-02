// Doctor View: the QR a doctor scans to open the patient's record on their own phone, in the language picked here
// (the patient's or the local one). The link can be copied and the QR saved as a picture.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import QRCode from "qrcode";
import { cardUrl, useQr } from "../components/ParityCard";
import { langName } from "../lib/langs";
import Icon from "../components/Icon";
import { useTandem } from "./context";
import { langLabel } from "./DocsData";
import { DIcon } from "./DocsIcons";
import { OverShell } from "./DocsKit";

async function copyText(s: string) {
  try {
    await navigator.clipboard.writeText(s);
    return true;
  } catch {
    // No clipboard permission (an embedded page, plain http): the old way.
    const ta = document.createElement("textarea");
    ta.value = s;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

export default function DoctorView({ onClose }: { onClose: () => void }) {
  const { persona: p, localLang, uiLang, t } = useTandem();
  const langs = p.language === localLang ? [localLang] : [p.language, localLang];
  // The doctor reads the local language, so their page opens in it unless the patient switches.
  const [lang, setLang] = useState(localLang);
  const url = `${cardUrl(p.id)}?lang=${encodeURIComponent(lang)}`;
  const svg = useQr(url);
  const [closing, setClosing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, 260);
  };
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!copied) return;
    const h = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(h);
  }, [copied]);

  const copy = async () => {
    if (await copyText(url)) setCopied(true);
  };
  const download = async () => {
    setSaved((n) => n + 1);
    try {
      const png = await QRCode.toDataURL(url, { width: 1024, margin: 4, errorCorrectionLevel: "M", color: { dark: "#0b1d4d", light: "#ffffff" } });
      const a = document.createElement("a");
      a.href = png;
      a.download = `doctor-view-${p.id}-${lang}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      /* nothing to save */
    }
  };

  const i = Math.max(0, langs.indexOf(lang));
  return (
    <OverShell>
      <div className={`t-modal-back t-dv-back${closing ? " closing" : ""}`} onClick={close}>
        <div className={`t-modal t-dv${closing ? " closing" : ""}`} role="dialog" aria-modal aria-labelledby="t-dv-title" onClick={(e) => e.stopPropagation()}>
          <header className="t-dv-head">
            <h2 id="t-dv-title">{t("doctorView")}</h2>
            <button ref={closeRef} className="t-dv-x" onClick={close} aria-label={t("close")}>
              <Icon name="close" size={18} />
            </button>
          </header>
          <div className="t-dv-qr">
            <div key={lang} className="t-dv-code" role="img" aria-label={t("dvHint")} dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
          {langs.length > 1 && (
            <div className="t-dv-seg" role="radiogroup" style={{ "--i": i } as CSSProperties}>
              {langs.map((l) => (
                <button key={l} role="radio" aria-checked={l === lang} className={l === lang ? "on" : ""} onClick={() => setLang(l)}>
                  {langLabel(l, uiLang, langName(l))}
                </button>
              ))}
            </div>
          )}
          <button className={`t-dv-copy${copied ? " done" : ""}`} onClick={copy} aria-live="polite">
            <span className="t-dv-copy-ic">
              <DIcon name="link" size={18} className="a" />
              <Icon name="check" size={18} className="b" />
            </span>
            <span className="t-dv-copy-tx">
              <span className="a">{t("copyLink")}</span>
              <span className="b" aria-hidden={!copied}>
                {t("copied")}
              </span>
            </span>
          </button>
          <button className="t-gold t-dv-dl" onClick={download}>
            <span key={saved} className={saved ? "t-dv-dl-ic go" : "t-dv-dl-ic"}>
              <DIcon name="download" size={18} />
            </span>
            {t("downloadQr")}
          </button>
        </div>
      </div>
    </OverShell>
  );
}
