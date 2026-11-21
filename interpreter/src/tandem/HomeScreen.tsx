// Tandem's Home: three shortcuts on white over the arch, and the patient's Medical ID waiting in the navy below.
// Swiping up pulls the ID up: it follows the finger, snaps with a spring, and the arch rides along with it.
// Everything that moves reads one number (--p, 0 shut to 1 open) so a drag costs one style write per frame.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from "react";
import Icon from "../components/Icon";
import { TandemMark, TandemWordmark } from "../components/TandemLogo";
import ManualAdd from "../components/ManualAdd";
import { useTandem } from "./context";
import { HomeCardBody, HomeIdRow, GearIcon, placeLine } from "./HomeCard";

// Coming back lands where you left (and the copy that slides out keeps the state it had).
let lastOpen = false;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

type Geo = { archC: number; archE: number; travel: number };

export default function HomeScreen() {
  const { persona, go, t, tl, first, setArch, openSettings, route, uiLang, setUiLang, localLang } = useTandem();
  const active = route === "home";
  const [open, setOpen] = useState(lastOpen);
  const [adding, setAdding] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pRef = useRef(lastOpen ? 1 : 0);
  const geo = useRef<Geo>({ archC: 560, archE: -60, travel: 450 });
  const anim = useRef(0);

  const archAt = (p: number) => Math.round(lerp(geo.current.archC, geo.current.archE, p));

  // One frame of the drawer at progress p.
  const apply = useCallback(
    (p: number, instant = true) => {
      pRef.current = p;
      const el = rootRef.current;
      if (!el) return;
      el.style.setProperty("--p", p.toFixed(4));
      // the white sheet comes up late, and the words on it turn navy only once it is under them
      el.style.setProperty("--s", clamp((p - 0.36) / 0.64, 0, 1.08).toFixed(4));
      el.style.setProperty("--q", clamp((p - 0.76) / 0.2).toFixed(4));
      // the status bar turns white once the navy reaches it
      if (archAt(p) < 40) el.dataset.up = "";
      else delete el.dataset.up;
      if (active) setArch(archAt(p), instant);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, setArch],
  );

  const finish = useCallback(
    (target: number) => {
      apply(target, false);
      lastOpen = target === 1;
      setOpen(target === 1);
    },
    [apply],
  );

  // Spring from where it is to 0 or 1, starting with the finger's speed (progress per second).
  const settle = useCallback(
    (target: number, v0 = 0) => {
      cancelAnimationFrame(anim.current);
      if (target === 0) scrollRef.current?.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
      if (reducedMotion()) return finish(target);
      let p = pRef.current;
      let v = v0;
      let last = performance.now();
      const k = 230;
      const c = 2 * Math.sqrt(k) * 0.74;
      const step = (now: number) => {
        const dt = Math.min(0.034, (now - last) / 1000) / 4;
        last = now;
        for (let i = 0; i < 4; i++) {
          v += (-k * (p - target) - c * v) * dt;
          p += v * dt;
        }
        if (Math.abs(p - target) < 0.0012 && Math.abs(v) < 0.03) return finish(target);
        apply(p);
        anim.current = requestAnimationFrame(step);
      };
      anim.current = requestAnimationFrame(step);
    },
    [apply, finish],
  );

  // Where everything sits: shut positions come from the phone's height, open ones from the CSS.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => {
      const H = el.clientHeight;
      const topEnd = (topRef.current?.offsetTop || 0) + (topRef.current?.offsetHeight || 0);
      const sheetTop = sheetRef.current?.offsetTop || 70;
      const archC = Math.round(Math.max(H * 0.645, topEnd + 104));
      const cardTopC = archC + 100;
      const cardTopE = sheetTop + 137;
      const cardBotC = Math.min(archC + 249, H - 24);
      const cardBotE = H - 14;
      geo.current = { archC, archE: -60, travel: Math.max(160, cardTopC - cardTopE) };
      const set = (k: string, v: number) => el.style.setProperty(k, `${Math.round(v)}px`);
      set("--dy-grip", archC + 12 - (sheetTop + 17));
      set("--dy-greet", archC + 42 - (sheetTop + 72));
      set("--dy-card", cardTopC - cardTopE);
      set("--db-card", cardBotE - cardBotC);
      set("--dy-sheet", H - sheetTop + 40);
      set("--hint-top", archC - 94);
      apply(pRef.current, false);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [apply]);

  // Hand the arch back when Home goes away; settle it (with easing) once it is ours.
  useEffect(() => {
    if (!active) return;
    setArch(archAt(pRef.current));
    return () => {
      cancelAnimationFrame(anim.current);
      setArch(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, setArch]);

  // ---- the drag ----
  const drag = useRef<{ id: number; y0: number; x0: number; p0: number; on: boolean; samples: [number, number][] } | null>(null);
  const moved = useRef(false);

  const onPointerDown = (e: RPointerEvent) => {
    if (e.button !== 0 || adding) return;
    moved.current = false;
    drag.current = { id: e.pointerId, y0: e.clientY, x0: e.clientX, p0: pRef.current, on: false, samples: [[e.timeStamp, e.clientY]] };
  };

  const onPointerMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y0;
    if (!d.on) {
      if (Math.abs(dy) < 6 || Math.abs(dy) < Math.abs(e.clientX - d.x0)) return;
      const inScroll = scrollRef.current?.contains(e.target as Node);
      // inside the open card, scrolling wins unless it is already at the top and the finger goes down
      if (d.p0 > 0.5 && inScroll && (dy < 0 || (scrollRef.current?.scrollTop || 0) > 0)) {
        drag.current = null;
        return;
      }
      d.on = true;
      d.y0 = e.clientY;
      d.p0 = pRef.current;
      cancelAnimationFrame(anim.current);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      rootRef.current?.classList.add("dragging");
    }
    moved.current = true;
    let p = d.p0 - (e.clientY - d.y0) / geo.current.travel;
    // past either end it gives, but only a little
    if (p > 1) p = 1 + (p - 1) * 0.22;
    if (p < 0) p = p * 0.22;
    apply(p);
    d.samples.push([e.timeStamp, e.clientY]);
    if (d.samples.length > 6) d.samples.shift();
  };

  const onPointerUp = (e: RPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.on || d.id !== e.pointerId) return;
    rootRef.current?.classList.remove("dragging");
    const s = d.samples;
    const [t0, y0] = s[0];
    const [t1, y1] = s[s.length - 1];
    const vpx = t1 > t0 ? (y1 - y0) / (t1 - t0) : 0; // px per ms, down is positive
    const p = pRef.current;
    const target = Math.abs(vpx) > 0.35 ? (vpx < 0 ? 1 : 0) : p > 0.5 ? 1 : 0;
    settle(target, clamp((-vpx * 1000) / geo.current.travel, -9, 9));
  };

  // a finger on a touch screen: keep the page from scrolling while the drawer is being dragged
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const tm = (e: TouchEvent) => drag.current?.on && e.cancelable && e.preventDefault();
    el.addEventListener("touchmove", tm, { passive: false });
    return () => el.removeEventListener("touchmove", tm);
  }, []);

  // a wheel or trackpad opens and closes it too
  const wheelAt = useRef(0);
  const onWheel = (e: RWheelEvent) => {
    if (adding || drag.current?.on || e.timeStamp - wheelAt.current < 600) return;
    if (!open && e.deltaY > 24) {
      wheelAt.current = e.timeStamp;
      settle(1, 2);
    } else if (open && e.deltaY < -24 && (scrollRef.current?.scrollTop || 0) <= 0) {
      wheelAt.current = e.timeStamp;
      settle(0, -2);
    }
  };

  useEffect(() => {
    if (!open || !active) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && !adding && settle(0);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, active, adding, settle]);

  const sameLang = persona.language === localLang;

  return (
    <div
      ref={rootRef}
      className={`t-home${open ? " open" : ""}`}
      style={{ ["--p" as string]: pRef.current }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onClickCapture={(e) => {
        if (moved.current) {
          e.stopPropagation();
          e.preventDefault();
          moved.current = false;
        }
      }}
    >
      {/* shut: the white half */}
      <div className="t-home-top" ref={topRef} inert={open} aria-hidden={open}>
        <div className="t-stagger">
          <div className="t-home-brand">
            <TandemWordmark size={38} />
            <button className="t-home-gear" onClick={openSettings} aria-label={t("settings")}>
              <GearIcon />
            </button>
          </div>
          <button className="t-home-link" onClick={() => go("meds")}>
            <span>{t("findMedicine")}</span>
            <Icon name="chevron" size={18} />
          </button>
          <button className="t-home-link" onClick={() => go("interpret")}>
            <span>{t("interpretVisit")}</span>
            <Icon name="chevron" size={18} />
          </button>
          <button className="t-home-link" onClick={() => go("docs")}>
            <span>{t("viewDocuments")}</span>
            <Icon name="chevron" size={18} />
          </button>
        </div>
      </div>
      <button className="t-home-hint" onClick={() => settle(1, 1.5)} inert={open} tabIndex={open ? -1 : 0}>
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
          <path d="M7 14.5l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>{t("swipeUp")}</span>
      </button>

      {/* open: the white sheet the ID sits on */}
      <div className="t-home-sheet" ref={sheetRef} aria-hidden />

      <button className="t-home-grip" onClick={() => settle(open ? 0 : 1, open ? -1.5 : 1.5)} aria-label={open ? t("swipeDown") : t("swipeUp")} aria-expanded={open}>
        <span />
      </button>

      <div className="t-home-greet">
        <div className="t-home-greet-row">
          <h1 className="t-home-hello">{tl("hello", { name: first })}</h1>
          {!sameLang && (
            <div className="t-seg t-home-lang" style={{ ["--i" as string]: uiLang === localLang ? 1 : 0 }} inert={!open}>
              {[persona.language, localLang].map((l) => (
                <button key={l} className={uiLang === l ? "on" : ""} onClick={() => setUiLang(l)} aria-pressed={uiLang === l}>
                  {langLabel(l, uiLang)}
                </button>
              ))}
            </div>
          )}
        </div>
        <p className="t-home-place">
          <Icon name="pin" size={11} />
          {placeLine(persona)}
        </p>
      </div>

      {/* the Medical ID: one card that grows from a peek into the whole record */}
      <div className="t-home-cardbg" aria-hidden />
      <div className="t-home-card" ref={scrollRef} role="region" aria-label={t("medicalId")}>
        <HomeIdRow persona={persona} onOpen={open ? undefined : () => settle(1, 1.5)} />
        <div inert={!open}>
          <HomeCardBody onAddAllergy={() => setAdding(true)} />
        </div>
      </div>
      <div className="t-home-mini">
        <button className="t-home-mini-btn top" onClick={() => (open ? settle(0) : settle(1, 1.5))} aria-label={open ? t("swipeDown") : t("swipeUp")}>
          <TandemMark size={13} />
        </button>
        <button className="t-home-mini-btn" onClick={() => go("interpret")} aria-label={t("interpretVisit")}>
          <Icon name="mic" size={12} />
        </button>
        <button className="t-home-mini-btn" onClick={() => go("docs")} aria-label={t("viewDocuments")}>
          <Icon name="doc" size={12} />
        </button>
      </div>

      {adding && <ManualAdd persona={persona} section="allergy" onDone={() => setAdding(false)} onClose={() => setAdding(false)} />}
    </div>
  );
}

// "English", "Spanish" in the app's language (Intl knows the names), capitalised for a button.
function langLabel(code: string, ui: string) {
  try {
    const n = new Intl.DisplayNames([ui], { type: "language" }).of(code) || code;
    return n[0].toLocaleUpperCase(ui) + n.slice(1);
  } catch {
    return code;
  }
}
