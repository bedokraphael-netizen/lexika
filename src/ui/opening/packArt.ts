/**
 * Pack artwork, drawn once per booster into a canvas texture. Every booster has its own identity:
 * background motif, shape of the picture window, badge icon, tagline and foil finish.
 */
import type { PackDef } from '../../domain/types';

export const TX = 1024, TY = 1600;
export type Shape = 'rounded' | 'circle' | 'hex' | 'arch' | 'ticket' | 'film' | 'shield' | 'pixel';
type G = CanvasRenderingContext2D;
type Rand = () => number;

export interface PackStyle {
  motif: (g: G, r: Rand, ink: string) => void;
  shape: Shape;
  glyph: (g: G, s: number, ink: string) => void;
  tagline: string;
  /** Foil finish of the sachet. */
  foil: { metalness: number; iridescence: number; roughness: number; clearcoat: number };
}

export function rng(seed: number): Rand {
  let s = seed >>> 0 || 1;
  return () => { s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909); return ((s ^= s >>> 16) >>> 0) / 4294967296; };
}
export const FONT_DISPLAY = '"Lilita One", "Fredoka Variable", system-ui, sans-serif';
export const FONT_UI = '"Nunito Variable", system-ui, sans-serif';

/* ---------------- shared drawing ---------------- */
export function compass(g: G, cx: number, cy: number, long: number, short: number, inner: number) {
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
    const r = i % 4 === 0 ? long : i % 2 === 0 ? short : inner;
    g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.closePath();
}

