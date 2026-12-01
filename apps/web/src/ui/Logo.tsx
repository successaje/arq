/**
 * The Arq mark: an arch (the "q" of Arq, and an archive's doorway) pressed into a
 * wax seal. Single colour; inherits currentColor except the seal ring.
 */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <circle cx="16" cy="16" r="14.5" fill="var(--seal)" />
      <circle cx="16" cy="16" r="11.25" stroke="var(--on-ink, #fff)" strokeOpacity="0.35" strokeWidth="1" />
      <path
        d="M10.5 22.5V15a5.5 5.5 0 0 1 11 0v7.5"
        stroke="var(--on-ink, #fff)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M8.5 22.5h15" stroke="var(--on-ink, #fff)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <LogoMark size={size} />
      <span style={{ fontFamily: "var(--font-display)", fontSize: size * 0.92, letterSpacing: "-0.02em", lineHeight: 1 }}>Arq</span>
    </span>
  );
}
