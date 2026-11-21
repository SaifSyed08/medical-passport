// Documents: scan or upload a paper, edit the record, browse everything, and the QR for a doctor. Searching from
// here carries the words over to All Documents.
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import RecordSheet from "../components/RecordSheet";
import { useTandem } from "./context";
import type { Key } from "./i18n";
import { DIcon, Sliders } from "./DocsIcons";
import { OverShell, useDocAdd } from "./DocsKit";
import DoctorView from "./DoctorView";

type Tile = { id: string; icon: "scan" | "clip" | "pencil" | "layers"; title: Key; sub: Key; run: () => void };

export default function DocsScreen() {
  const { persona, go, t, tl } = useTandem();
  const add = useDocAdd();
  const [editing, setEditing] = useState(false);
  const [doctor, setDoctor] = useState(false);
  const [q, setQ] = useState("");
  const pause = useRef(0);

  // A pause in typing (or Enter) takes the search to All Documents, which picks up where the typing left off.
  const search = (text = q) => text.trim() && go("docsAll", { q: text, focus: "1" });
  useEffect(() => {
    window.clearTimeout(pause.current);
    if (q.trim()) pause.current = window.setTimeout(() => search(q), 700);
    return () => window.clearTimeout(pause.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    search();
  };

  const tiles: Tile[] = [
    { id: "scan", icon: "scan", title: "scan", sub: "scanSub", run: add.scan },
    { id: "attach", icon: "clip", title: "attach", sub: "attachSub", run: add.attach },
    { id: "edit", icon: "pencil", title: "edit", sub: "editSub", run: () => setEditing(true) },
    { id: "all", icon: "layers", title: "viewAll", sub: "viewAllSub", run: () => go("docsAll") },
  ];
  const title = tl("documents");
  const sub = t("documents");

  return (
    <>
      <header className="t-head t-docs-head">
        <h1 className="t-title">{title}</h1>
        {sub !== title && <p className="t-sub">{sub}</p>}
        <form className="t-search t-docs-search" role="search" onSubmit={submit}>
          <button type="submit" className="t-docs-sbtn" aria-label={t("searchDocuments")}>
            <DIcon name="search" size={20} />
          </button>
          <input type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("searchDocuments")} />
          <button type="button" className="t-docs-sbtn" onClick={() => go("docsAll", q.trim() ? { q } : {})} aria-label={t("allDocuments")}>
            <Sliders size={20} />
          </button>
        </form>
      </header>
      <div className="t-body t-docs t-stagger">
        {tiles.map((x, n) => (
          <button key={x.id} className="t-docs-tile" onClick={x.run} style={{ "--n": n } as CSSProperties} data-tile={x.id}>
            <DIcon name={x.icon} size={18} className="t-docs-tile-ic" />
            <strong>{t(x.title)}</strong>
            <span>{t(x.sub)}</span>
          </button>
        ))}
        <button className="t-gold t-docs-doctor" onClick={() => setDoctor(true)}>
          {t("doctorView")}
        </button>
      </div>
      {add.node}
      {editing && (
        <OverShell>
          <RecordSheet persona={persona} editable onClose={() => setEditing(false)} />
        </OverShell>
      )}
      {doctor && <DoctorView onClose={() => setDoctor(false)} />}
    </>
  );
}
