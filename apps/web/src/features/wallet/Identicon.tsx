/**
 * A small seal for an account: a 4×4 lattice of marks, mirrored, coloured from
 * the address bytes. Same address, same seal, everywhere in the app.
 */
export function Identicon({ address, size = 24 }: { address: string; size?: number }) {
  const hex = address.replace(/^0x/i, "").toLowerCase().padEnd(40, "0");
  const byte = (i: number) => parseInt(hex.slice((i * 2) % 40, (i * 2) % 40 + 2), 16) || 0;
  const hue = Math.round((byte(0) / 255) * 360);
  const hue2 = (hue + 40 + (byte(1) % 80)) % 360;
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 2; x++) {
      if (byte(2 + y * 2 + x) % 3 !== 0) {
        cells.push({ x, y }, { x: 3 - x, y });
      }
    }
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: "none", borderRadius: "50%" }}>
      <defs>
        <linearGradient id={`ic-${hex.slice(0, 8)}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 52% 46%)`} />
          <stop offset="1" stopColor={`hsl(${hue2} 48% 32%)`} />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="12" fill={`url(#ic-${hex.slice(0, 8)})`} />
      {cells.map(({ x, y }) => (
        <circle key={`${x}-${y}`} cx={6 + x * 4} cy={6 + y * 4} r={1.35} fill="#fff" fillOpacity={0.88} />
      ))}
    </svg>
  );
}
