// All Documents: every paper in the record, filtered by category chips, a menu (all, favourites, recently added,
// shared with a doctor) and a search. List and grid are one layout the cards glide between: each card is placed by
// hand, so switching views (or filtering) moves and resizes the same cards instead of swapping pages.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import DocPreview from "../components/DocPreview";
import Icon from "../components/Icon";
import { removeItem, restoreItem } from "../lib/edits";
import type { RecordDoc } from "../lib/types";
import { useTandem } from "./context";
import type { Key } from "./i18n";
import { byDate, CATS, docEntries, isCat, shortDate, useIdSet, type Cat, type DocEntry } from "./DocsData";
import { DIcon, GridIcon, Sliders } from "./DocsIcons";
import { DocThumbT, OverShell, useDocAdd } from "./DocsKit";

type View = "list" | "grid";
type Filter = "all" | "favorites" | "recent" | "shared";
type Box = { x: number; y: number; w: number; h: number };

const FILTERS: { id: Filter; label: Key }[] = [
  { id: "all", label: "allDocumentsFilter" },
  { id: "favorites", label: "favorites" },
  { id: "recent", label: "recentlyAdded" },
  { id: "shared", label: "sharedWithDoctor" },
];
const LIST_H = 76;
const LIST_GAP = 10;
const GRID_H = 142;
const GRID_GAP = 12;
const VIEW_KEY = "ti.tandem.docsView";

/** Squares unless the patient picked the list. */
function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

function layout(n: number, view: View, width: number): { boxes: Box[]; height: number } {
  if (view === "list") return { boxes: Array.from({ length: n }, (_, i) => ({ x: 0, y: i * (LIST_H + LIST_GAP), w: width, h: LIST_H })), height: n ? n * (LIST_H + LIST_GAP) - LIST_GAP : 0 };
  const w = (width - GRID_GAP) / 2;
  const rows = Math.ceil(n / 2);
  return { boxes: Array.from({ length: n }, (_, i) => ({ x: (i % 2) * (w + GRID_GAP), y: Math.floor(i / 2) * (GRID_H + GRID_GAP), w, h: GRID_H })), height: rows ? rows * (GRID_H + GRID_GAP) - GRID_GAP : 0 };
}

/** Close a popover on a tap anywhere outside it, or Escape. */
function useDismiss(open: boolean, close: () => void, inside: string) {
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !(e.target as Element).closest(inside) && close();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      window.removeEventListener("keydown", key);
    };
  }, [open, close, inside]);
}

/** Open/closing/closed, so a popover can play its exit before it unmounts. */
function usePop(ms = 180) {
  const [state, setState] = useState<"open" | "closing" | null>(null);
  const timer = useRef(0);
  const open = useCallback(() => {
    window.clearTimeout(timer.current);
    setState("open");
  }, []);
  const close = useCallback(() => {
    setState((s) => (s === "open" ? "closing" : s));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState(null), ms);
  }, [ms]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { state, open, close, isOpen: state === "open" };
}

