// The Tandem logo (Saif's mark, interpreter/src/components/TandemLogo.tsx): a heavy T with a plane flying through its
// crossbar, cut out of the letter. Drawn in currentColor, so it takes the colour of the text around it.
const PLANE = "M22 12c0 .7-.8 1-1.6 1H15l-4.6 7H8.6l2.6-7H6.4l-1.8 2.2H3.2l1-3.2-1-3.2h1.4L6.4 11h4.8L8.6 4h1.8L15 11h5.4c.8 0 1.6.3 1.6 1z";

export function TandemMark({ size = 26, className }: { size?: number; className?: string }) {
  // One shared id: every copy of the mask is identical, so marks on the same page can share it (no hook: server pages use this).
  const id = "tandem-mark-cut";
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" focusable="false">
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48">
          <rect width="48" height="48" fill="#fff" />
          <g transform="translate(17 13) rotate(-30) scale(1.25)"><path d={PLANE} fill="#000" stroke="#000" strokeWidth="2.2" strokeLinejoin="round" /></g>
        </mask>
      </defs>
      <g mask={`url(#${id})`}><path d="M5 7.5h38v11H30.5V43h-13V18.5H5z" /></g>
      <g transform="translate(17 13) rotate(-30) scale(1.25)"><path d={PLANE} /></g>
    </svg>
  );
}
