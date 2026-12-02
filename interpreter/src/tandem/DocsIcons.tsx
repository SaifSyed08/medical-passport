// Line icons the Documents screens need beyond the shared set (same 24px grid and 1.8 stroke as Icon).
const PATHS: Record<string, string> = {
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z M20 20l-4.2-4.2",
  scan: "M4 8.5V6a2 2 0 0 1 2-2h2.5 M15.5 4H18a2 2 0 0 1 2 2v2.5 M20 15.5V18a2 2 0 0 1-2 2h-2.5 M8.5 20H6a2 2 0 0 1-2-2v-2.5 M9 9h6v6H9z",
  clip: "M19.5 11.2l-7.6 7.6a5 5 0 0 1-7.1-7.1l7.9-7.9a3.3 3.3 0 0 1 4.7 4.7l-7.9 7.9a1.6 1.6 0 0 1-2.3-2.3l7.3-7.3",
  pencil: "M4 20h4L19.5 8.5a2.1 2.1 0 0 0-4-4L4 16z M13.5 6.5l4 4",
  layers: "M12 4 3.5 8.2 12 12.4l8.5-4.2z M3.5 12 12 16.2l8.5-4.2 M3.5 15.8 12 20l8.5-4.2",
  list: "M5 7h14 M5 12h14 M5 17h14",
  down: "M6.5 9.5 12 15l5.5-5.5",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  download: "M12 4v10.5 M7.5 10 12 14.5l4.5-4.5 M5 19.5h14",
  star: "M12 4.2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.6l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z",
  open: "M14 4h6v6 M20 4l-8.5 8.5 M18 13.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5.5",
  share: "M12 15V4.5 M8 8.5l4-4 4 4 M6 12.5v6A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5v-6",
  doc: "M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V4a.5.5 0 0 1 .5-.5Z M14 3.5V7.5h4",
};

export function DIcon({ name, size = 20, className = "" }: { name: keyof typeof PATHS; size?: number; className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Four filled squares. */
export function GridIcon({ size = 16 }: { size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden>
      <rect x="4" y="4" width="7" height="7" rx="1.6" />
      <rect x="13" y="4" width="7" height="7" rx="1.6" />
      <rect x="4" y="13" width="7" height="7" rx="1.6" />
      <rect x="13" y="13" width="7" height="7" rx="1.6" />
    </svg>
  );
}

/** Two slider rails; `flip` slides the knobs to the other ends (the sort order turning over). */
export function Sliders({ size = 20, flip = false }: { size?: number; flip?: boolean }) {
  return (
    <svg className={`icon t-sliders${flip ? " flip" : ""}`} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
      <path d="M4 8h16 M4 16h16" opacity=".9" />
      <g className="k1">
        <path d="M15 5.5v5" strokeWidth={2.2} />
      </g>
      <g className="k2">
        <path d="M9 13.5v5" strokeWidth={2.2} />
      </g>
    </svg>
  );
}
