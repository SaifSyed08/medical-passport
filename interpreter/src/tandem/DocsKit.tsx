// Pieces both Documents screens share: a way to put sheets and modals over the whole phone (above the nav), the
// scan and upload flow, and a document's little paper thumbnail.
import { useLayoutEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import ScanFlow from "../components/ScanFlow";
import { loadDocFile } from "../lib/edits";
import { useTandem } from "./context";
import type { DocEntry } from "./DocsData";

/** Renders over the whole Tandem shell (nav and arch included), not inside the sliding screen. */
export function OverShell({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [host, setHost] = useState<Element | null>(null);
  useLayoutEffect(() => setHost(ref.current?.closest(".t-root") ?? null), []);
  return (
    <>
      <span ref={ref} hidden />
      {host && createPortal(<div className="t-docs-over">{children}</div>, host)}
    </>
  );
}

/** Scan (the camera on a phone) or upload a photo of a paper, then the usual read-and-review flow. */
export function useDocAdd() {
  const { persona } = useTandem();
  const scanRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) setFile(f);
  };
  const node = (
    <>
      <input ref={scanRef} type="file" accept="image/*" capture="environment" hidden onChange={pick} data-testid="t-scan-input" />
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} data-testid="t-attach-input" />
      {file && (
        <OverShell>
          <ScanFlow persona={persona} file={file} onDone={() => setFile(null)} onClose={() => setFile(null)} />
        </OverShell>
      )}
    </>
  );
  return { scan: () => scanRef.current?.click(), attach: () => fileRef.current?.click(), node };
}

/** A paper in miniature: the scanned photo when there is one, otherwise lines on a page (dark film for an X-ray). */
export function DocThumbT({ entry }: { entry: DocEntry }) {
  const img = loadDocFile(entry.doc.id)?.image;
  return (
    <span className={`t-thumb ${entry.cat}`} aria-hidden>
      {img ? (
        <img src={img} alt="" />
      ) : (
        <span className="t-thumb-paper">
          <b />
          <i />
          <i />
          <i className="s" />
          <i />
          <i className="s" />
        </span>
      )}
    </span>
  );
}