/** The Lexika compass-rose medallion. */
export function emblem(g: G, cx: number, cy: number, R: number) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = R * 0.3; g.shadowOffsetY = R * 0.08;
  const ring = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  ring.addColorStop(0, '#ffffff'); ring.addColorStop(0.35, '#9fb0e6'); ring.addColorStop(0.6, '#ffffff'); ring.addColorStop(1, '#7d8bd0');
  g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = ring; g.fill();
  g.restore();
  const disc = g.createRadialGradient(cx, cy - R * 0.2, R * 0.1, cx, cy, R);
  disc.addColorStop(0, '#3c62ff'); disc.addColorStop(1, '#0b1240');
  g.beginPath(); g.arc(cx, cy, R * 0.9, 0, 7); g.fillStyle = disc; g.fill();
  compass(g, cx, cy, R * 0.82, R * 0.45, R * 0.17); g.fillStyle = ring; g.fill();
  compass(g, cx, cy, R * 0.55, R * 0.3, R * 0.11); g.fillStyle = '#1b2a8f'; g.fill(); g.lineWidth = R * 0.025; g.strokeStyle = '#e6ecff'; g.stroke();
  const core = g.createRadialGradient(cx - R * 0.08, cy - R * 0.1, 0, cx, cy, R * 0.28);
  core.addColorStop(0, '#fff2c4'); core.addColorStop(0.55, '#f2b53c'); core.addColorStop(1, '#a86a10');
  g.beginPath(); g.arc(cx, cy, R * 0.26, 0, 7); g.fillStyle = core; g.fill(); g.lineWidth = R * 0.03; g.strokeStyle = '#fff6d8'; g.stroke();
  g.font = `${Math.round(R * 0.36)}px ${FONT_DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3a2404';
  g.fillText('L', cx, cy + R * 0.03);
}

/** Outline of the picture window for each shape (also used to clip the photo texture). */
export function shapePath(g: G, shape: Shape, x: number, y: number, w: number, h: number, inset = 0) {
  x -= inset; y -= inset; w += inset * 2; h += inset * 2;
  const cx = x + w / 2, cy = y + h / 2;
  g.beginPath();
  switch (shape) {
    case 'circle': { g.ellipse(cx, cy, h / 2 * 1.05, h / 2, 0, 0, Math.PI * 2); break; }
    case 'hex': {
      const rx = w / 2, ry = h / 2;
      for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); }
      g.closePath(); break;
    }
    case 'arch': { const r = w / 2; g.moveTo(x, y + h); g.lineTo(x, y + r * 0.55); g.ellipse(cx, y + r * 0.55, r, r * 0.55, 0, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); break; }
    case 'ticket': {
      const n = 34 + inset;
      g.moveTo(x + n, y); g.lineTo(x + w - n, y); g.arc(x + w, y, n, Math.PI, Math.PI / 2, true);
      g.lineTo(x + w, y + h - n); g.arc(x + w, y + h, n, -Math.PI / 2, Math.PI, true);
      g.lineTo(x + n, y + h); g.arc(x, y + h, n, 0, -Math.PI / 2, true);
      g.lineTo(x, y + n); g.arc(x, y, n, Math.PI / 2, 0, true); g.closePath(); break;
    }
    case 'shield': { g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h * 0.62); g.quadraticCurveTo(x + w, y + h * 0.9, cx, y + h); g.quadraticCurveTo(x, y + h * 0.9, x, y + h * 0.62); g.closePath(); break; }
    case 'pixel': { const s = 28 + inset * 0.5; g.moveTo(x + s, y); g.lineTo(x + w - s, y); g.lineTo(x + w - s, y + s); g.lineTo(x + w, y + s); g.lineTo(x + w, y + h - s); g.lineTo(x + w - s, y + h - s); g.lineTo(x + w - s, y + h); g.lineTo(x + s, y + h); g.lineTo(x + s, y + h - s); g.lineTo(x, y + h - s); g.lineTo(x, y + s); g.lineTo(x + s, y + s); g.closePath(); break; }
    case 'film': case 'rounded': default: g.roundRect(x, y, w, h, 26 + inset); break;
  }
}

/* ---------------- motifs ---------------- */
const white = (g: G, a: number) => { g.globalAlpha = a; g.fillStyle = '#fff'; g.strokeStyle = '#fff'; };
function sparkles(g: G, r: Rand, n: number, max = 3) { for (let i = 0; i < n; i++) { g.globalAlpha = r() * 0.8; g.fillStyle = '#fff'; g.beginPath(); g.arc(r() * TX, r() * TY, r() * max, 0, 7); g.fill(); } g.globalAlpha = 1; }
function rays(g: G, n: number, a: number, color = '#fff') {
  g.save(); g.translate(TX / 2, TY * 0.5);
  for (let i = 0; i < n; i++) { g.rotate((Math.PI * 2) / n); g.globalAlpha = i % 2 ? a : a * 0.4; g.fillStyle = color; g.beginPath(); g.moveTo(0, 0); g.lineTo(1100, -70); g.lineTo(1100, 70); g.fill(); }
  g.restore(); g.globalAlpha = 1;
}

const M = {
  classique(g: G, r: Rand) {
    rays(g, 36, 0.12);
    white(g, 0.14); g.lineWidth = 3; for (let i = 1; i < 18; i++) { g.beginPath(); g.arc(TX / 2, TY * 0.5, i * 46, 0, 7); g.stroke(); }
    g.globalAlpha = 1; sparkles(g, r, 160);
  },
  sport(g: G, r: Rand, ink: string) {
    // stadium pitch markings + speed streaks + a faint ball pattern
    white(g, 0.2); g.lineWidth = 8;
    g.strokeRect(70, 120, TX - 140, TY - 240);
    g.beginPath(); g.moveTo(70, TY / 2); g.lineTo(TX - 70, TY / 2); g.stroke();
    g.beginPath(); g.arc(TX / 2, TY / 2, 190, 0, 7); g.stroke();
    g.strokeRect(TX / 2 - 260, 120, 520, 230); g.strokeRect(TX / 2 - 260, TY - 350, 520, 230);
    g.save(); g.translate(TX / 2, TY / 2); g.rotate(-0.5);
    for (let i = -14; i < 14; i++) { g.globalAlpha = 0.05 + (i % 3 === 0 ? 0.12 : 0); g.fillStyle = i % 4 ? '#fff' : ink; g.fillRect(i * 80, -1400, 18 + (i % 3) * 10, 2800); }
    g.restore();
    white(g, 0.1); g.lineWidth = 4;
    for (let y = 0, row = 0; y < TY + 90; y += 78, row++) for (let x = (row % 2) * 45; x < TX + 90; x += 90) {
      g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; g[k ? 'lineTo' : 'moveTo'](x + 45 * Math.cos(a), y + 45 * Math.sin(a)); } g.closePath(); g.stroke();
    }
    g.globalAlpha = 1; sparkles(g, r, 60);
  },
  cinema(g: G, r: Rand) {
    // spotlights from the bottom corners, diagonal film strips, star field
    for (const [x, ang] of [[0, -0.95], [TX, -2.2]] as const) {
      const gr = g.createLinearGradient(x, TY, x + Math.cos(ang) * 1500, TY + Math.sin(ang) * 1500);
      gr.addColorStop(0, 'rgba(255,240,200,.35)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, TY); g.lineTo(x + Math.cos(ang - 0.18) * 2000, TY + Math.sin(ang - 0.18) * 2000); g.lineTo(x + Math.cos(ang + 0.18) * 2000, TY + Math.sin(ang + 0.18) * 2000); g.fill();
    }
    for (const [ox, rot] of [[-200, -0.35], [700, 0.42]] as const) {
      g.save(); g.translate(ox + 300, TY / 2); g.rotate(rot);
      g.globalAlpha = 0.28; g.fillStyle = '#0a0a0a'; g.fillRect(-90, -1200, 180, 2400);
      g.globalAlpha = 0.5; g.fillStyle = '#fff';
      for (let y = -1200; y < 1200; y += 44) { g.fillRect(-78, y, 20, 26); g.fillRect(58, y, 20, 26); }
      g.globalAlpha = 0.16; for (let y = -1200; y < 1200; y += 150) g.fillRect(-48, y + 10, 96, 120);
      g.restore();
    }
    g.globalAlpha = 1; sparkles(g, r, 120, 2.5);
  },
  musique(g: G, r: Rand, ink: string) {
    // stacked sound waves, equalizer, floating notes
    g.lineWidth = 5;
    for (let k = 0; k < 9; k++) {
      g.globalAlpha = 0.08 + k * 0.015; g.strokeStyle = k % 2 ? '#fff' : ink; g.beginPath();
      for (let x = 0; x <= TX; x += 8) { const y = TY * 0.5 + Math.sin(x * 0.012 + k * 0.7) * (60 + k * 22) * Math.sin(x * 0.003 + k); g[x ? 'lineTo' : 'moveTo'](x, y + (k - 4) * 26); }
      g.stroke();
    }
    for (let i = 0; i < 22; i++) { const h = 60 + r() * 260; g.globalAlpha = 0.14; g.fillStyle = i % 3 ? '#fff' : ink; g.fillRect(30 + i * 45, TY - 160 - h, 30, h); }
    g.globalAlpha = 0.28; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 16; i++) { g.font = `${50 + r() * 70}px ${FONT_UI}`; g.save(); g.translate(r() * TX, r() * TY * 0.9); g.rotate((r() - 0.5) * 0.6); g.fillText(r() > 0.5 ? '♪' : '♫', 0, 0); g.restore(); }
    g.globalAlpha = 1; sparkles(g, r, 70);
  },
  nature(g: G, r: Rand, ink: string) {
    // light shafts through foliage, leaves, bokeh
    for (let i = 0; i < 6; i++) { g.globalAlpha = 0.07; g.fillStyle = '#fffbd0'; g.beginPath(); g.moveTo(200 + i * 150, -50); g.lineTo(260 + i * 150, -50); g.lineTo(-100 + i * 260, TY); g.lineTo(-260 + i * 260, TY); g.fill(); }
    for (let i = 0; i < 70; i++) {
      const x = r() * TX, y = r() * TY, s = 40 + r() * 100;
      g.save(); g.translate(x, y); g.rotate(r() * 6.3); g.globalAlpha = 0.1 + r() * 0.25; g.fillStyle = r() > 0.4 ? '#eaffd0' : ink;
      g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.6, 0, 0, s); g.quadraticCurveTo(-s * 0.6, 0, 0, -s); g.fill();
      g.globalAlpha *= 0.7; g.strokeStyle = 'rgba(0,40,0,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -s * 0.9); g.lineTo(0, s * 0.9); g.stroke();
      g.restore();
    }
    for (let i = 0; i < 26; i++) { const x = r() * TX, y = r() * TY, s = 20 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(255,255,210,.35)'); gr.addColorStop(1, 'rgba(255,255,210,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
    g.globalAlpha = 1;
  },
  espace(g: G, r: Rand, ink: string) {
    for (let i = 0; i < 14; i++) { const x = r() * TX, y = r() * TY, s = 200 + r() * 360; const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, i % 2 ? 'rgba(255,100,220,.18)' : 'rgba(90,170,255,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
    sparkles(g, r, 520, 2.6);
    const planet = (x: number, y: number, R: number, c: string, ring: boolean) => {
      const gr = g.createRadialGradient(x - R * 0.4, y - R * 0.4, R * 0.1, x, y, R); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, c); gr.addColorStop(1, '#050620');
      g.globalAlpha = 0.85; g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
      if (ring) { g.globalAlpha = 0.6; g.strokeStyle = '#ffe9b8'; g.lineWidth = 6; g.beginPath(); g.ellipse(x, y, R * 1.8, R * 0.45, -0.35, 0, 7); g.stroke(); }
    };
    planet(TX * 0.84, TY * 0.2, 110, ink, true); planet(TX * 0.12, TY * 0.83, 80, '#ff8bd8', false); planet(TX * 0.9, TY * 0.9, 40, '#ffd27a', false);
    g.globalAlpha = 1;
  },
  histoire(g: G, r: Rand, ink: string) {
    // aged parchment grain, Greek-key border, colonnade
    for (let i = 0; i < 900; i++) { g.globalAlpha = r() * 0.06; g.fillStyle = r() > 0.5 ? '#fff3d6' : '#000'; g.fillRect(r() * TX, r() * TY, 2 + r() * 6, 2 + r() * 6); }
    g.globalAlpha = 0.35; g.strokeStyle = ink; g.lineWidth = 7;
    const key = (y: number) => { g.beginPath(); for (let x = 40; x < TX - 40; x += 56) { g.moveTo(x, y + 36); g.lineTo(x, y); g.lineTo(x + 40, y); g.lineTo(x + 40, y + 24); g.lineTo(x + 16, y + 24); g.lineTo(x + 16, y + 12); } g.stroke(); };
    key(150); key(TY - 210);
    g.globalAlpha = 0.12; g.fillStyle = '#fff';
    for (let i = 0; i < 6; i++) { const x = 60 + i * 180; g.fillRect(x, TY * 0.3, 56, TY * 0.42); g.fillRect(x - 14, TY * 0.3 - 20, 84, 24); g.fillRect(x - 14, TY * 0.72, 84, 24); for (let f = 1; f < 4; f++) { g.globalAlpha = 0.06; g.fillRect(x + f * 14 - 2, TY * 0.3, 4, TY * 0.42); g.globalAlpha = 0.12; } }
    g.beginPath(); g.moveTo(20, TY * 0.3 - 20); g.lineTo(TX / 2, TY * 0.19); g.lineTo(TX - 20, TY * 0.3 - 20); g.closePath(); g.fill();
    g.globalAlpha = 1; sparkles(g, r, 40);
  },
  arts(g: G, r: Rand) {
    // bold brush strokes and paint splashes
    const cols = ['#ff5f6d', '#ffc371', '#57c7ff', '#b28bff', '#7bffb2', '#ffffff'];
    for (let i = 0; i < 16; i++) {
      g.save(); g.translate(r() * TX, r() * TY); g.rotate((r() - 0.5) * 2); g.globalAlpha = 0.16 + r() * 0.16; g.fillStyle = cols[i % cols.length];
      const w = 300 + r() * 500, h = 40 + r() * 60;
      g.beginPath(); g.moveTo(-w / 2, 0); for (let x = -w / 2; x <= w / 2; x += 20) g.lineTo(x, -h / 2 + Math.sin(x * 0.05) * 8 + r() * 6); for (let x = w / 2; x >= -w / 2; x -= 20) g.lineTo(x, h / 2 + Math.sin(x * 0.04) * 8 - r() * 6); g.fill();
      g.restore();
    }
    for (let i = 0; i < 40; i++) { g.globalAlpha = 0.3; g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(r() * TX, r() * TY, 4 + r() * 18, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  },
  monde(g: G, r: Rand, ink: string) {
    // globe meridians + dotted flight paths
    g.save(); g.translate(TX / 2, TY * 0.5); white(g, 0.18); g.lineWidth = 4; const R = 560;
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke();
    for (let k = -4; k <= 4; k++) { g.beginPath(); g.ellipse(0, 0, (Math.abs(k) * R) / 4.2, R, 0, 0, 7); g.stroke(); const yy = (k * R) / 5; g.beginPath(); g.moveTo(-Math.sqrt(R * R - yy * yy), yy); g.lineTo(Math.sqrt(R * R - yy * yy), yy); g.stroke(); }
    g.restore();
    g.globalAlpha = 0.5; g.strokeStyle = ink; g.lineWidth = 5; g.setLineDash([14, 14]);
    for (let i = 0; i < 4; i++) { const x0 = r() * TX, y0 = TY * (0.2 + r() * 0.6), x1 = r() * TX, y1 = TY * (0.2 + r() * 0.6); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 300, x1, y1); g.stroke(); }
    g.setLineDash([]); g.globalAlpha = 1; sparkles(g, r, 80);
  },
  jeux(g: G, r: Rand, ink: string) {
    // pixel grid, pixel blocks and CRT scanlines
    const s = 32;
    for (let y = 0; y < TY; y += s) for (let x = 0; x < TX; x += s) { if (r() < 0.12) { g.globalAlpha = 0.08 + r() * 0.3; g.fillStyle = r() > 0.5 ? ink : r() > 0.5 ? '#ff4fd8' : '#fff'; g.fillRect(x, y, s - 3, s - 3); } }
    white(g, 0.06); for (let y = 0; y < TY; y += 6) g.fillRect(0, y, TX, 2);
    g.globalAlpha = 0.22; g.fillStyle = ink;
    const invader = ['00100000100', '00010001000', '00111111100', '01101110110', '11111111111', '10111111101', '10100000101', '00011011000'];
    for (const [ox, oy] of [[80, 200], [TX - 300, TY - 420]] as const) invader.forEach((row, j) => [...row].forEach((c, i) => { if (c === '1') g.fillRect(ox + i * 20, oy + j * 20, 18, 18); }));
    g.globalAlpha = 1;
  },
  gastronomie(g: G, r: Rand, ink: string) {
    // gingham tablecloth + steam swirls
    const s = 90;
    for (let y = 0; y < TY; y += s) { g.globalAlpha = 0.09; g.fillStyle = '#fff'; g.fillRect(0, y, TX, s / 2); }
    for (let x = 0; x < TX; x += s) { g.globalAlpha = 0.09; g.fillStyle = '#fff'; g.fillRect(x, 0, s / 2, TY); }
    g.globalAlpha = 0.25; g.strokeStyle = ink; g.lineWidth = 6;
    for (let i = 0; i < 7; i++) { const x = r() * TX, y = r() * TY; g.beginPath(); for (let t = 0; t < 140; t += 4) g[t ? 'lineTo' : 'moveTo'](x + Math.sin(t * 0.08) * 22, y - t * 1.4); g.stroke(); }
    g.globalAlpha = 1; sparkles(g, r, 50);
  },
  rare(g: G, r: Rand) {
    // prismatic shards
    const cols = ['#ff9be0', '#9bd4ff', '#c6a2ff', '#ffffff'];
    for (let i = 0; i < 90; i++) { g.globalAlpha = 0.08 + r() * 0.25; g.fillStyle = cols[i % 4]; const x = r() * TX, y = r() * TY, s = 60 + r() * 240; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * (r() - 0.5) * 2, y + s * r()); g.lineTo(x + s * (r() - 0.5) * 2, y - s * r()); g.fill(); }
    g.globalAlpha = 1; sparkles(g, r, 140);
  },
  dore(g: G, r: Rand) {
    rays(g, 48, 0.2, '#fff6c8');
    for (let i = 0; i < 60; i++) { const x = r() * TX, y = r() * TY, s = 8 + r() * 18; g.globalAlpha = 0.5 + r() * 0.5; g.fillStyle = '#fff8dc'; compass(g, x, y, s, s * 0.35, s * 0.15); g.fill(); }
    g.globalAlpha = 1;
  },
};

/* ---------------- glyphs (badge icons) ---------------- */
const GL = {
  classique(g: G, s: number) { compass(g, 0, 0, s, s * 0.45, s * 0.18); g.fill(); },
  sport(g: G, s: number) { g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); g.fillStyle = '#0b0f2e'; g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42); } g.fill(); g.lineWidth = s * 0.08; g.strokeStyle = '#0b0f2e'; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; g.beginPath(); g.moveTo(Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42); g.lineTo(Math.cos(a) * s, Math.sin(a) * s); g.stroke(); } },
  cinema(g: G, s: number) { g.fillRect(-s, -s * 0.25, s * 2, s * 1.15); g.save(); g.translate(-s, -s * 0.3); g.rotate(-0.28); g.fillRect(0, -s * 0.42, s * 2, s * 0.4); g.restore(); g.fillStyle = '#0b0f2e'; for (let i = 0; i < 4; i++) g.fillRect(-s + s * 0.1 + i * s * 0.5, -s * 0.2, s * 0.22, s * 0.3); },
  musique(g: G, s: number) { g.beginPath(); g.ellipse(-s * 0.55, s * 0.6, s * 0.36, s * 0.27, -0.4, 0, 7); g.ellipse(s * 0.55, s * 0.4, s * 0.36, s * 0.27, -0.4, 0, 7); g.fill(); g.fillRect(-s * 0.27, -s * 0.9, s * 0.14, s * 1.5); g.fillRect(s * 0.83, -s * 1.1, s * 0.14, s * 1.5); g.beginPath(); g.moveTo(-s * 0.27, -s * 0.9); g.lineTo(s * 0.97, -s * 1.1); g.lineTo(s * 0.97, -s * 0.75); g.lineTo(-s * 0.27, -s * 0.55); g.fill(); },
  nature(g: G, s: number) { g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 1.1, -s * 0.1, 0, s); g.quadraticCurveTo(-s * 1.1, -s * 0.1, 0, -s); g.fill(); g.strokeStyle = '#0b0f2e'; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(0, -s * 0.8); g.lineTo(0, s * 1.15); g.stroke(); },
  espace(g: G, s: number) { g.beginPath(); g.arc(0, 0, s * 0.62, 0, 7); g.fill(); g.lineWidth = s * 0.14; g.strokeStyle = g.fillStyle; g.beginPath(); g.ellipse(0, 0, s * 1.15, s * 0.36, -0.4, 0, 7); g.stroke(); },
  histoire(g: G, s: number) { g.beginPath(); g.moveTo(-s, -s * 0.5); g.lineTo(0, -s); g.lineTo(s, -s * 0.5); g.closePath(); g.fill(); for (let i = 0; i < 4; i++) g.fillRect(-s * 0.85 + i * s * 0.52, -s * 0.4, s * 0.26, s * 1.1); g.fillRect(-s, s * 0.75, s * 2, s * 0.22); },
  arts(g: G, s: number) { g.beginPath(); g.ellipse(0, 0, s, s * 0.8, 0, 0, 7); g.fill(); const c = ['#ff5f6d', '#ffc371', '#57c7ff', '#7bffb2']; c.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(-s * 0.5 + i * s * 0.32, -s * 0.25 + (i % 2) * s * 0.2, s * 0.14, 0, 7); g.fill(); }); g.fillStyle = '#0b0f2e'; g.beginPath(); g.arc(s * 0.45, s * 0.35, s * 0.16, 0, 7); g.fill(); },
  monde(g: G, s: number) { g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); g.strokeStyle = '#0b0f2e'; g.lineWidth = s * 0.09; g.beginPath(); g.ellipse(0, 0, s * 0.45, s, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); },
  jeux(g: G, s: number) { g.beginPath(); g.roundRect(-s * 1.1, -s * 0.55, s * 2.2, s * 1.1, s * 0.5); g.fill(); g.fillStyle = '#0b0f2e'; g.fillRect(-s * 0.75, -s * 0.08, s * 0.5, s * 0.16); g.fillRect(-s * 0.58, -s * 0.25, s * 0.16, s * 0.5); g.beginPath(); g.arc(s * 0.45, -s * 0.12, s * 0.12, 0, 7); g.arc(s * 0.72, s * 0.12, s * 0.12, 0, 7); g.fill(); },
  gastronomie(g: G, s: number) { g.beginPath(); g.arc(-s * 0.45, -s * 0.35, s * 0.42, 0, 7); g.arc(0, -s * 0.6, s * 0.48, 0, 7); g.arc(s * 0.45, -s * 0.35, s * 0.42, 0, 7); g.fill(); g.fillRect(-s * 0.6, -s * 0.3, s * 1.2, s * 0.9); g.fillRect(-s * 0.7, s * 0.6, s * 1.4, s * 0.3); },
  rare(g: G, s: number) { g.beginPath(); g.moveTo(0, -s); g.lineTo(s, 0); g.lineTo(0, s); g.lineTo(-s, 0); g.closePath(); g.fill(); },
  dore(g: G, s: number) { g.beginPath(); g.moveTo(-s, s * 0.6); g.lineTo(-s, -s * 0.5); g.lineTo(-s * 0.5, 0); g.lineTo(0, -s * 0.8); g.lineTo(s * 0.5, 0); g.lineTo(s, -s * 0.5); g.lineTo(s, s * 0.6); g.closePath(); g.fill(); },
};

const STYLE: Record<string, Omit<PackStyle, 'motif' | 'glyph'>> = {
  classique: { shape: 'rounded', tagline: 'TOUT WIKIPÉDIA', foil: { metalness: 0.78, iridescence: 0.4, roughness: 1, clearcoat: 1 } },
  sport: { shape: 'shield', tagline: 'LES CHAMPIONS ET LEURS EXPLOITS', foil: { metalness: 0.6, iridescence: 0.25, roughness: 0.9, clearcoat: 1 } },
  cinema: { shape: 'film', tagline: 'STARS, FILMS ET SÉRIES', foil: { metalness: 0.45, iridescence: 0.15, roughness: 1, clearcoat: 0.7 } },
  musique: { shape: 'circle', tagline: 'ARTISTES, ALBUMS ET CHANSONS', foil: { metalness: 0.8, iridescence: 0.9, roughness: 0.8, clearcoat: 1 } },
  nature: { shape: 'arch', tagline: 'ANIMAUX, PLANTES ET PAYSAGES', foil: { metalness: 0.25, iridescence: 0.1, roughness: 1, clearcoat: 0.5 } },
  espace: { shape: 'circle', tagline: 'ÉTOILES, PLANÈTES ET DÉCOUVERTES', foil: { metalness: 0.9, iridescence: 1, roughness: 0.7, clearcoat: 1 } },
  histoire: { shape: 'arch', tagline: 'GRANDS PERSONNAGES ET ÉPOQUES', foil: { metalness: 0.85, iridescence: 0.05, roughness: 1, clearcoat: 0.6 } },
  arts: { shape: 'ticket', tagline: 'PEINTRES, ŒUVRES ET ÉCRIVAINS', foil: { metalness: 0.5, iridescence: 0.7, roughness: 0.9, clearcoat: 1 } },
  monde: { shape: 'hex', tagline: 'PAYS, VILLES ET MERVEILLES', foil: { metalness: 0.7, iridescence: 0.35, roughness: 0.9, clearcoat: 1 } },
  jeux: { shape: 'pixel', tagline: 'CONSOLES, HÉROS ET CLASSIQUES', foil: { metalness: 0.75, iridescence: 1, roughness: 0.8, clearcoat: 1 } },
  gastronomie: { shape: 'ticket', tagline: 'PLATS, VINS ET GRANDES TABLES', foil: { metalness: 0.4, iridescence: 0.15, roughness: 1, clearcoat: 0.8 } },
  rare: { shape: 'hex', tagline: 'UNE SUPER RARE MINIMUM', foil: { metalness: 0.85, iridescence: 1, roughness: 0.75, clearcoat: 1 } },
  dore: { shape: 'shield', tagline: 'UNE ULTRA RARE MINIMUM', foil: { metalness: 1, iridescence: 0.15, roughness: 0.7, clearcoat: 1 } },
};

export function packStyle(kind: string): PackStyle {
  const k = kind in STYLE ? kind : 'classique';
  return { ...STYLE[k], motif: (M as Record<string, PackStyle['motif']>)[k], glyph: (g, s, ink) => { g.fillStyle = ink; (GL as Record<string, (g: G, s: number) => void>)[k](g, s); } };
}

/* ---------------- picture window ---------------- */
export const HERO = { w: 700, h: 560, x: (TX - 700) / 2, y: TY * 0.335 };

/**
 * Renders a photo for the picture window: shaped, never cropping its subject (whole picture on a
 * blurred copy of itself). The blur is a down-then-up scale, which every browser does fast.
 */
export function photoCanvas(img: HTMLImageElement, shape: Shape, scale = 0.75): HTMLCanvasElement {
  const w = Math.round(HERO.w * scale), h = Math.round(HERO.h * scale);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.save(); g.scale(scale, scale); shapePath(g, shape, 0, 0, HERO.w, HERO.h); g.restore(); g.clip();
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const tiny = document.createElement('canvas'); tiny.width = 24; tiny.height = Math.max(8, Math.round((24 * ih) / iw));
  tiny.getContext('2d')!.drawImage(img, 0, 0, tiny.width, tiny.height);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const cs = Math.max(w / tiny.width, h / tiny.height) * 1.1;
  g.drawImage(tiny, (w - tiny.width * cs) / 2, (h - tiny.height * cs) / 2, tiny.width * cs, tiny.height * cs);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, w, h);
  const fill = Math.abs(Math.log(iw / ih / (w / h))) < 0.14;
  const s = fill ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih);
  g.drawImage(img, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s);
  const gl = g.createLinearGradient(0, 0, w, h); gl.addColorStop(0, 'rgba(255,255,255,.18)'); gl.addColorStop(0.45, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,0,0,.22)');
  g.fillStyle = gl; g.fillRect(0, 0, w, h);
  return c;
}

/* ---------------- whole pack faces ---------------- */
function crimp(g: G, y0: number, y1: number) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, '#9aa0ac'); gr.addColorStop(0.5, '#f4f6fa'); gr.addColorStop(1, '#8b919d');
  g.fillStyle = gr; g.fillRect(0, y0, TX, y1 - y0);
  for (let x = 0; x < TX; x += 9) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y0, 3, y1 - y0); g.fillStyle = 'rgba(40,44,60,.18)'; g.fillRect(x + 4, y0, 3, y1 - y0); }
}

export function drawFront(g: G, def: PackDef, tearY: number, crimpTop: number, crimpBot: number) {
  const { a, b, ink } = def.palette;
  const st = packStyle(def.kind);
  const r = rng([...def.kind].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7));
  const cx = TX / 2;
  g.clearRect(0, 0, TX, TY);
  const bg = g.createLinearGradient(0, 0, TX * 0.3, TY); bg.addColorStop(0, a); bg.addColorStop(1, b); g.fillStyle = bg; g.fillRect(0, 0, TX, TY);
  g.save(); st.motif(g, r, ink); g.restore(); g.globalAlpha = 1;
  const halo = g.createRadialGradient(cx, TY * 0.5, 80, cx, TY * 0.5, 600); halo.addColorStop(0, 'rgba(255,255,255,.35)'); halo.addColorStop(0.45, ink + '55'); halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = halo; g.fillRect(0, 0, TX, TY);
  const vg = g.createRadialGradient(cx, TY * 0.45, TX * 0.3, cx, TY * 0.5, TY * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = vg; g.fillRect(0, 0, TX, TY);

  // picture window: frame in the pack's shape; the photo itself is a separate 3D layer on top
  const { x: hx, y: hy, w: hw, h: hh } = HERO;
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 50; g.shadowOffsetY = 24;
  shapePath(g, st.shape, hx, hy, hw, hh, 18); g.fillStyle = '#fff'; g.fill(); g.restore();
  const rim = g.createLinearGradient(hx, hy, hx + hw, hy + hh); rim.addColorStop(0, '#f4f6fb'); rim.addColorStop(0.5, ink); rim.addColorStop(1, '#ffffff');
  shapePath(g, st.shape, hx, hy, hw, hh, 11); g.fillStyle = rim; g.fill();
  if (st.shape === 'film') { g.fillStyle = '#0b0f2e'; shapePath(g, 'rounded', hx, hy, hw, hh, 11); g.fill(); g.fillStyle = '#fff'; for (let x = hx + 20; x < hx + hw - 20; x += 46) { g.fillRect(x, hy - 9, 22, 7); g.fillRect(x, hy + hh + 2, 22, 7); } }
  g.save(); shapePath(g, st.shape, hx, hy, hw, hh); g.clip();
  const gr = g.createRadialGradient(cx, hy + hh / 2, 20, cx, hy + hh / 2, 420); gr.addColorStop(0, '#3c62ff'); gr.addColorStop(1, '#0b1240');
  g.fillStyle = gr; g.fillRect(hx, hy, hw, hh);
  emblem(g, cx, hy + hh / 2, 170);
  g.restore();

  // logo: compass medallion + wordmark
  g.lineJoin = 'round'; g.textBaseline = 'alphabetic';
  g.font = `150px ${FONT_DISPLAY}`;
  const word = 'LEXIKA', ww = g.measureText(word).width, er = 70, gap = 22, total = er * 2 + gap + ww;
  const lx = cx - total / 2, ly = TY * 0.27;
  emblem(g, lx + er, ly - 52, er);
  g.font = `150px ${FONT_DISPLAY}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.lineWidth = 26; g.strokeStyle = '#0b0f2e'; g.strokeText(word, lx + er * 2 + gap, ly);
  const lg = g.createLinearGradient(0, ly - 120, 0, ly); lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.5, '#fff6d6'); lg.addColorStop(1, '#ffcf5a');
  g.fillStyle = lg; g.fillText(word, lx + er * 2 + gap, ly);

  // name banner with the theme badge
  const by = TY * 0.755;
  g.save(); g.translate(cx, by);
  g.fillStyle = '#0b0f2e'; g.beginPath(); g.roundRect(-430, -70, 860, 140, 70); g.fill();
  g.strokeStyle = ink; g.lineWidth = 8; g.stroke();
  g.save(); g.translate(-340, 0); g.beginPath(); g.arc(0, 0, 58, 0, 7); g.fillStyle = ink; g.fill(); g.fillStyle = '#0b0f2e'; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); st.glyph(g, 30, ink); g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 30px ${FONT_UI}`; g.fillStyle = ink; g.fillText('BOOSTER', 40, -32);
  let fs = 86;
  do { g.font = `${fs}px ${FONT_DISPLAY}`; fs -= 4; } while (g.measureText(def.name.toUpperCase()).width > 600 && fs > 30);
  g.fillStyle = '#fff'; g.fillText(def.name.toUpperCase(), 40, 18);
  g.restore();
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `900 44px ${FONT_UI}`;
  const pill = `${def.size} CARTES`, tw = g.measureText(pill).width + 90;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(cx - tw / 2, TY * 0.818, tw, 80, 40); g.fill();
  g.fillStyle = '#0b0f2e'; g.fillText(pill, cx, TY * 0.818 + 56);
  g.font = `800 26px ${FONT_UI}`; g.fillStyle = 'rgba(255,255,255,.85)';
  g.fillText(st.tagline, cx, TY * 0.905);

  g.setLineDash([22, 16]); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.85)';
  g.beginPath(); g.moveTo(40, tearY); g.lineTo(TX - 40, tearY); g.stroke(); g.setLineDash([]);
  g.textAlign = 'left'; g.font = `900 30px ${FONT_UI}`; g.fillStyle = 'rgba(255,255,255,.95)'; g.fillText('TIRER ICI  ›', 52, tearY - 22);
  crimp(g, 0, crimpTop); crimp(g, crimpBot, TY);
}

export function drawBack(g: G, def: PackDef, crimpTop: number, crimpBot: number) {
  const { a, b, ink } = def.palette;
  const st = packStyle(def.kind);
  const bg = g.createLinearGradient(0, 0, 0, TY); bg.addColorStop(0, b); bg.addColorStop(1, a); g.fillStyle = bg; g.fillRect(0, 0, TX, TY);
  g.save(); g.globalAlpha = 0.5; st.motif(g, rng(99), ink); g.restore(); g.globalAlpha = 1;
  g.fillStyle = 'rgba(6,8,26,.68)'; g.beginPath(); g.roundRect(90, TY * 0.2, TX - 180, TY * 0.6, 40); g.fill();
  emblem(g, TX - 210, TY * 0.2 + 120, 70);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.font = `84px ${FONT_DISPLAY}`; g.fillText('LEXIKA', 140, TY * 0.2 + 120);
  g.font = `900 38px ${FONT_UI}`; g.fillStyle = ink; g.fillText(`Booster ${def.name}`, 140, TY * 0.2 + 175);
  g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `700 34px ${FONT_UI}`;
  ['Chaque carte est un vrai article', 'de Wikipédia, avec sa photo et', 'sa première phrase.', '', 'Plus un article est lu,', 'plus la carte est rare.'].forEach((l, i) => g.fillText(l, 140, TY * 0.2 + 260 + i * 50));
  const RN = ['Commune', 'Peu commune', 'Rare', 'Super rare', 'Ultra rare', 'Légendaire'];
  const RC = ['#b8c0cc', '#5fd6a4', '#5aa9ff', '#b57bff', '#ff6fb5', '#ffcf5a'];
  RN.forEach((n, i) => {
    const y = TY * 0.2 + 610 + i * 50;
    g.save(); g.translate(158, y - 12); g.rotate(Math.PI / 4); g.fillStyle = RC[i]; g.fillRect(-11, -11, 22, 22); g.restore();
    g.fillStyle = '#fff'; g.font = `800 32px ${FONT_UI}`; g.fillText(n, 190, y);
  });
  g.font = `700 22px ${FONT_UI}`; g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText('Textes et images : Wikipédia · CC BY-SA', 120, TY * 0.86);
  crimp(g, 0, crimpTop); crimp(g, crimpBot, TY);
}

/** Card back used for the cards inside the sachet. */
export function cardBack(g: G, w: number, h: number) {
  g.fillStyle = '#c7d0ea'; g.beginPath(); g.roundRect(0, 0, w, h, 32); g.fill();
  const gr = g.createRadialGradient(w / 2, h * 0.46, 20, w / 2, h * 0.47, h * 0.6); gr.addColorStop(0, '#3c62ff'); gr.addColorStop(0.4, '#2236b4'); gr.addColorStop(1, '#090c33');
  g.fillStyle = gr; g.beginPath(); g.roundRect(16, 16, w - 32, h - 32, 22); g.fill();
  g.strokeStyle = 'rgba(159,180,255,.2)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(w / 2, h * 0.455, 30 + i * 18, 0, 7); g.stroke(); }
  emblem(g, w / 2, h * 0.455, 165);
  g.font = `66px ${FONT_DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#eef2ff'; g.fillText('LEXIKA', w / 2, h * 0.8);
}