export default function DocsAllScreen() {
  const { persona: p, go, params, t, uiLang } = useTandem();
  const add = useDocAdd();
  const [cat, setCat] = useState<Cat | null>(isCat(params.filter) ? params.filter : null);
  const [q, setQ] = useState(params.q || "");
  const [view, setViewState] = useState<View>(readView);
  const [filter, setFilter] = useState<Filter>("all");
  const [asc, setAsc] = useState(false);
  const [sortNote, setSortNote] = useState(0);
  const [favs, toggleFav] = useIdSet("fav", p.id);
  const [shared, toggleShared] = useIdSet("shared", p.id);
  const [preview, setPreview] = useState<RecordDoc | null>(null);
  const [undo, setUndo] = useState<DocEntry | null>(null);
  const drop = usePop(200);
  const [moreId, setMoreId] = useState<string | null>(null);
  const more = usePop(160);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  // While the cards change shape their words dip out, so text never slides across a thumbnail.
  const [morphing, setMorphing] = useState(0);
  useEffect(() => {
    if (!morphing) return;
    const h = window.setTimeout(() => setMorphing(0), 900);
    return () => window.clearTimeout(h);
  }, [morphing]);
  const setView = (v: View) => {
    if (v === view) return;
    setViewState(v);
    setMorphing((n) => n + 1);
    more.close();
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* storage unavailable */
    }
  };

  // A new filter or search handed over while this screen is already up.
  useEffect(() => {
    if (params.filter !== undefined) setCat(isCat(params.filter) ? params.filter : null);
    if (params.q !== undefined) setQ(params.q);
  }, [params]);

  // Arriving from a search on Documents: keep typing where it left off.
  useEffect(() => {
    if (!params.focus) return;
    const el = searchRef.current;
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [params.focus]);

  useEffect(() => {
    if (!sortNote) return;
    const h = window.setTimeout(() => setSortNote(0), 1500);
    return () => window.clearTimeout(h);
  }, [sortNote]);
  useEffect(() => {
    if (!undo) return;
    const h = window.setTimeout(() => setUndo(null), 5000);
    return () => window.clearTimeout(h);
  }, [undo]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const entries = useMemo(() => docEntries(p, t), [p, uiLang]);
  const words = q.trim().toLowerCase();
  const visible = useMemo(() => {
    let xs = entries.filter((e) => (!cat || e.cat === cat) && (!words || `${e.title} ${e.facility} ${e.doc.body} ${t(e.tag)}`.toLowerCase().includes(words)));
    if (filter === "favorites") xs = xs.filter((e) => favs.has(e.id));
    if (filter === "shared") xs = xs.filter((e) => shared.has(e.id));
    xs = [...xs].sort(byDate);
    if (filter === "recent") xs.sort((a, b) => Number(b.added) - Number(a.added));
    if (asc) xs.reverse();
    return xs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, cat, words, filter, favs, shared, asc]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { boxes, height } = layout(visible.length, view, width);

  // Cards that drop out (filtered or deleted) fade where they stood; the rest glide into the gaps.
  const last = useRef(new Map<string, { e: DocEntry; box: Box }>());
  const [ghosts, setGhosts] = useState<{ e: DocEntry; box: Box }[]>([]);
  const ids = visible.map((e) => e.id).join("|");
  useLayoutEffect(() => {
    const now = new Map(visible.map((e, i) => [e.id, { e, box: boxes[i] }]));
    const gone = [...last.current.values()].filter((x) => !now.has(x.e.id) && x.box);
    last.current = now;
    if (!gone.length) return;
    setGhosts((g) => [...g.filter((x) => !now.has(x.e.id)), ...gone]);
    window.setTimeout(() => setGhosts((g) => g.filter((x) => !gone.includes(x))), 320);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, view, width]);
  // The first cards rise in one after another; later arrivals just pop in.
  const settled = useRef(false);
  useEffect(() => {
    const h = window.setTimeout(() => (settled.current = true), 700);
    return () => window.clearTimeout(h);
  }, []);

  useDismiss(drop.isOpen, drop.close, ".t-docsall-filter");
  useDismiss(more.isOpen, more.close, ".t-docsall-more, .t-docsall-dots");

  const del = (e: DocEntry) => {
    more.close();
    e.remove.forEach((id) => removeItem(p.id, id));
    setUndo(e);
  };
  const restore = () => {
    undo?.remove.forEach((id) => restoreItem(p.id, id));
    setUndo(null);
  };

  const label = filter === "all" ? t("all") : t(FILTERS.find((f) => f.id === filter)!.label);
  const moreEntry = moreId ? visible.find((e) => e.id === moreId) : undefined;
  const moreBox = moreEntry ? boxes[visible.indexOf(moreEntry)] : undefined;
  const live = new Set(visible.map((e) => e.id));

  const empty = !visible.length && width > 0;
  const emptyText = words ? t("docsNoMatch", { q: q.trim() }) : filter === "favorites" ? t("docsNoFavorites") : filter === "shared" ? t("docsNoShared") : t("noDocuments");

  return (
    <>
      <header className="t-head t-docsall-head">
        <button className="t-back" onClick={() => go("docs")}>
          <Icon name="back" size={15} />
          {t("documents")}
        </button>
        <h1 className="t-title">{t("allDocuments")}</h1>
        <label className="t-search t-docsall-search">
          <DIcon name="search" size={20} />
          <input ref={searchRef} type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchDocuments")} aria-label={t("searchDocuments")} />
          {q && (
            <button className="t-docsall-clear" onClick={() => (setQ(""), searchRef.current?.focus())} aria-label={t("close")}>
              <Icon name="close" size={14} />
            </button>
          )}
        </label>
      </header>
      <div className="t-body t-docsall t-stagger">
        <div className="t-docsall-chips" role="group">
          {CATS.map((c) => (
            <button key={c.id} className={`t-chip t-docsall-chip${cat === c.id ? " on" : ""}`} aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? null : c.id)}>
              {t(c.label)}
            </button>
          ))}
        </div>

        <div className="t-docsall-bar">
          <div className="t-docsall-filter">
            <button className={`t-docsall-trigger${drop.isOpen ? " open" : ""}`} onClick={() => (drop.isOpen ? drop.close() : drop.open())} aria-haspopup="menu" aria-expanded={drop.isOpen}>
              <strong key={label}>{label}</strong>
              <span className="n">({visible.length})</span>
              <DIcon name="down" size={16} className="t-docsall-caret" />
            </button>
            {drop.state && (
              <div className={`t-docsall-menu${drop.state === "closing" ? " closing" : ""}`} role="menu">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    role="menuitemradio"
                    aria-checked={filter === f.id}
                    className={filter === f.id ? "on" : ""}
                    onClick={() => {
                      setFilter(f.id);
                      drop.close();
                    }}
                  >
                    {t(f.label)}
                    {filter === f.id && <Icon name="check" size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="t-docsall-views" role="radiogroup" style={{ "--i": view === "grid" ? 1 : 0 } as CSSProperties}>
            <button role="radio" aria-checked={view === "list"} className={view === "list" ? "on" : ""} onClick={() => setView("list")} aria-label={t("listView")}>
              <DIcon name="list" size={16} />
            </button>
            <button role="radio" aria-checked={view === "grid"} className={view === "grid" ? "on" : ""} onClick={() => setView("grid")} aria-label={t("gridView")}>
              <GridIcon size={15} />
            </button>
          </div>
          <button
            className="t-docsall-sort"
            onClick={() => {
              setAsc(!asc);
              setSortNote((n) => n + 1);
            }}
            aria-label={asc ? t("oldestFirst") : t("newestFirst")}
          >
            <Sliders size={20} flip={asc} />
          </button>
          {sortNote > 0 && (
            <span key={sortNote} className="t-docsall-note" role="status">
              {asc ? t("oldestFirst") : t("newestFirst")}
            </span>
          )}
        </div>

        <div ref={listRef} className={`t-docsall-items is-${view}${morphing ? ` morph-${morphing % 2}` : ""}`} style={{ height: empty ? 0 : height }}>
          {visible.map((e, i) => {
            const b = boxes[i];
            if (!b || !width) return null;
            return (
              <Card
                key={e.id}
                e={e}
                box={b}
                i={i}
                delay={settled.current ? 0.03 : 0.12 + i * 0.05}
                fav={favs.has(e.id)}
                date={shortDate(e.date, uiLang)}
                tag={t(e.tag)}
                onOpen={() => setPreview(e.doc)}
                onMore={() => {
                  if (more.isOpen && moreId === e.id) return more.close();
                  setMoreId(e.id);
                  more.open();
                }}
                menuOpen={more.isOpen && moreId === e.id}
                moreLabel={t("moreActions")}
              />
            );
          })}
          {ghosts
            .filter((g) => !live.has(g.e.id))
            .map((g) => (
              <Card key={`ghost-${g.e.id}`} e={g.e} box={g.box} i={0} delay={0} fav={favs.has(g.e.id)} date={shortDate(g.e.date, uiLang)} tag={t(g.e.tag)} ghost />
            ))}
          {more.state && moreEntry && moreBox && (
            <div
              className={`t-docsall-more${more.state === "closing" ? " closing" : ""}`}
              role="menu"
              style={{ top: moreBox.y + (view === "list" ? 54 : 108), right: width - moreBox.x - moreBox.w + 6 }}
            >
              <button role="menuitem" onClick={() => (more.close(), setPreview(moreEntry.doc))}>
                <DIcon name="open" size={17} />
                {t("open")}
              </button>
              <button role="menuitem" onClick={() => (more.close(), toggleFav(moreEntry.id))}>
                <DIcon name="star" size={17} className={favs.has(moreEntry.id) ? "filled" : ""} />
                {favs.has(moreEntry.id) ? t("unfavorite") : t("favorite")}
              </button>
              <button role="menuitem" onClick={() => (more.close(), toggleShared(moreEntry.id))}>
                <DIcon name="share" size={17} />
                {shared.has(moreEntry.id) ? t("unshare") : t("shareDoctor")}
              </button>
              {moreEntry.remove.length > 0 && (
                <button role="menuitem" className="danger" onClick={() => del(moreEntry)}>
                  <Icon name="trash" size={17} />
                  {t("delete")}
                </button>
              )}
            </div>
          )}
        </div>

        {empty && (
          <div key={`${cat}-${filter}-${!!words}`} className="t-docsall-empty">
            <span className="t-docsall-empty-art" aria-hidden>
              <DIcon name="doc" size={26} />
            </span>
            <strong>{emptyText}</strong>
            {!words && filter === "all" && (
              <>
                <span>{t("docsEmptyHint")}</span>
                <span className="t-docsall-empty-acts">
                  <button className="t-gold" onClick={add.scan}>
                    <DIcon name="scan" size={16} />
                    {t("scan")}
                  </button>
                  <button className="t-docsall-outline" onClick={add.attach}>
                    <DIcon name="clip" size={16} />
                    {t("upload")}
                  </button>
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {undo && (
        <div className="t-docsall-undo" role="status">
          <span>{t("removed", { name: undo.title.replace(/\s*\(.*\)/, "") })}</span>
          <button onClick={restore}>
            <Icon name="undo" size={16} />
            {t("undo")}
          </button>
        </div>
      )}
      {add.node}
      {preview && (
        <OverShell>
          <DocPreview doc={preview} onClose={() => setPreview(null)} />
        </OverShell>
      )}
    </>
  );
}

type CardProps = {
  e: DocEntry;
  box: Box;
  i: number;
  delay: number;
  fav: boolean;
  date: string;
  tag: string;
  onOpen?: () => void;
  onMore?: () => void;
  menuOpen?: boolean;
  ghost?: boolean;
  moreLabel?: string;
};

function Card({ e, box, i, delay, fav, date, tag, onOpen, onMore, menuOpen, ghost, moreLabel }: CardProps) {
  const style = { translate: `${box.x}px ${box.y}px`, width: box.w, height: box.h, "--d": `${delay}s`, "--md": `${Math.min(i, 8) * 0.022}s` } as CSSProperties;
  return (
    <div className={`t-docsall-card${ghost ? " ghost" : ""}${menuOpen ? " menu" : ""}`} style={style} aria-hidden={ghost || undefined} data-id={e.id}>
      <button className="t-docsall-hit" onClick={onOpen} tabIndex={ghost ? -1 : 0} aria-label={`${e.title}, ${tag}${date ? `, ${date}` : ""}`} />
      <DocThumbT entry={e} />
      <strong className="t-docsall-name">
        {fav && <DIcon name="star" size={13} className="filled fav" />}
        {e.title}
      </strong>
      <span className="t-docsall-meta">
        <span className="t-tag t-docsall-tag">{tag}</span>
        <span className="when">{date || e.facility}</span>
        {date && e.facility && <span className="where">· {e.facility}</span>}
      </span>
      <button className="t-docsall-dots" onClick={onMore} tabIndex={ghost ? -1 : 0} aria-haspopup="menu" aria-expanded={!!menuOpen} aria-label={moreLabel}>
        <Icon name="more" size={22} />
      </button>
    </div>
  );
}
