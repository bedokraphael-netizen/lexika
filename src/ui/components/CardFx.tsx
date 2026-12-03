/**
 * Themed effects, by card type and scaled by rarity (Rare = a touch, Légendaire = everything).
 * Drawn as one SVG over the card in card units (100 × 139.7, the 63:88 card), placed only on
 * the frame and around the picture so the text always stays clear. Super rares and above also
 * get a layer of themed particles floating *in front of* the card in real 3D (Fx3D).
 */
import type { JSX } from 'preact';
import type { CardType } from '../../domain/cardType';

const H = 139.7;
/** Picture window, in card units. */
const A = { x: 5.8, y: 16, w: 88.4, h: 60.5 };
const ax2 = A.x + A.w, ay2 = A.y + A.h, acx = A.x + A.w / 2, acy = A.y + A.h / 2;

const star4 = (x: number, y: number, r: number, fill: string, cls = '') =>
  <path class={cls} fill={fill} d={`M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z`} />;
const leaf = (x: number, y: number, s: number, rot: number, fill: string) =>
  <path fill={fill} transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} d="M0 0C2-3 6-3.5 8-1 6 1.5 2 2 0 0Z" />;

type Fx = (lv: number, c: { a: string; b: string; w: string }) => JSX.Element[];

const FX: Record<string, Fx> = {
  culture(lv, c) {
    const out: JSX.Element[] = [];
    // film perforations running down both frame edges
    for (let y = 6; y < H - 6; y += 4.2) out.push(<rect x="0.55" y={y} width="1.7" height="2.3" rx="0.4" fill={c.w} opacity={lv >= 2 ? 0.9 : 0.6} />, <rect x="97.75" y={y} width="1.7" height="2.3" rx="0.4" fill={c.w} opacity={lv >= 2 ? 0.9 : 0.6} />);
    if (lv >= 2) {
      // two spotlights crossing over the picture from its lower corners
      out.push(
        <g class="fx-sway" style="transform-origin: 8% 55%"><polygon points={`${A.x},${ay2} ${A.x + 22},${A.y - 4} ${A.x + 44},${A.y - 4}`} fill="url(#fx-beam)" /></g>,
        <g class="fx-sway rev" style="transform-origin: 92% 55%"><polygon points={`${ax2},${ay2} ${ax2 - 22},${A.y - 4} ${ax2 - 44},${A.y - 4}`} fill="url(#fx-beam)" /></g>,
      );
      out.push(star4(A.x + 4, A.y + 3, 2.4, c.w, 'fx-tw'), star4(ax2 - 5, A.y + 6, 1.8, c.w, 'fx-tw d2'));
    }
    if (lv >= 3) {
      // a film strip slashing across the top-right corner of the picture, over the frame
      out.push(<g transform={`rotate(-28 ${ax2 - 6} ${A.y + 4})`}>
        <rect x={ax2 - 30} y={A.y + 1} width="46" height="7.4" fill="#111" opacity="0.92" />
        {Array.from({ length: 10 }, (_, i) => <rect x={ax2 - 29 + i * 4.6} y={A.y + 1.7} width="2.4" height="1.5" fill={c.w} />)}
        {Array.from({ length: 10 }, (_, i) => <rect x={ax2 - 29 + i * 4.6} y={A.y + 5.8} width="2.4" height="1.5" fill={c.w} />)}
        {Array.from({ length: 4 }, (_, i) => <rect x={ax2 - 27 + i * 11} y={A.y + 3.5} width="9" height="2" fill={c.a} opacity="0.85" />)}
      </g>);
      out.push(star4(A.x + 10, ay2 - 4, 2.6, c.w, 'fx-tw d3'), star4(acx, A.y - 1.5, 2.2, c.w, 'fx-tw d4'));
    }
    return out;
  },
  sport(lv, c) {
    const out: JSX.Element[] = [];
    // speed lines breaking out of the picture's top-right corner
    for (let i = 0; i < 3 + lv; i++) out.push(<line x1={ax2 - 2 - i * 3.2} y1={A.y - 2.5 + i * 0.4} x2={ax2 + 4 - i * 3.2} y2={A.y - 7 + i * 0.4} stroke={c.w} stroke-width="1.1" stroke-linecap="round" opacity="0.9" />);
    if (lv >= 2) {
      // a speed burst around the picture's rim
      for (let i = 0; i < 40; i++) {
        const t = (i / 40) * Math.PI * 2, r1 = 30, r2 = 37 + (i % 3) * 3;
        out.push(<line x1={acx + Math.cos(t) * r1 * 1.5} y1={acy + Math.sin(t) * r1} x2={acx + Math.cos(t) * r2 * 1.5} y2={acy + Math.sin(t) * r2} stroke={i % 2 ? c.w : c.a} stroke-width="0.7" opacity="0.55" class="fx-pulse" />);
      }
    }
    if (lv >= 3) {
      // stadium floodlights flaring at the top corners
      for (const x of [A.x + 3, ax2 - 3]) {
        out.push(<circle cx={x} cy={A.y - 1} r="9" fill="url(#fx-flare)" class="fx-flare" />, star4(x, A.y - 1, 6, c.w));
        out.push(<g opacity="0.9">{[0, 1, 2].map((k) => <rect x={x - 3.6 + k * 2.6} y={A.y - 4.4} width="1.8" height="1.6" rx="0.3" fill={c.w} />)}</g>);
      }
      for (let i = 0; i < 4; i++) out.push(<line x1="2" y1={ay2 + 3 + i * 1.8} x2={30 - i * 5} y2={ay2 + 3 + i * 1.8} stroke={c.a} stroke-width="0.8" opacity="0.6" />);
    }
    return out;
  },
  nature(lv, c) {
    const out: JSX.Element[] = [];
    // leafy sprigs growing over the picture corners
    out.push(leaf(A.x - 1, ay2 - 2, 0.9, -40, c.a), leaf(A.x + 1, ay2 + 0.5, 0.8, -10, c.b), leaf(ax2 + 1, A.y + 2, 0.9, 140, c.a), leaf(ax2 - 1, A.y - 0.5, 0.8, 170, c.b));
    if (lv >= 2) {
      // a vine wrapping the left and top edges of the picture
      out.push(<path d={`M${A.x - 1.5} ${ay2} C${A.x - 4} ${acy + 10} ${A.x + 2} ${acy} ${A.x - 1.5} ${A.y + 8} S${A.x + 12} ${A.y - 4} ${acx} ${A.y - 1.5}`} fill="none" stroke={c.b} stroke-width="1.1" stroke-linecap="round" />);
      [[A.x - 2.5, acy + 12, -70], [A.x - 1, acy - 4, -110], [A.x + 6, A.y - 2.5, -160], [A.x + 18, A.y - 3, 160], [acx - 8, A.y - 2.2, 200]].forEach(([x, y, r]) => out.push(leaf(x, y, 0.75, r, c.a)));
    }
    if (lv >= 3) {
      out.push(<path d={`M${ax2 + 1.5} ${A.y} C${ax2 + 4} ${acy - 10} ${ax2 - 2} ${acy} ${ax2 + 1.5} ${ay2 - 8} S${ax2 - 12} ${ay2 + 4} ${acx} ${ay2 + 1.5}`} fill="none" stroke={c.b} stroke-width="1.1" stroke-linecap="round" />);
      [[ax2 + 2.5, acy - 12, 110], [ax2 + 1, acy + 4, 70], [ax2 - 6, ay2 + 2.5, 20], [ax2 - 18, ay2 + 3, -20]].forEach(([x, y, r]) => out.push(leaf(x, y, 0.75, r, c.a)));
      [[A.x + 1, A.y + 1], [ax2 - 1, ay2 - 1], [acx + 12, A.y - 2]].forEach(([x, y]) => out.push(<g class="fx-tw">{[0, 72, 144, 216, 288].map((r) => <ellipse cx={x} cy={y - 1.3} rx="0.8" ry="1.4" fill={c.w} transform={`rotate(${r} ${x} ${y})`} />)}<circle cx={x} cy={y} r="0.7" fill="#ffd54a" /></g>));
      out.push(<polygon points={`${acx - 6},${A.y} ${acx + 6},${A.y} ${acx + 30},${ay2} ${acx - 30},${ay2}`} fill="url(#fx-beam)" opacity="0.5" />);
    }
    return out;
  },
  science(lv, c) {
    const out: JSX.Element[] = [];
    // circuit traces in the frame corners
    const trace = (x: number, y: number, sx: number, sy: number) => <g stroke={c.w} stroke-width="0.6" fill="none" opacity="0.85"><path d={`M${x} ${y + sy * 10} V${y + sy * 4} L${x + sx * 4} ${y} H${x + sx * 12}`} /><circle cx={x + sx * 12} cy={y} r="0.9" fill={c.w} /><circle cx={x} cy={y + sy * 10} r="0.9" fill={c.w} /></g>;
    out.push(trace(2, 2.2, 1, 1), trace(98, H - 2.2, -1, -1));
    if (lv >= 2) {
      out.push(<g class="fx-spin" style={`transform-origin: ${acx}% ${(acy / H) * 100}%`}>
        <ellipse cx={acx} cy={acy} rx="50" ry="13" fill="none" stroke={c.w} stroke-width="0.6" opacity="0.8" transform={`rotate(-18 ${acx} ${acy})`} />
        <circle cx={acx + 47.5} cy={acy - 15} r="1.4" fill={c.w} />
      </g>);
    }
    if (lv >= 3) {
      out.push(<g class="fx-spin rev" style={`transform-origin: ${acx}% ${(acy / H) * 100}%`}>
        <ellipse cx={acx} cy={acy} rx="50" ry="13" fill="none" stroke={c.a} stroke-width="0.6" opacity="0.85" transform={`rotate(32 ${acx} ${acy})`} />
        <circle cx={acx - 42} cy={acy - 26} r="1.2" fill={c.a} />
      </g>);
      for (let x = A.x; x <= ax2; x += 6) out.push(<line x1={x} y1={ay2 + 1.5} x2={x} y2={ay2 + 4} stroke={c.w} stroke-width="0.3" opacity="0.6" />);
      [[A.x + 3, A.y + 3], [ax2 - 4, A.y + 9], [A.x + 9, ay2 - 4]].forEach(([x, y], i) => out.push(star4(x, y, 1.6, c.w, `fx-tw d${i + 1}`)));
    }
    return out;
  },
  histoire(lv, c) {
    const out: JSX.Element[] = [];
    // laurel branches beneath the picture
    const branch = (dir: 1 | -1, n: number) => <g>{Array.from({ length: n }, (_, i) => leaf(acx - dir * (3 + i * 3.4), ay2 + 0.8 - i * 0.6, 0.6, dir === 1 ? 200 - i * 6 : -20 + i * 6, i % 2 ? c.a : c.b))}</g>;
    out.push(branch(1, 3 + lv * 2), branch(-1, 3 + lv * 2));
    if (lv >= 2) {
      // fluted columns standing on both sides of the frame
      for (const x of [0.4, 97.2]) out.push(<g fill={c.w} opacity="0.85"><rect x={x} y={A.y - 3} width="2.4" height="1.2" /><rect x={x + 0.3} y={A.y - 1.8} width="1.8" height={A.h + 3} /><rect x={x} y={ay2 + 1.2} width="2.4" height="1.2" /><line x1={x + 1.2} y1={A.y - 1.6} x2={x + 1.2} y2={ay2 + 1} stroke={c.b} stroke-width="0.3" /></g>);
    }
    if (lv >= 3) {
      // the laurel closes into a wreath around the top, embers rise
      for (let i = 0; i < 12; i++) { const t = Math.PI + (i / 11) * Math.PI; out.push(leaf(acx + Math.cos(t) * 46, A.y + 2 + Math.sin(t) * 6, 0.6, (t * 180) / Math.PI + 90, i % 2 ? c.a : c.b)); }
      [[A.x + 6, ay2 - 6], [ax2 - 8, ay2 - 10], [acx, ay2 - 3]].forEach(([x, y], i) => out.push(<circle class={`fx-ember d${i + 1}`} cx={x} cy={y} r="0.8" fill="#ffb347" />));
    }
    return out;
  },
  lieu(lv, c) {
    const out: JSX.Element[] = [];
    // a little compass rose on the picture's corner
    out.push(<g transform={`translate(${ax2 - 6} ${ay2 - 6})`}><circle r="4" fill="rgba(0,0,0,.35)" stroke={c.w} stroke-width="0.5" />{star4(0, 0, 3.4, c.w)}<path d="M0 -3.4 L0.8 0 L0 0Z" fill={c.a} /></g>);
    if (lv >= 2) {
      out.push(<path d={`M${A.x + 6} ${ay2 - 8} C${A.x + 20} ${A.y + 6} ${acx} ${ay2 - 4} ${ax2 - 16} ${A.y + 10}`} fill="none" stroke={c.w} stroke-width="0.8" stroke-dasharray="1.6 1.6" class="fx-dash" />);
      out.push(<g transform={`translate(${ax2 - 16} ${A.y + 10})`}><g class="fx-drop"><path d="M0 0c-1.6-2.2-2.6-3.4-2.6-4.8a2.6 2.6 0 1 1 5.2 0c0 1.4-1 2.6-2.6 4.8Z" fill={c.a} stroke={c.w} stroke-width="0.4" /><circle cy="-4.8" r="0.9" fill={c.w} /></g></g>);
    }
    if (lv >= 3) {
      for (let k = -2; k <= 2; k++) out.push(<ellipse cx={acx} cy={acy} rx={Math.abs(k) * 11 + 2} ry={A.h / 2 + 3} fill="none" stroke={c.w} stroke-width="0.35" opacity="0.5" />);
      for (let k = -2; k <= 2; k++) out.push(<line x1={A.x - 2} y1={acy + k * 12} x2={ax2 + 2} y2={acy + k * 12} stroke={c.w} stroke-width="0.35" opacity="0.45" />);
    }
    return out;
  },
  personne(lv, c) {
    const out: JSX.Element[] = [];
    // a soft halo above the picture, aura rays at higher rarities
    out.push(<ellipse cx={acx} cy={A.y - 0.5} rx={18 + lv * 4} ry="2.4" fill="none" stroke={c.w} stroke-width="0.8" opacity="0.85" />);
    if (lv >= 2) for (let i = 0; i < 28; i++) { const t = (i / 28) * Math.PI * 2; out.push(<line x1={acx + Math.cos(t) * 46} y1={acy + Math.sin(t) * 32} x2={acx + Math.cos(t) * 53} y2={acy + Math.sin(t) * 37} stroke={c.w} stroke-width={i % 2 ? 0.5 : 1} opacity="0.7" class="fx-pulse" />); }
    if (lv >= 3) [[A.x + 2, A.y + 2], [ax2 - 2, A.y + 4], [A.x + 4, ay2 - 3], [ax2 - 3, ay2 - 2]].forEach(([x, y], i) => out.push(star4(x, y, 2.4, c.w, `fx-tw d${i + 1}`)));
    return out;
  },
  savoir(lv, c) {
    const out: JSX.Element[] = [];
    const glyphs = ['A', 'ω', 'ß', '∑', 'Ж', 'π', '&', '¶', 'Ω', 'λ'];
    const n = 2 + lv * 2;
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0, y = A.y + 4 + (i >> 1) * 10;
      out.push(<text x={left ? 1.5 : 98.5} y={y} text-anchor="middle" font-family="Lilita One, serif" font-size="3.4" fill={c.w} opacity="0.9" class={lv >= 3 ? `fx-tw d${(i % 4) + 1}` : ''}>{glyphs[i % glyphs.length]}</text>);
    }
    if (lv >= 2) for (let i = 0; i < 6; i++) out.push(<line x1={A.x + 6} y1={ay2 + 1.6 + i * 0.01} x2={ax2 - 6} y2={ay2 + 1.6} stroke={c.w} stroke-width="0.3" opacity="0.6" transform={`rotate(${(i - 2.5) * 2.5} ${acx} ${ay2 + 8})`} />);
    if (lv >= 3) out.push(<path d={`M${acx} ${ay2 + 4} C${acx - 10} ${ay2 - 2} ${acx - 26} ${ay2 + 1} ${acx - 34} ${ay2 + 4} M${acx} ${ay2 + 4} C${acx + 10} ${ay2 - 2} ${acx + 26} ${ay2 + 1} ${acx + 34} ${ay2 + 4}`} fill="none" stroke={c.w} stroke-width="0.8" />);
    return out;
  },
};

