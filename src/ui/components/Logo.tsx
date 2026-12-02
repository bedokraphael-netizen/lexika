import { memo } from 'preact/compat';

const star = (cx: number, cy: number, long: number, short: number, inner: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
    const r = i % 4 === 0 ? long : i % 2 === 0 ? short : inner;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
};
const BIG = star(50, 50, 40, 22, 8);
const SMALL = star(50, 50, 27, 15, 5.5);

/** The Lexika compass-rose medallion (same emblem as the card back and the boosters). */
export const Emblem = memo(function Emblem({ title }: { title?: string }) {
  return (
    <svg viewBox="0 0 100 100" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : 'true'}>
      <defs>
        <linearGradient id="lx-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffffff" /><stop offset=".35" stop-color="#9fb0e6" /><stop offset=".6" stop-color="#ffffff" /><stop offset="1" stop-color="#7d8bd0" />
        </linearGradient>
        <radialGradient id="lx-disc" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#3c62ff" /><stop offset="1" stop-color="#0b1240" /></radialGradient>
        <radialGradient id="lx-core" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff2c4" /><stop offset=".55" stop-color="#f2b53c" /><stop offset="1" stop-color="#a86a10" /></radialGradient>
      </defs>
      <circle cx="50" cy="50" r="47" fill="url(#lx-disc)" stroke="url(#lx-ring)" stroke-width="5" />
      <circle cx="50" cy="50" r="41" fill="none" stroke="#c9d4ff" stroke-opacity=".45" stroke-width="1" stroke-dasharray="1.5 3.5" />
      <polygon points={BIG} fill="url(#lx-ring)" />
      <polygon points={SMALL} fill="#1b2a8f" stroke="#e6ecff" stroke-width="1.2" />
      <circle cx="50" cy="50" r="13" fill="url(#lx-core)" stroke="#fff6d8" stroke-width="1.6" />
      <text x="50" y="56.5" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="17" fill="#3a2404">L</text>
    </svg>
  );
});

export function Logo() {
  return <span class="logo" aria-label="Lexika"><Emblem /><b aria-hidden="true">LEXIKA</b></span>;
}
