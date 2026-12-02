/**
 * The 3D booster: a foil sachet (MeshPhysicalMaterial: clear-coat, iridescence, crimp normal map)
 * floating in a studio light rig. Drag to turn it; in "open" mode, swipe across the top: the strip
 * peels off from the left, lifts UP and rolls on itself, then flies away and the cards rise out.
 */
import * as THREE from 'three';
import type { PackDef } from '../../domain/types';

const W = 1, H = 1.56, CR = 0.075, TEAR = H / 2 - 0.17, T = 0.075;
const L = H / 2 - TEAR;
const TX = 1024, TY = 1600;
const PX = (y: number) => ((H / 2 - y) / H) * TY;
const sm = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
type Mat = THREE.Material & { opacity: number; transparent: boolean };
const fade = (m: Mat, op: number) => { const tr = op < 0.999; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = op; };

function bulge(x: number, y: number) {
  const ax = Math.abs(x) / (W / 2);
  const fx = Math.pow(Math.max(0, 1 - Math.pow(ax, 7)), 0.6);
  const top = H / 2 - CR, bot = -H / 2 + CR;
  if (y > top || y < bot) return 0;
  const d = Math.min(top - y, y - bot);
  return T * fx * sm(Math.min(1, d / 0.2)) * (1 - 0.06 * Math.cos(x * 9) * sm(d / 0.4));
}
const seamJag = (x: number) => 0.006 * Math.sin(x * 157) + 0.004 * Math.sin(x * 61 + 1.3);

function part(y0: number, y1: number, sx: number, sy: number, front: boolean, jagTop: boolean, jagBot: boolean) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) {
    const x = -W / 2 + (W * i) / sx;
    let y = y0 + ((y1 - y0) * j) / sy;
    if (j === sy && jagTop) y += seamJag(x);
    if (j === 0 && jagBot) y += seamJag(x);
    pos.push(x, y, bulge(x, y) * (front ? 1 : -1));
    uv.push(front ? (x + W / 2) / W : (W / 2 - x) / W, (y + H / 2) / H);
  }
  const r = sx + 1;
  for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) {
    const a = j * r + i, b = a + 1, c = a + r, d = c + 1;
    if (front) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  g.userData.orig = Float32Array.from(pos);
  return g;
}

/* ---------------- textures ---------------- */
function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909); return ((s ^= s >>> 16) >>> 0) / 4294967296; }; }
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

function crimp(g: CanvasRenderingContext2D, y0: number, y1: number) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, '#9aa0ac'); gr.addColorStop(0.5, '#f4f6fa'); gr.addColorStop(1, '#8b919d');
  g.fillStyle = gr; g.fillRect(0, y0, TX, y1 - y0);
  for (let x = 0; x < TX; x += 9) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y0, 3, y1 - y0); g.fillStyle = 'rgba(40,44,60,.18)'; g.fillRect(x + 4, y0, 3, y1 - y0); }
}

function compass(g: CanvasRenderingContext2D, cx: number, cy: number, long: number, short: number, inner: number) {
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
    const r = i % 4 === 0 ? long : i % 2 === 0 ? short : inner;
    g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.closePath();
}