// the new types borrow the effect family closest to them
FX.cinema = FX.culture; FX.musique = FX.culture; FX.arts = FX.savoir; FX.jeux = FX.science; FX.gastronomie = FX.nature;

export function CardFx({ type, rarity, color, dark }: { type: CardType; rarity: number; color: string; dark: string }) {
  if (rarity < 2) return null;
  if (rarity === 5) return <FullArtFx type={type} color={color} dark={dark} />;
  const lv = rarity === 2 ? 1 : rarity === 3 ? 2 : 3;
  const gold = rarity === 4;
  const c = gold ? { a: '#ffd35a', b: '#c58b16', w: '#fff6d6' } : { a: color, b: dark, w: '#ffffff' };
  return (
    <svg class={`cfx lv${lv}`} viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="fx-beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".0" /><stop offset=".35" stop-color="#fff" stop-opacity=".28" /><stop offset="1" stop-color="#fff" stop-opacity="0" /></linearGradient>
        <radialGradient id="fx-flare"><stop offset="0" stop-color="#fff" stop-opacity=".95" /><stop offset=".3" stop-color="#fff" stop-opacity=".35" /><stop offset="1" stop-color="#fff" stop-opacity="0" /></radialGradient>
      </defs>
      {FX[type](lv, c)}
    </svg>
  );
}

