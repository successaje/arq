import { useId } from "react";

/** Irregular wax edge: a circle wobbled by a few harmonics, sampled once. */
const BLOB = (() => {
  const pts: string[] = [];
  const n = 72;
  for (let k = 0; k < n; k++) {
    const t = (k / n) * Math.PI * 2;
    const r = 54 + 2.6 * Math.sin(5 * t) + 1.8 * Math.sin(9 * t + 1.3) + 1.2 * Math.sin(14 * t + 0.4);
    pts.push(`${(60 + r * Math.cos(t)).toFixed(2)},${(60 + r * Math.sin(t)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
})();

/**
 * The Arq wax seal: the mark pressed into wax, with the ring text that says what
 * the seal attests. Decorative; give it a label where it carries meaning.
 */
export function WaxSeal({ size = 120, label, ringText = "WITNESSED · QORECHAIN · ML-DSA-87 · " }: { size?: number; label?: string; ringText?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <radialGradient id={`${id}-wax`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#f2a184" />
          <stop offset="0.45" stopColor="#cf5a33" />
          <stop offset="1" stopColor="#7f2812" />
        </radialGradient>
        <radialGradient id={`${id}-pool`} cx="50%" cy="50%" r="50%">
          <stop offset="0.7" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>
        <path id={`${id}-ring`} d="M60,60 m-40,0 a40,40 0 1,1 80,0 a40,40 0 1,1 -80,0" />
      </defs>
      <path d={BLOB} fill={`url(#${id}-wax)`} />
      <path d={BLOB} fill={`url(#${id}-pool)`} />
      {/* Embossed ring: a shadow line and a highlight line, offset. */}
      <circle cx="60.8" cy="60.8" r="33" fill="none" stroke="#5c1c0b" strokeOpacity="0.55" strokeWidth="1.6" />
      <circle cx="59.4" cy="59.4" r="33" fill="none" stroke="#ffd2bf" strokeOpacity="0.45" strokeWidth="1.1" />
      <text fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="7.4" letterSpacing="1.2" fill="#ffe3d6" fillOpacity="0.82">
        <textPath href={`#${id}-ring`} textLength={248} lengthAdjust="spacing">
          {ringText}
        </textPath>
      </text>
      <g transform="translate(60 60)" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <g transform="translate(1 1)" stroke="#5c1c0b" strokeOpacity="0.6" strokeWidth="5">
          <path d="M-11 13V-2a11 11 0 0 1 22 0v15" />
          <path d="M-15 13h30" />
        </g>
        <g stroke="#ffe7dc" strokeOpacity="0.92" strokeWidth="4.4">
          <path d="M-11 13V-2a11 11 0 0 1 22 0v15" />
          <path d="M-15 13h30" />
        </g>
      </g>
    </svg>
  );
}