function drawFront(g: CanvasRenderingContext2D, def: PackDef, photo: HTMLImageElement | null) {
  const { a, b, ink } = def.palette;
  const r = rng([...def.kind].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7));
  g.clearRect(0, 0, TX, TY);
  const bg = g.createLinearGradient(0, 0, TX * 0.3, TY); bg.addColorStop(0, a); bg.addColorStop(1, b); g.fillStyle = bg; g.fillRect(0, 0, TX, TY);
  // guilloché rings + rays behind the hero
  const cx = TX / 2, cy = TY * 0.5;
  g.save(); g.translate(cx, cy);
  for (let i = 0; i < 36; i++) { g.rotate((Math.PI * 2) / 36); g.globalAlpha = i % 2 ? 0.12 : 0.05; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1100, -80); g.lineTo(1100, 80); g.fill(); }
  g.restore();
  g.globalAlpha = 0.14; g.strokeStyle = '#fff'; g.lineWidth = 3;
  for (let i = 1; i < 18; i++) { g.beginPath(); g.arc(cx, cy, i * 46, 0, Math.PI * 2); g.stroke(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 160; i++) { g.globalAlpha = r() * 0.7; g.fillStyle = '#fff'; g.beginPath(); g.arc(r() * TX, r() * TY, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  const halo = g.createRadialGradient(cx, cy, 80, cx, cy, 560); halo.addColorStop(0, 'rgba(255,255,255,.45)'); halo.addColorStop(0.45, ink + '66'); halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = halo; g.fillRect(0, 0, TX, TY);

  // hero window: a featured article picture, framed like a card art window
  const hw = 700, hh = 560, hx = cx - hw / 2, hy = TY * 0.33;
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 50; g.shadowOffsetY = 24;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(hx - 16, hy - 16, hw + 32, hh + 32, 40); g.fill(); g.restore();
  const rim = g.createLinearGradient(hx, hy, hx + hw, hy + hh); rim.addColorStop(0, '#f4f6fb'); rim.addColorStop(0.5, ink); rim.addColorStop(1, '#ffffff');
  g.fillStyle = rim; g.beginPath(); g.roundRect(hx - 10, hy - 10, hw + 20, hh + 20, 34); g.fill();
  g.save(); g.beginPath(); g.roundRect(hx, hy, hw, hh, 26); g.clip();
  if (photo && photo.naturalWidth) {
    const ir = photo.naturalWidth / photo.naturalHeight;
    // blurred cover backdrop, then the whole picture centred (never crops the subject)
    g.filter = 'blur(18px) brightness(.6) saturate(1.2)';
    const cs = Math.max(hw / photo.naturalWidth, hh / photo.naturalHeight) * 1.15;
    g.drawImage(photo, cx - (photo.naturalWidth * cs) / 2, hy + hh / 2 - (photo.naturalHeight * cs) / 2, photo.naturalWidth * cs, photo.naturalHeight * cs);
    g.filter = 'none';
    const fill = Math.abs(Math.log(ir / (hw / hh))) < 0.14;
    const s = fill ? Math.max(hw / photo.naturalWidth, hh / photo.naturalHeight) : Math.min(hw / photo.naturalWidth, hh / photo.naturalHeight);
    const w = photo.naturalWidth * s, h = photo.naturalHeight * s;
    g.drawImage(photo, cx - w / 2, hy + hh / 2 - h / 2, w, h);
    const gl = g.createLinearGradient(hx, hy, hx + hw, hy + hh); gl.addColorStop(0, 'rgba(255,255,255,.22)'); gl.addColorStop(0.45, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = gl; g.fillRect(hx, hy, hw, hh);
  } else {
    const gr = g.createRadialGradient(cx, hy + hh / 2, 20, cx, hy + hh / 2, 420); gr.addColorStop(0, '#3c62ff'); gr.addColorStop(1, '#0b1240');
    g.fillStyle = gr; g.fillRect(hx, hy, hw, hh);
    compass(g, cx, hy + hh / 2, 230, 120, 44); g.fillStyle = '#dfe6ff'; g.fill();
    g.beginPath(); g.arc(cx, hy + hh / 2, 70, 0, 7); g.fillStyle = '#ffcf5a'; g.fill();
    g.font = '900 96px "Archivo Variable", Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1a04'; g.fillText('L', cx, hy + hh / 2 + 6);
  }
  g.restore();

  // logo under the tear line
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const ly = TY * 0.27;
  g.font = '900 150px "Archivo Variable", Inter, system-ui, sans-serif';
  g.lineWidth = 28; g.strokeStyle = '#0b0f2e'; g.strokeText('LEXIKA', cx, ly);
  const lg = g.createLinearGradient(0, ly - 120, 0, ly); lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.55, '#f2f4ff'); lg.addColorStop(1, ink);
  g.fillStyle = lg; g.fillText('LEXIKA', cx, ly);

  // name banner
  const by = TY * 0.745;
  g.save(); g.translate(cx, by);
  g.fillStyle = '#0b0f2e'; g.beginPath(); g.roundRect(-410, -66, 820, 132, 66); g.fill();
  g.strokeStyle = ink; g.lineWidth = 8; g.stroke();
  g.font = '900 34px Inter, system-ui, sans-serif'; g.fillStyle = ink; g.textBaseline = 'middle'; g.fillText('BOOSTER', 0, -26);
  let fs = 78;
  do { g.font = `900 ${fs}px "Archivo Variable", Inter, system-ui, sans-serif`; fs -= 4; } while (g.measureText(def.name.toUpperCase()).width > 720 && fs > 30);
  g.fillStyle = '#fff'; g.fillText(def.name.toUpperCase(), 0, 22);
  g.restore();
  g.font = '800 46px Inter, system-ui, sans-serif'; g.textBaseline = 'alphabetic';
  const pill = `${def.size} CARTES`; const tw = g.measureText(pill).width + 90;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(cx - tw / 2, TY * 0.81, tw, 84, 42); g.fill();
  g.fillStyle = '#0b0f2e'; g.fillText(pill, cx, TY * 0.81 + 58);
  g.font = '700 26px Inter, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.82)';
  g.fillText('CARTES ENCYCLOPÉDIQUES À COLLECTIONNER', cx, TY * 0.905);

  // tear line
  const ty = PX(TEAR);
  g.setLineDash([22, 16]); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.85)';
  g.beginPath(); g.moveTo(40, ty); g.lineTo(TX - 40, ty); g.stroke(); g.setLineDash([]);
  g.textAlign = 'left'; g.font = '800 30px Inter, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.95)'; g.fillText('TIRER ICI  ›', 52, ty - 22);
  crimp(g, 0, PX(H / 2 - CR)); crimp(g, PX(-H / 2 + CR), TY);
}

function drawBack(g: CanvasRenderingContext2D, def: PackDef) {
  const { a, b, ink } = def.palette;
  const bg = g.createLinearGradient(0, 0, 0, TY); bg.addColorStop(0, b); bg.addColorStop(1, a); g.fillStyle = bg; g.fillRect(0, 0, TX, TY);
  g.globalAlpha = 0.1; g.strokeStyle = '#fff'; g.lineWidth = 3;
  for (let i = 1; i < 26; i++) { g.beginPath(); g.arc(TX / 2, TY * 0.45, i * 40, 0, 7); g.stroke(); }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(6,8,26,.6)'; g.beginPath(); g.roundRect(90, TY * 0.22, TX - 180, TY * 0.56, 40); g.fill();
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '900 72px "Archivo Variable", Inter, system-ui, sans-serif'; g.fillText('LEXIKA', 140, TY * 0.22 + 110);
  g.font = '700 38px Inter, system-ui, sans-serif'; g.fillStyle = ink; g.fillText(`Booster ${def.name}`, 140, TY * 0.22 + 166);
  g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '600 34px Inter, system-ui, sans-serif';
  ['Chaque carte est un vrai article', 'de Wikipédia, avec sa photo et', 'sa première phrase.', '', 'Plus un article est lu,', 'plus la carte est rare.'].forEach((l, i) => g.fillText(l, 140, TY * 0.22 + 250 + i * 50));
  const RN = ['Commune', 'Peu commune', 'Rare', 'Super rare', 'Ultra rare', 'Légendaire'];
  const RC = ['#b8c0cc', '#5fd6a4', '#5aa9ff', '#b57bff', '#ff6fb5', '#ffcf5a'];
  RN.forEach((n, i) => {
    const y = TY * 0.22 + 600 + i * 50;
    g.save(); g.translate(158, y - 12); g.rotate(Math.PI / 4); g.fillStyle = RC[i]; g.fillRect(-11, -11, 22, 22); g.restore();
    g.fillStyle = '#fff'; g.font = '700 32px Inter, system-ui, sans-serif'; g.fillText(n, 190, y);
  });
  g.font = '600 22px Inter, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText('Textes et images : Wikipédia · CC BY-SA', 120, TY * 0.86);
  crimp(g, 0, PX(H / 2 - CR)); crimp(g, PX(-H / 2 + CR), TY);
}

let MAPS: [THREE.CanvasTexture, THREE.CanvasTexture] | null = null;
function surfaceMaps() {
  if (MAPS) return MAPS;
  const w = 512, h = 800, hm = new Float32Array(w * h), r = rng(42);
  const cTop = (PX(H / 2 - CR) / TY) * h, cBot = (PX(-H / 2 + CR) / TY) * h;
  const creases = Array.from({ length: 26 }, () => ({ x: r() * w, y: r() * h, a: (r() - 0.5) * 1.6 + (r() > 0.7 ? 1.57 : 0), l: 40 + r() * 220, s: (r() > 0.5 ? 1 : -1) * (0.3 + r() * 0.7), wd: 1.2 + r() * 3 }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = (r() - 0.5) * 0.05;
    if (y < cTop || y > cBot) v += 0.5 * Math.sin((x / w) * Math.PI * 2 * 57);
    else for (const c of creases) {
      const dx = x - c.x, dy = y - c.y, ca = Math.cos(c.a), sa = Math.sin(c.a);
      const u = dx * ca + dy * sa, n = -dx * sa + dy * ca;
      if (Math.abs(u) < c.l) v += c.s * Math.exp(-(n * n) / (c.wd * c.wd)) * (1 - Math.abs(u) / c.l) * 0.9;
    }
    hm[y * w + x] = v;
  }
  const [nc, ng] = canvas(w, h), [oc, og] = canvas(w, h);
  const id = ng.createImageData(w, h), od = og.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const l = hm[y * w + Math.max(0, x - 1)], rr = hm[y * w + Math.min(w - 1, x + 1)], u = hm[Math.max(0, y - 1) * w + x], dd = hm[Math.min(h - 1, y + 1) * w + x];
    let nx = (l - rr) * 2.2, ny = (dd - u) * 2.2, nz = 1; const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    id.data[i * 4] = (nx * 0.5 + 0.5) * 255; id.data[i * 4 + 1] = (ny * 0.5 + 0.5) * 255; id.data[i * 4 + 2] = (nz * 0.5 + 0.5) * 255; id.data[i * 4 + 3] = 255;
    const cz = y < cTop || y > cBot;
    od.data[i * 4] = 255; od.data[i * 4 + 1] = (cz ? 0.3 : 0.26 + Math.abs(hm[i]) * 0.2) * 255; od.data[i * 4 + 2] = (cz ? 0.95 : 0.55) * 255; od.data[i * 4 + 3] = 255;
  }
  ng.putImageData(id, 0, 0); og.putImageData(od, 0, 0);
  MAPS = [new THREE.CanvasTexture(nc), new THREE.CanvasTexture(oc)];
  return MAPS;
}

function cardBackTexture() {
  const [c, g] = canvas(512, 716);
  g.fillStyle = '#c7d0ea'; g.beginPath(); g.roundRect(0, 0, 512, 716, 32); g.fill();
  const gr = g.createRadialGradient(256, 330, 20, 256, 340, 430); gr.addColorStop(0, '#3c62ff'); gr.addColorStop(0.4, '#2236b4'); gr.addColorStop(1, '#090c33');
  g.fillStyle = gr; g.beginPath(); g.roundRect(16, 16, 480, 684, 22); g.fill();
  g.strokeStyle = 'rgba(159,180,255,.2)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(256, 326, 30 + i * 18, 0, 7); g.stroke(); }
  g.beginPath(); g.arc(256, 326, 160, 0, 7); g.lineWidth = 10; g.strokeStyle = '#dfe6ff'; g.stroke();
  compass(g, 256, 326, 138, 75, 28); g.fillStyle = '#dfe6ff'; g.fill();
  compass(g, 256, 326, 96, 52, 20); g.fillStyle = '#1b2a8f'; g.fill();
  g.beginPath(); g.arc(256, 326, 44, 0, 7); g.fillStyle = '#ffcf5a'; g.fill();
  g.font = '900 58px "Archivo Variable", Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1a04'; g.fillText('L', 256, 330);
  g.font = '900 62px "Archivo Variable", Inter, system-ui, sans-serif'; g.fillStyle = '#eef2ff'; g.fillText('LEXIKA', 256, 560);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function blobTexture(color: string) {
  const [c, g] = canvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function studioEnv(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12), new THREE.MeshBasicMaterial({ color: 0x1c2244, side: THREE.BackSide })));
  const panel = (w: number, h: number, col: number, int: number, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(int), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m);
  };
  panel(5, 1.2, 0xffffff, 9, 0, 3.9, 0, 0, Math.PI / 2);
  panel(1.4, 5, 0xffffff, 6, -5.9, 0.6, 1, Math.PI / 2);
  panel(1.2, 4, 0xd6e0ff, 5, 5.9, 0.2, -1, -Math.PI / 2);
  panel(3, 1.6, 0x9ad8ff, 4, 2, 1.6, 5.9, Math.PI);
  panel(2.4, 0.7, 0xffffff, 10, -1.6, 2.2, 5.9, Math.PI);
  panel(4, 0.5, 0xb489ff, 3, 0, -3.9, 0, 0, -Math.PI / 2);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.035).texture; pm.dispose();
  return tex;
}