/** Mythique cards get the level-3 effects of their type, in white light over the rainbow art. */
function FullArtFx({ type, color, dark }: { type: CardType; color: string; dark: string }) {
  return (
    <svg class="cfx lv3 full" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="fx-beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".0" /><stop offset=".35" stop-color="#fff" stop-opacity=".28" /><stop offset="1" stop-color="#fff" stop-opacity="0" /></linearGradient>
        <radialGradient id="fx-flare"><stop offset="0" stop-color="#fff" stop-opacity=".95" /><stop offset=".3" stop-color="#fff" stop-opacity=".35" /><stop offset="1" stop-color="#fff" stop-opacity="0" /></radialGradient>
      </defs>
      {FX[type](3, { a: color, b: dark, w: '#ffffff' })}
    </svg>
  );
}

/* ---------------- floating 3D particles ---------------- */
const PARTICLE: Record<CardType, string> = { cinema: '★', musique: '♪', arts: '✦', jeux: '', sport: '', gastronomie: '✦', science: '', nature: '', histoire: '', lieu: '', personne: '✦', savoir: 'Aa' };
export function Fx3D({ type, rarity }: { type: CardType; rarity: number }) {
  if (rarity < 3) return null;
  const n = rarity === 3 ? 7 : rarity === 4 ? 11 : 15;
  return (
    <div class={`fx3d t-${type} ${rarity === 4 ? 'gold' : rarity === 5 ? 'myth' : ''}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const x = (i * 61.8) % 100, y = (i * 37.3 + 11) % 100;
        return <i style={{ left: `${x}%`, top: `${y}%`, '--d': `${4 + (i % 5)}s`, '--dl': `${-(i * 0.7)}s`, '--z': `${30 + (i % 4) * 16}px`, '--r': `${(i * 47) % 360}deg` }}>{PARTICLE[type] && (type !== 'savoir' ? PARTICLE[type] : 'ABCDEFGHIJ'[i % 10])}</i>;
      })}
    </div>
  );
}
