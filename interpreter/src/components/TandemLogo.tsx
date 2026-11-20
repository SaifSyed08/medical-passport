// Tandem's mark: a heavy T with a plane flying through its crossbar (cut out of the letter, so it works on any colour).
let maskSeq = 0;

const PLANE = "M22 12c0 .7-.8 1-1.6 1H15l-4.6 7H8.6l2.6-7H6.4l-1.8 2.2H3.2l1-3.2-1-3.2h1.4L6.4 11h4.8L8.6 4h1.8L15 11h5.4c.8 0 1.6.3 1.6 1z";

export function TandemMark({ size = 30, className = "" }: { size?: number; className?: string }) {
  // Each mark needs its own mask id: two marks on one page must not share one.
  const id = `tmk${++maskSeq}`;
  return (
    <svg className={`tandem-mark ${className}`} viewBox="0 0 48 48" width={size} height={size} aria-hidden>
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48">
          <rect width="48" height="48" fill="#fff" />
          {/* the plane, with a hairline of clearance so it reads as flying through */}
          <g transform="translate(17 13) rotate(-30) scale(1.25)">
            <path d={PLANE} fill="#000" stroke="#000" strokeWidth="2.2" strokeLinejoin="round" />
          </g>
        </mask>
      </defs>
      <g mask={`url(#${id})`} fill="currentColor">
        <path d="M5 7.5h38v11H30.5V43h-13V18.5H5z" />
      </g>
      <g transform="translate(17 13) rotate(-30) scale(1.25)">
        <path d={PLANE} fill="currentColor" />
      </g>
    </svg>
  );
}

/** "Tandem", with the mark standing in for the T. */
export function TandemWordmark({ size = 34 }: { size?: number }) {
  return (
    <span className="wordmark tandem" aria-label="Tandem">
      <TandemMark size={size} />
      <span className="tandem-word" aria-hidden>
        andem
      </span>
    </span>
  );
}

/** The same mark as an SVG data URL, for the browser tab icon. */
export const TANDEM_ICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#0b1d5a"/><path d="M9 11h30v8.6H29.2V39H18.8V19.6H9z" fill="#fff"/><g transform="translate(23.5 8) rotate(-32) scale(.88)"><path d="${PLANE}" fill="#f2c14e" stroke="#0b1d5a" stroke-width="2"/></g></svg>`,
  );