interface Built {
  g: THREE.Group; pivot: THREE.Group; strip: THREE.Group; sF: THREE.Mesh; sB: THREE.Mesh; cards: THREE.Group;
  front: THREE.CanvasTexture; ctx: CanvasRenderingContext2D; mats: Mat[]; def: PackDef;
  enter?: { t: number; dir: number } | null; leaving?: { t: number; dir: number } | null;
}
export type StageEvent = 'tap' | 'tearing' | 'torn' | 'swipe';

/* ---------------- Stage ---------------- */
export class BoosterStage {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private cache = new Map<string, Built>();
  private photos = new Map<string, HTMLImageElement>();
  private cur: Built | null = null;
  private leavers: Built[] = [];
  private handlers: Partial<Record<StageEvent, (v?: number) => void>> = {};
  private mode: 'idle' | 'open' = 'idle';
  private yaw = 0; private vyaw = 0; private pitch = 0;
  private tear = 0; private torn = 0; private emergeT = -1; private emergeRes: (() => void) | null = null;
  private autoT: { t: number; from: number } | null = null;
  private drag: { x: number; y: number; lx: number; moved: number; startTear: number; t: number } | null = null;
  private hover: { x: number; y: number } | null = null;
  private shadow: THREE.Mesh; private dust: THREE.Points;
  private host: HTMLElement | null = null;
  private ro: ResizeObserver; private io: IntersectionObserver;
  private onScreen = true; private raf = 0; private last = 0; private t0 = performance.now();
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    const R = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }));
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.environment = studioEnv(R);
    this.camera.position.set(0, 0, 4.2);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x302050, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-2, 3, 4); this.scene.add(key);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ map: blobTexture('rgba(0,0,0,.55)'), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = -1.05; this.scene.add(this.shadow);
    const n = 60, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 3.4; p[i * 3 + 1] = (Math.random() - 0.5) * 2.6; p[i * 3 + 2] = (Math.random() - 0.5) * 1.6 - 0.4; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.dust = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.045, map: blobTexture('rgba(255,255,255,1)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }));
    this.scene.add(this.dust);
    this.bindPointer();
    this.ro = new ResizeObserver(() => this.resize());
    this.io = new IntersectionObserver(([e]) => { this.onScreen = e.isIntersecting; this.kick(); });
    document.addEventListener('visibilitychange', this.kick);
  }

  setHandlers(h: Partial<Record<StageEvent, (v?: number) => void>>) { this.handlers = h; }
  private emit(ev: StageEvent, v?: number) { this.handlers[ev]?.(v); }

  mount(el: HTMLElement) {
    this.host = el; el.appendChild(this.canvas);
    this.ro.observe(el); this.io.observe(this.canvas);
    this.resize(); this.kick();
  }
  unmount() {
    if (this.host) this.ro.unobserve(this.host);
    this.io.unobserve(this.canvas);
    this.canvas.remove(); this.host = null;
    cancelAnimationFrame(this.raf); this.raf = 0;
  }
  private kick = () => { if (!this.raf && this.host && this.onScreen && !document.hidden) { this.last = 0; this.raf = requestAnimationFrame(this.loop); } };

  private resize() {
    if (!this.host) return;
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.fit(); this.camera.updateProjectionMatrix();
  }
  private fit() {
    const a = this.camera.aspect, need = this.mode === 'open' ? 2.1 : 1.95;
    const fov = (this.camera.fov * Math.PI) / 180;
    let d = need / 2 / Math.tan(fov / 2);
    if (a < (W * 1.3) / need) d = (d * ((W * 1.3) / need)) / a;
    this.camera.position.z = Math.max(3.4, d + 0.1);
  }

  private build(def: PackDef): Built {
    const hit = this.cache.get(def.kind); if (hit) return hit;
    const [nrm, orm] = surfaceMaps();
    const [fc, fctx] = canvas(TX, TY); drawFront(fctx, def, this.photos.get(def.kind) ?? null);
    const front = new THREE.CanvasTexture(fc); front.colorSpace = THREE.SRGBColorSpace; front.anisotropy = 8;
    const [bc, bctx] = canvas(TX, TY); drawBack(bctx, def);
    const back = new THREE.CanvasTexture(bc); back.colorSpace = THREE.SRGBColorSpace; back.anisotropy = 8;
    const gold = def.kind === 'dore';
    const mk = (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({
      map, normalMap: nrm, normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: gold ? 0.9 : 0.75,
      clearcoat: 1, clearcoatRoughness: 0.14, iridescence: gold ? 0.2 : 0.4, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 720],
      envMapIntensity: 1.35, sheen: 0.4, sheenColor: new THREE.Color(def.palette.ink), sheenRoughness: 0.4,
    });
    const mf = mk(front), mb = mk(back);
    const inner = new THREE.MeshStandardMaterial({ color: 0xcfd3dc, metalness: 1, roughness: 0.35, side: THREE.BackSide });
    const g = new THREE.Group();
    const bodyF = new THREE.Mesh(part(-H / 2, TEAR, 40, 70, true, true, false), mf);
    const bodyB = new THREE.Mesh(part(-H / 2, TEAR, 40, 70, false, true, false), mb);
    g.add(bodyF, bodyB, new THREE.Mesh(bodyF.geometry, inner), new THREE.Mesh(bodyB.geometry, inner));
    // the strip lives in a pivot at its own centre so it can spin on itself when it flies off
    const pivot = new THREE.Group(); pivot.position.set(0, TEAR + L / 2, 0);
    const strip = new THREE.Group(); strip.position.set(0, -(TEAR + L / 2), 0);
    const sF = new THREE.Mesh(part(TEAR, H / 2, 64, 24, true, false, true), mf.clone());
    const sB = new THREE.Mesh(part(TEAR, H / 2, 64, 24, false, false, true), mb.clone());
    strip.add(sF, sB); pivot.add(strip); g.add(pivot);
    const cb = cardBackTexture(); const cards = new THREE.Group();
    for (let i = 0; i < def.size; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.174), new THREE.MeshStandardMaterial({ map: cb, roughness: 0.4, metalness: 0.15, side: THREE.DoubleSide, transparent: true }));
      m.position.set(0, -0.2, 0.012 - i * 0.006); cards.add(m);
    }
    cards.visible = false; g.add(cards);
    const o: Built = { g, pivot, strip, sF, sB, cards, front, ctx: fctx, mats: [mf, mb, sF.material as Mat, sB.material as Mat, inner], def };
    this.cache.set(def.kind, o);
    return o;
  }

  /** Sets the featured picture printed on a pack (CORS-enabled image only, or the WebGL canvas would be tainted). */
  setPhoto(def: PackDef, url: string) {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
    img.onload = () => {
      this.photos.set(def.kind, img);
      const o = this.cache.get(def.kind);
      if (o) { drawFront(o.ctx, def, img); o.front.needsUpdate = true; this.kick(); }
    };
    img.src = url;
  }

  setPack(def: PackDef, dir = 0) {
    const o = this.build(def);
    if (this.cur && this.cur !== o) { const old = this.cur; old.leaving = { t: 0, dir: dir || 1 }; this.leavers = this.leavers.filter((x) => x !== o); this.leavers.push(old); }
    if (this.cur !== o) { this.scene.add(o.g); o.enter = { t: 0, dir }; o.leaving = null; }
    this.cur = o; this.resetPack(o);
    (this.dust.material as THREE.PointsMaterial).color = new THREE.Color(def.palette.ink);
    this.kick();
  }
  private resetPack(o: Built) {
    this.tear = 0; this.torn = 0; this.emergeT = -1; this.autoT = null;
    o.pivot.position.set(0, TEAR + L / 2, 0); o.pivot.rotation.set(0, 0, 0); o.strip.visible = true; o.cards.visible = false;
    o.g.visible = true; o.g.position.set(0, 0, 0); o.g.rotation.set(0, 0, 0); o.g.scale.setScalar(1);
    o.mats.forEach((m) => fade(m, 1));
    o.cards.position.set(0, 0, 0);
    o.cards.children.forEach((m, i) => { m.position.set(0, -0.2, 0.012 - i * 0.006); m.rotation.set(0, 0, 0); });
    this.deform(o, 0); this.yaw = 0; this.vyaw = 0;
  }
  setMode(m: 'idle' | 'open') { this.mode = m; this.fit(); this.camera.updateProjectionMatrix(); if (this.cur) this.resetPack(this.cur); this.kick(); }

  private bindPointer() {
    const c = this.canvas;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', (e) => { this.drag = { x: e.clientX, y: e.clientY, lx: e.clientX, moved: 0, startTear: this.tear, t: performance.now() }; c.setPointerCapture(e.pointerId); this.vyaw = 0; this.kick(); });
    c.addEventListener('pointermove', (e) => {
      if (!this.drag) {
        if (this.mode === 'idle' && e.pointerType === 'mouse') { const b = c.getBoundingClientRect(); this.hover = { x: (e.clientX - b.left) / b.width - 0.5, y: (e.clientY - b.top) / b.height - 0.5 }; this.kick(); }
        return;
      }
      const dx = e.clientX - this.drag.lx; this.drag.lx = e.clientX; this.drag.moved += Math.abs(dx) + Math.abs(e.movementY || 0);
      if (this.mode === 'idle') { this.yaw += dx * 0.012; this.vyaw = dx * 0.012; this.pitch = clamp((e.clientY - this.drag.y) * 0.004, -0.35, 0.35); }
      else if (this.torn === 0 && !this.autoT) {
        const p = clamp(this.drag.startTear + Math.abs(e.clientX - this.drag.x) / (c.clientWidth * 0.5), 0, 1);
        if (p > this.tear) { this.tear = p; this.emit('tearing', p); }
        if (this.tear >= 1) this.finishTear();
      }
      this.kick();
    });
    const up = () => {
      if (!this.drag) return;
      const { moved, x, lx, t } = this.drag; this.drag = null; this.pitch = 0;
      if (moved < 8) this.emit('tap');
      else if (this.mode === 'idle' && Math.abs(lx - x) > 90 && performance.now() - t < 350) { this.vyaw = 0; this.emit('swipe', lx < x ? 1 : -1); }
      this.kick();
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => { this.hover = null; });
  }

  /** Opens the pack without a gesture (button / keyboard). */
  autoTear() { if (this.torn || this.autoT) return; this.autoT = { t: 0, from: this.tear }; this.kick(); }
  private finishTear() { if (this.torn) return; this.tear = 1; this.torn = 0.0001; this.emit('torn'); navigator.vibrate?.(18); }
  emerge(): Promise<void> {
    return new Promise((res) => { this.emergeT = 0; this.emergeRes = res; if (this.cur) this.cur.cards.visible = true; this.kick(); });
  }

  /**
   * Peel, like a sardine-can key: the tear front runs left → right; everything behind it is
   * lifted up and wound into a roll (axis vertical, on the viewer's side) that sits at the front
   * and grows as it advances. The free end ends up innermost, the roll tilts upward, never down.
   */
  private deform(o: Built, p: number) {
    const xF = -W / 2 + p * (W + 0.02);            // tear front
    const P = Math.max(0, xF + W / 2);             // peeled length
    const f = Math.min(0.05, P);                   // short flat lead-in before the roll
    const r0 = 0.036;
    const tilt = Math.min(0.42, P * 0.9);          // the peeled part swings upward around the front
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    for (const mesh of [o.sF, o.sB]) {
      const g = mesh.geometry, PA = g.attributes.position as THREE.BufferAttribute, O = g.userData.orig as Float32Array;
      for (let i = 0; i < PA.count; i++) {
        const x = O[i * 3], y = O[i * 3 + 1], z = O[i * 3 + 2];
        const t = xF - x;                          // distance behind the front
        if (t <= 0 || p <= 0) { PA.setXYZ(i, x, y, z); continue; }
        const soft = sm(t / 0.04);
        let lx: number, lz: number;
        if (t <= f) { lx = -t; lz = z + soft * t * 0.35; }
        else {
          const u = t - f;
          const r = r0 + 0.016 * (1 - u / Math.max(1e-3, P - f));  // outer turns are larger
          const th = u / r;
          lx = -f - Math.sin(th) * (r - z);
          lz = f * 0.35 + r - Math.cos(th) * (r - z);
        }
        // swing up around the front, so the roll climbs instead of drooping
        const ly = y - TEAR;
        const rx = lx * ct + ly * st * soft, ry = -lx * st * soft + ly * (1 - (1 - ct) * soft);
        PA.setXYZ(i, xF + rx, TEAR + ry + soft * (0.03 + P * 0.16), lz);
      }
      PA.needsUpdate = true; g.computeVertexNormals();
    }
  }

  private loop = (now: number) => {
    this.raf = 0;
    if (!this.host || !this.onScreen || document.hidden) return;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    const t = (now - this.t0) / 1000;
    const float = this.reduced ? 0 : 1;
    const o = this.cur;
    if (o) {
      if (o.enter) { o.enter.t += dt * 2.6; const e = ease(o.enter.t); o.g.position.x = (1 - e) * 2.2 * o.enter.dir; o.g.scale.setScalar(0.7 + 0.3 * e); if (o.enter.t >= 1) o.enter = null; }
      if (this.mode === 'idle') {
        if (!this.drag) {
          this.vyaw *= 0.94; this.yaw += this.vyaw;
          if (Math.abs(this.vyaw) < 0.002) { const target = Math.round(this.yaw / Math.PI) * Math.PI; this.yaw += (target - this.yaw) * 0.06; }
        }
        const hy = this.hover ? this.hover.x * 0.5 : 0, hp = this.hover ? this.hover.y * 0.3 : 0;
        o.g.rotation.y = this.yaw + Math.sin(t * 0.7) * 0.22 * float + hy;
        o.g.rotation.x = this.pitch + Math.sin(t * 0.9) * 0.05 * float + hp;
        o.g.rotation.z = Math.sin(t * 0.6) * 0.04 * float;
        if (!o.enter) o.g.position.y = Math.sin(t * 1.3) * 0.06 * float;
      } else {
        o.g.rotation.y = Math.sin(t * 0.8) * 0.06 * (1 - this.tear) * float;
        o.g.rotation.x = -0.05 + Math.sin(t) * 0.02 * float; o.g.rotation.z = 0;
        o.g.position.y += (0 - o.g.position.y) * 0.1;
        if (this.autoT) {
          this.autoT.t += dt * 1.5; this.tear = this.autoT.from + (1 - this.autoT.from) * ease(this.autoT.t); this.emit('tearing', this.tear);
          if (this.autoT.t >= 1) { this.autoT = null; this.finishTear(); }
        }
        if (this.torn < 0.2) this.deform(o, this.tear);
        if (this.torn > 0) {
          // the rolled strip keeps rolling and rises away
          this.torn = Math.min(1, this.torn + dt * 1.1);
          const f = ease(this.torn);
          o.pivot.position.set(f * 0.5, TEAR + L / 2 + f * 1.7, f * 0.7);
          o.pivot.rotation.set(-f * 0.6, f * 2.4, -f * 0.7);
          [o.sF.material as Mat, o.sB.material as Mat].forEach((m) => fade(m, 1 - sm(this.torn * 1.6 - 0.5)));
          if (this.torn >= 1) o.strip.visible = false;
        }
        if (this.emergeT >= 0) {
          // cards slide up out of the pack, the pack sinks away, the stack comes to the viewer
          this.emergeT = Math.min(1, this.emergeT + dt * 0.9); const e = this.emergeT;
          const rise = ease(e / 0.5), come = sm((e - 0.4) / 0.6);
          o.cards.children.forEach((m, i) => {
            m.position.y = -0.2 + rise * 0.95 - come * 0.75;
            m.position.z = 0.012 - i * 0.006 + come * 1.1;
            m.rotation.z = (i - 2) * 0.02 * (1 - come);
          });
          o.g.position.y = -come * 1.6;
          o.cards.position.y = come * 1.6;
          [o.mats[0], o.mats[1], o.mats[4]].forEach((m) => fade(m, 1 - sm((e - 0.35) / 0.4)));
          if (e >= 1 && this.emergeRes) { o.g.visible = false; const r = this.emergeRes; this.emergeRes = null; r(); }
        }
      }
      this.shadow.position.x = o.g.position.x;
      (this.shadow.material as THREE.MeshBasicMaterial).opacity = this.mode === 'idle' ? 0.9 - o.g.position.y * 2 : 0.5;
      this.shadow.scale.x = 1 - Math.abs(Math.sin(o.g.rotation.y)) * 0.5;
    }
    for (const lv of this.leavers) { lv.leaving!.t += dt * 2.6; const e = ease(lv.leaving!.t); lv.g.position.x = -e * 2.2 * lv.leaving!.dir; lv.g.scale.setScalar(1 - 0.3 * e); if (lv.leaving!.t >= 1) { this.scene.remove(lv.g); lv.leaving = null; } }
    this.leavers = this.leavers.filter((lv) => lv.leaving);
    const dp = this.dust.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dp.count; i++) { let y = dp.getY(i) + dt * (0.04 + (i % 5) * 0.012) * float; if (y > 1.4) y = -1.4; dp.setY(i, y); }
    dp.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  };
}

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
