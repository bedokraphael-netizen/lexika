/**
 * The 3D booster: a foil sachet (MeshPhysicalMaterial: clear-coat, iridescence, crimp normal map)
 * floating in a studio light rig. Drag to turn it; in "open" mode, swipe across the top: the strip
 * peels off from the left, lifts UP and rolls on itself, then flies away and the cards rise out.
 */
import * as THREE from 'three';
import type { PackDef } from '../../domain/types';
import { HERO, TX, TY, cardBack, drawBack, drawFront, packStyle, photoCanvas, rng } from './packArt';

const W = 1, H = 1.56, CR = 0.075, TEAR = H / 2 - 0.17, T = 0.075;
const L = H / 2 - TEAR;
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
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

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

let CARD_BACK: THREE.CanvasTexture | null = null;
function cardBackTexture() {
  if (CARD_BACK) return CARD_BACK; // one for every pack
  const [c, g] = canvas(512, 716);
  cardBack(g, 512, 716);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; CARD_BACK = t; return t;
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

type HeroMat = THREE.MeshStandardMaterial;
interface Built {
  g: THREE.Group; pivot: THREE.Group; strip: THREE.Group; sF: THREE.Mesh; sB: THREE.Mesh; cards: THREE.Group;
  front: THREE.CanvasTexture; ctx: CanvasRenderingContext2D; mats: Mat[]; def: PackDef;
  enter?: { t: number; dir: number } | null; leaving?: { t: number; from: number; to: number } | null;
  /** Two photo layers over the picture window, cross-faded when the featured picture changes. */
  heroes: [THREE.Mesh, THREE.Mesh]; shown: number; hasPhoto: boolean;
  urls: string[]; urlIdx: number; lastSwap: number; busy: boolean; fade: { t: number } | null; alpha: number; compiled?: boolean;
}
const PHOTO_EVERY = 6500;
const HERO_W = (HERO.w / TX) * W, HERO_H = (HERO.h / TY) * H;
const HERO_CY = H / 2 - ((HERO.y + HERO.h / 2) / TY) * H;
/** A grid that hugs the sachet's bulge, just above it, so the photo sits on the foil. */
function heroGeometry() {
  const g = new THREE.PlaneGeometry(HERO_W, HERO_H, 24, 16);
  const P = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) P.setZ(i, bulge(P.getX(i), P.getY(i) + HERO_CY) + 0.0025);
  g.translate(0, HERO_CY, 0);
  g.computeVertexNormals();
  return g;
}
export type StageEvent = 'tap' | 'tearing' | 'torn' | 'swipe';

/* ---------------- Stage ---------------- */
export class BoosterStage {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private cache = new Map<string, Built>();
  private textures = new Map<string, Promise<THREE.CanvasTexture | null>>();
  private pendingPhotos = new Map<string, string[]>();
  private cur: Built | null = null;
  private leavers: Built[] = [];
  private handlers: Partial<Record<StageEvent, (v?: number) => void>> = {};
  private mode: 'idle' | 'open' = 'idle';
  private camTarget = 4.2; private camInit = false; private lastTear = -1; private roomy = false;
  private yaw = 0; private pitch = 0;
  /** Carousel: x of the current pack (follows the finger), the neighbour peeking in, and who the neighbours are. */
  private slide = 0; private peek: Built | null = null; private nb: { prev?: PackDef; next?: PackDef } = {};
  private vel: { x: number; t: number }[] = [];
  private tear = 0; private torn = 0; private emergeT = -1; private emergeRes: (() => void) | null = null;
  private autoT: { t: number; from: number } | null = null;
  private drag: { x: number; y: number; lx: number; moved: number; startTear: number; t: number; s0: number } | null = null;
  private hover: { x: number; y: number } | null = null;
  private shadow: THREE.Mesh; private dust: THREE.Points;
  private host: HTMLElement | null = null;
  private ro: ResizeObserver; private io: IntersectionObserver;
  private onScreen = true; private raf = 0; private last = 0; private t0 = performance.now();
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private coarse = matchMedia('(pointer: coarse)').matches; private skip = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    const R = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }));
    // phones: a 3× screen at full resolution costs 2.25× the pixels of 2× for no visible gain on a pack
    const coarse = matchMedia('(pointer: coarse)').matches;
    R.setPixelRatio(Math.min(document.documentElement.dataset.quality === 'low' ? 1.4 : coarse ? 1.75 : 2, devicePixelRatio || 1));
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
  private paused = false;
  /** Stops drawing while something covers the scene (the reveal), resumes after. */
  pause(on: boolean) { this.paused = on; if (on) { cancelAnimationFrame(this.raf); this.raf = 0; } else this.kick(); }
  private kick = () => { if (!this.raf && !this.paused && this.host && this.onScreen && !document.hidden) { this.last = 0; this.raf = requestAnimationFrame(this.loop); } };

  private resize() {
    if (!this.host) return;
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.fit(); this.camera.updateProjectionMatrix();
  }
  private fit() {
    const a = this.camera.aspect, need = this.roomy ? 3.1 : this.mode === 'open' ? 2.1 : 1.95;
    const fov = (this.camera.fov * Math.PI) / 180;
    let d = need / 2 / Math.tan(fov / 2);
    if (a < (W * 1.3) / need) d = (d * ((W * 1.3) / need)) / a;
    this.camTarget = Math.max(3.4, d + 0.1);
    if (!this.camInit) { this.camInit = true; this.camera.position.z = this.camTarget; }
  }

  private build(def: PackDef): Built {
    const hit = this.cache.get(def.kind); if (hit) return hit;
    const [nrm, orm] = surfaceMaps();
    const style = packStyle(def.kind);
    // phones: the pack is ~400 px wide on screen, a 1024 px face only costs memory and upload time
    const TS = this.coarse ? 0.62 : 1;
    const [fc, fctx] = canvas(Math.round(TX * TS), Math.round(TY * TS)); fctx.scale(TS, TS); drawFront(fctx, def, PX(TEAR), PX(H / 2 - CR), PX(-H / 2 + CR));
    const front = new THREE.CanvasTexture(fc); front.colorSpace = THREE.SRGBColorSpace; front.anisotropy = 8;
    const [bc, bctx] = canvas(Math.round(TX * TS), Math.round(TY * TS)); bctx.scale(TS, TS); drawBack(bctx, def, PX(H / 2 - CR), PX(-H / 2 + CR));
    const back = new THREE.CanvasTexture(bc); back.colorSpace = THREE.SRGBColorSpace; back.anisotropy = 8;
    const f = style.foil;
    const mk = (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({
      map, normalMap: nrm, normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: orm, metalnessMap: orm, roughness: f.roughness, metalness: f.metalness,
      clearcoat: f.clearcoat, clearcoatRoughness: 0.14, iridescence: f.iridescence, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 720],
      envMapIntensity: 1.35, sheen: this.coarse ? 0 : 0.4, sheenColor: new THREE.Color(def.palette.ink), sheenRoughness: 0.4, // sheen: a whole extra lighting pass, invisible on a phone
    });
    const mf = mk(front), mb = mk(back);
    const inner = new THREE.MeshStandardMaterial({ color: 0xcfd3dc, metalness: 1, roughness: 0.35, side: THREE.BackSide });
    const g = new THREE.Group();
    const bodyF = new THREE.Mesh(part(-H / 2, TEAR, 40, 70, true, true, false), mf);
    const bodyB = new THREE.Mesh(part(-H / 2, TEAR, 40, 70, false, true, false), mb);
    g.add(bodyF, bodyB, new THREE.Mesh(bodyF.geometry, inner), new THREE.Mesh(bodyB.geometry, inner));
    const hg = heroGeometry();
    const heroMat = () => new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, roughness: 0.32, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.62, envMapIntensity: 0.7, depthWrite: false });
    const heroes: [THREE.Mesh, THREE.Mesh] = [new THREE.Mesh(hg, heroMat()), new THREE.Mesh(hg, heroMat())];
    heroes.forEach((m) => { m.visible = false; g.add(m); });
    // the strip lives in a pivot at its own centre so it can spin on itself when it flies off
    const pivot = new THREE.Group(); pivot.position.set(0, TEAR + L / 2, 0);
    const strip = new THREE.Group(); strip.position.set(0, -(TEAR + L / 2), 0);
    const sF = new THREE.Mesh(part(TEAR, H / 2, 64, 24, true, false, true), mf.clone());
    const sB = new THREE.Mesh(part(TEAR, H / 2, 64, 24, false, false, true), mb.clone());
    strip.add(sF, sB); pivot.add(strip); g.add(pivot);
    const cb = cardBackTexture(); const cards = new THREE.Group();
    for (let i = 0; i < def.size; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.174), new THREE.MeshPhysicalMaterial({ map: cb, roughness: 0.28, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: this.coarse ? 0 : 0.35, iridescenceIOR: 1.3, envMapIntensity: 1.3, side: THREE.DoubleSide }));
      m.position.set(0, -0.2, 0.012 - i * 0.006); cards.add(m);
    }
    cards.visible = false; g.add(cards);
    const o: Built = {
      g, pivot, strip, sF, sB, cards, front, ctx: fctx, mats: [mf, mb, sF.material as Mat, sB.material as Mat, inner], def,
      heroes, shown: 0, hasPhoto: false, urls: [], urlIdx: -1, lastSwap: 0, busy: false, fade: null, alpha: 1,
    };
    this.cache.set(def.kind, o);
    const waiting = this.pendingPhotos.get(def.kind);
    if (waiting) { this.pendingPhotos.delete(def.kind); o.urls = waiting.slice(-10); void this.showNext(o); }
    this.evict();
    return o;
  }

  /** Keeps at most a few packs in GPU memory: the one on screen, its neighbours, the ones moving. */
  private evict() {
    const MAX = this.coarse ? 4 : 6;
    if (this.cache.size <= MAX) return;
    const keep = new Set<Built | null | undefined>([this.cur, this.peek, ...this.leavers]);
    for (const d of [this.nb.prev, this.nb.next]) if (d) keep.add(this.cache.get(d.kind));
    for (const [kind, o] of this.cache) {
      if (this.cache.size <= MAX) break;
      if (keep.has(o)) continue;
      this.cache.delete(kind);
      if (o.g.parent) this.scene.remove(o.g);
      const mats = new Set<THREE.Material>();
      o.g.traverse((m) => {
        const mesh = m as THREE.Mesh; if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((x) => mats.add(x));
      });
      o.front.dispose(); ((o.mats[1] as THREE.MeshPhysicalMaterial).map)?.dispose();
      mats.forEach((x) => x.dispose()); // photo textures are shared (this.textures) and stay
      if (o.urls.length) this.pendingPhotos.set(kind, o.urls);
    }
  }

  /** Loads (once) a photo as a shaped texture. CORS images only: a tainted canvas can't go to WebGL. */
  private texture(url: string, def: PackDef): Promise<THREE.CanvasTexture | null> {
    const key = def.kind + '|' + url;
    let p = this.textures.get(key);
    if (!p) {
      p = new Promise((resolve) => {
        const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
        img.onload = () => {
          try {
            const t = new THREE.CanvasTexture(photoCanvas(img, packStyle(def.kind).shape, this.coarse ? 0.5 : 0.75));
            t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; resolve(t);
          } catch { resolve(null); }
        };
        img.onerror = () => resolve(null);
        img.src = url;
      });
      this.textures.set(key, p);
      if (this.textures.size > 60) { const first = this.textures.keys().next().value!; void this.textures.get(first)?.then((t) => t?.dispose()); this.textures.delete(first); }
    }
    return p;
  }

  /** Featured pictures of a pack (they take turns every few seconds). */
  setPhotos(def: PackDef, urls: string[]) {
    // a pack that is not built yet just remembers its pictures (building all 13 packs at once
    // used to freeze the boosters screen on phones)
    const o = this.cache.get(def.kind);
    if (!o) { const prev = this.pendingPhotos.get(def.kind) ?? []; this.pendingPhotos.set(def.kind, [...prev, ...urls.filter((u) => u && !prev.includes(u))].slice(-10)); return; }
    const fresh = urls.filter((u) => u && !o.urls.includes(u));
    if (!fresh.length) return;
    o.urls = [...o.urls, ...fresh].slice(-10);
    if (!o.hasPhoto && !o.busy) void this.showNext(o);
    else void this.texture(o.urls[(o.urlIdx + 1) % o.urls.length], o.def); // warm the next one
  }

  private async showNext(o: Built) {
    if (!o.urls.length || o.busy) return;
    o.busy = true;
    for (let tries = 0; tries < o.urls.length; tries++) {
      o.urlIdx = (o.urlIdx + 1) % o.urls.length;
      const tex = await this.texture(o.urls[o.urlIdx], o.def);
      if (!tex) continue;
      const incoming = o.heroes[1 - o.shown], mat = incoming.material as HeroMat;
      mat.map = tex; mat.emissiveMap = tex; mat.needsUpdate = true; mat.opacity = 0;
      incoming.visible = true; incoming.renderOrder = 2; o.heroes[o.shown].renderOrder = 1;
      o.fade = { t: 0 }; o.lastSwap = performance.now();
      void this.texture(o.urls[(o.urlIdx + 1) % o.urls.length], o.def);
      this.kick();
      break;
    }
    o.busy = false;
  }

  /** Distance between two packs of the carousel: the neighbour waits just outside the view. */
  private spacing() {
    const halfW = Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.position.z * this.camera.aspect;
    return Math.max(1.25, halfW + W * 0.62);
  }
  /** Compiles every shader of a pack once (cards and photo layers included), off the critical path. */
  private prepare(o: Built) {
    if (o.compiled) return;
    o.compiled = true;
    const inScene = !!o.g.parent;
    if (!inScene) this.scene.add(o.g);
    const prev = [o.cards.visible, ...o.heroes.map((h) => h.visible)];
    o.cards.visible = true; o.heroes.forEach((h) => { h.visible = true; });
    try { this.renderer.compile(this.scene, this.camera); } catch { /* best effort */ }
    // upload the textures now too, so the first frame that shows them (tear, cards rising) does not stall
    try {
      const pm = o.mats[0] as THREE.MeshPhysicalMaterial, bm = o.mats[1] as THREE.MeshPhysicalMaterial;
      for (const t of [pm.map, bm.map, pm.normalMap, pm.roughnessMap, cardBackTexture()]) if (t) this.renderer.initTexture(t);
    } catch { /* best effort */ }
    o.cards.visible = prev[0]; o.heroes.forEach((h, i) => { h.visible = prev[i + 1]; });
    if (!inScene) this.scene.remove(o.g);
  }
  /** The packs on each side, built (and their shaders compiled) while nothing happens. */
  setNeighbors(prev: PackDef, next: PackDef) {
    this.nb = { prev, next };
    const idle = (window as Window & { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200));
    idle(() => { for (const d of [next, prev]) { const o = this.build(d); this.prepare(o); } });
  }

  setPack(def: PackDef, dir = 0) {
    const o = this.build(def);
    if (o === this.cur) return;
    const sp = this.spacing();
    // the new pack starts where it is (the neighbour the finger was pulling in) or just off-screen
    const fromPeek = this.peek === o && !!o.g.parent;
    const startX = fromPeek ? o.g.position.x : dir * sp;
    if (this.cur) {
      const old = this.cur;
      old.leaving = { t: 0, from: old.g.position.x, to: -(dir || 1) * sp * 1.1 };
      this.leavers = this.leavers.filter((x) => x !== old && x !== o); this.leavers.push(old);
    }
    this.leavers = this.leavers.filter((x) => x !== o);
    if (this.peek && this.peek !== o && !this.leavers.includes(this.peek)) this.scene.remove(this.peek.g);
    this.peek = null;
    o.leaving = null; o.enter = dir === 0 ? { t: 0, dir: 0 } : null;
    if (!o.g.parent) this.scene.add(o.g);
    this.prepare(o);
    this.cur = o; this.resetPack(o);
    this.slide = startX; o.g.position.x = startX;
    (this.dust.material as THREE.PointsMaterial).color = new THREE.Color(def.palette.ink);
    this.kick();
  }
  private resetPack(o: Built, keepPose = false) {
    this.tear = 0; this.torn = 0; this.emergeT = -1; this.autoT = null; this.roomy = false; this.fit();
    o.pivot.position.set(0, TEAR + L / 2, 0); o.pivot.rotation.set(0, 0, 0); o.strip.visible = true; o.cards.visible = false;
    if (!keepPose || !o.g.visible) { o.g.position.set(0, 0, 0); o.g.rotation.set(0, 0, 0); o.g.scale.setScalar(1); }
    o.g.visible = true;
    o.mats.forEach((m) => fade(m, 1)); o.alpha = 1;
    o.cards.position.set(0, 0, 0); o.cards.rotation.set(0, 0, 0);
    o.cards.children.forEach((m, i) => { m.position.set(0, -0.2, 0.012 - i * 0.006); m.rotation.set(0, 0, 0); });
    this.deform(o, 0); this.lastTear = 0;
    if (!keepPose) this.yaw = 0;
  }
  /** Switches between turntable and opening; pose and camera glide there instead of jumping. */
  setMode(m: 'idle' | 'open') {
    const wasHidden = this.cur ? !this.cur.g.visible : false;
    this.mode = m; this.fit();
    if (this.cur) {
      this.resetPack(this.cur, true);
      if (m === 'open') this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)); // shortest way back to the front
      if (m === 'idle' && wasHidden) this.cur.enter = { t: 0, dir: 0 };
    }
    this.kick();
  }

  private bindPointer() {
    const c = this.canvas;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', (e) => {
      this.drag = { x: e.clientX, y: e.clientY, lx: e.clientX, moved: 0, startTear: this.tear, t: performance.now(), s0: this.slide };
      this.vel = [{ x: e.clientX, t: performance.now() }];
      c.setPointerCapture(e.pointerId); this.kick();
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.drag) {
        if (this.mode === 'idle' && e.pointerType === 'mouse') { const b = c.getBoundingClientRect(); this.hover = { x: (e.clientX - b.left) / b.width - 0.5, y: (e.clientY - b.top) / b.height - 0.5 }; this.kick(); }
        return;
      }
      const dx = e.clientX - this.drag.lx; this.drag.lx = e.clientX; this.drag.moved += Math.abs(dx) + Math.abs(e.movementY || 0);
      const now = performance.now(); this.vel.push({ x: e.clientX, t: now }); while (this.vel.length > 2 && now - this.vel[0].t > 90) this.vel.shift();
      if (this.mode === 'idle') {
        // the pack follows the finger 1:1 (carousel); the next one slides in from the side
        const worldPerPx = (2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.position.z * this.camera.aspect) / Math.max(1, c.clientWidth);
        this.slide = this.drag.s0 + (e.clientX - this.drag.x) * worldPerPx;
        this.pitch = clamp((e.clientY - this.drag.y) * 0.003, -0.25, 0.25);
      } else if (this.torn === 0 && !this.autoT) {
        const p = clamp(this.drag.startTear + Math.abs(e.clientX - this.drag.x) / (c.clientWidth * 0.5), 0, 1);
        if (p > this.tear) { this.tear = p; this.emit('tearing', p); }
        if (this.tear >= 1) this.finishTear();
      }
      this.kick();
    });
    const up = (e: PointerEvent) => {
      if (!this.drag) return;
      const { moved } = this.drag; this.drag = null; this.pitch = 0;
      const v0 = this.vel[0], v = v0 ? (e.clientX - v0.x) / Math.max(16, performance.now() - v0.t) : 0; // px per ms
      if (moved < 8 && e.type === 'pointerup') this.emit('tap');
      else if (this.mode === 'idle') {
        const sp = this.spacing();
        const dir = Math.abs(v) > 0.3 ? (v < 0 ? 1 : -1) : Math.abs(this.slide) > sp * 0.18 ? (this.slide < 0 ? 1 : -1) : 0;
        if (dir && e.type === 'pointerup') this.emit('swipe', dir); // otherwise the spring brings it back to the centre
      }
      this.kick();
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => { this.hover = null; });
  }

  /** Opens the pack without a gesture (button / keyboard). */
  autoTear() { if (this.torn || this.autoT) return; this.autoT = { t: 0, from: this.tear }; this.kick(); }
  private finishTear() { if (this.torn) return; this.tear = 1; this.torn = 0.0001; this.emit('torn'); navigator.vibrate?.(18); }
  emerge(): Promise<void> {
    return new Promise((res) => { this.emergeT = 0; this.emergeRes = res; this.roomy = true; this.fit(); if (this.cur) this.cur.cards.visible = true; this.kick(); });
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

  /** Shows the neighbour the finger is pulling in (left: next pack, right: previous one). */
  private updatePeek(lean: number, sp: number, t: number, float: number) {
    const want = this.mode === 'idle' && Math.abs(lean) > 0.004 ? (lean < 0 ? this.nb.next : this.nb.prev) : undefined;
    const side = lean < 0 ? 1 : -1;
    const pk = want ? this.build(want) : null;
    if (this.peek && this.peek !== pk && this.peek !== this.cur && !this.leavers.includes(this.peek)) this.scene.remove(this.peek.g);
    if (!pk || pk === this.cur) { this.peek = null; return; }
    if (this.peek !== pk) { this.resetPack(pk); this.peek = pk; this.prepare(pk); if (!pk.g.parent) this.scene.add(pk.g); pk.leaving = null; this.leavers = this.leavers.filter((x) => x !== pk); }
    const x = this.slide + side * sp;
    pk.g.position.set(x, Math.sin(t * 1.3 + 1) * 0.06 * float, 0);
    pk.g.rotation.set(0, -(x / sp) * 0.55, 0);
    pk.g.scale.setScalar(1 - Math.min(0.18, Math.abs(x / sp) * 0.18));
  }

  private loop = (now: number) => {
    this.raf = 0;
    if (!this.host || !this.onScreen || document.hidden || this.paused) return;
    // phones, pack just floating: 30 images per second are plenty and leave the rest of the app smooth
    if (this.coarse && this.mode === 'idle' && !this.drag && this.slide === 0 && !this.peek && !this.leavers.length && !this.cur?.enter && !this.cur?.fade && (this.skip = !this.skip)) {
      this.raf = requestAnimationFrame(this.loop); return;
    }
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    const t = (now - this.t0) / 1000;
    const float = this.reduced ? 0 : 1;
    const k = 1 - Math.exp(-dt * 7);
    this.camera.position.z += (this.camTarget - this.camera.position.z) * k;
    const o = this.cur;
    if (o) {
      // carousel spring: back to the centre whenever the finger is not holding the pack
      if (!this.drag || this.mode !== 'idle') this.slide += (0 - this.slide) * (1 - Math.exp(-dt * 11));
      if (Math.abs(this.slide) < 1e-4) this.slide = 0;
      const sp = this.spacing();
      const lean = this.slide / sp;
      o.g.position.x = this.slide;
      const sc = 1 - Math.min(0.18, Math.abs(lean) * 0.18);
      if (o.enter) { o.enter.t += dt * 2.6; o.g.scale.setScalar(sc * (0.7 + 0.3 * ease(o.enter.t))); if (o.enter.t >= 1) o.enter = null; }
      else o.g.scale.setScalar(sc);
      this.updatePeek(lean, sp, t, float);
      if (this.mode === 'idle') {
        this.yaw += (0 - this.yaw) * k;
        const hy = this.hover ? this.hover.x * 0.5 : 0, hp = this.hover ? this.hover.y * 0.3 : 0;
        o.g.rotation.y = this.yaw - lean * 0.55 + Math.sin(t * 0.7) * 0.18 * float + hy;
        o.g.rotation.x = this.pitch + Math.sin(t * 0.9) * 0.05 * float + hp;
        o.g.rotation.z = Math.sin(t * 0.6) * 0.04 * float;
        if (!o.enter) o.g.position.y = Math.sin(t * 1.3) * 0.06 * float;
      } else {
        this.yaw += (0 - this.yaw) * k;
        const ty = this.yaw + Math.sin(t * 0.8) * 0.06 * (1 - this.tear) * float;
        o.g.rotation.y += (ty - o.g.rotation.y) * k * 1.5;
        o.g.rotation.x += (-0.05 + Math.sin(t) * 0.02 * float - o.g.rotation.x) * k;
        o.g.rotation.z += (0 - o.g.rotation.z) * k;
        if (this.emergeT < 0) o.g.position.y += (0 - o.g.position.y) * k;
        if (this.autoT) {
          this.autoT.t += dt * 1.5; this.tear = this.autoT.from + (1 - this.autoT.from) * ease(this.autoT.t); this.emit('tearing', this.tear);
          if (this.autoT.t >= 1) { this.autoT = null; this.finishTear(); }
        }
        if (this.torn < 0.2 && this.tear !== this.lastTear) { this.deform(o, this.tear); this.lastTear = this.tear; }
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
          // the cards slide out, fan around the pack catching the light, then gather toward the viewer
          this.emergeT = Math.min(1, this.emergeT + dt * 0.8); const e = this.emergeT;
          const rise = ease(e / 0.32), fan = sm((e - 0.24) / 0.3) * (1 - sm((e - 0.62) / 0.3)), come = sm((e - 0.6) / 0.4);
          const n = o.cards.children.length;
          // every card stays parallel to the others (they only turn in their own plane) and keeps
          // its place in the stack (first card in front), so they can never cut through each other
          o.cards.children.forEach((m, i) => {
            const th = (i - (n - 1) / 2) * 0.3;
            m.position.x = Math.sin(th) * 0.95 * fan;
            m.position.y = -0.2 + rise * 0.95 + (Math.cos(th) - 1) * 0.55 * fan - come * 0.75 + Math.sin(t * 2 + i) * 0.02 * fan;
            m.position.z = 0.012 - i * (0.006 + 0.03 * fan) + fan * 0.3 + come * 1.15;
            m.rotation.z = -th * 0.85 * fan;
            m.rotation.x = 0; m.rotation.y = 0;
            m.renderOrder = 10 + (n - i);
          });
          o.cards.rotation.y = Math.sin(t * 1.3) * 0.22 * fan;
          o.cards.rotation.x = -0.12 * fan;
          o.g.position.y = -come * 1.6 - fan * 0.15;
          o.cards.position.y = come * 1.6 + fan * 0.15;
          o.alpha = 1 - sm((e - 0.3) / 0.35);
          [o.mats[0], o.mats[1], o.mats[4]].forEach((m) => fade(m, o.alpha));
          if (e >= 1 && this.emergeRes) { o.g.visible = false; const r = this.emergeRes; this.emergeRes = null; r(); }
        }
      }
      if (this.mode === 'idle' && o.urls.length > 1 && !o.busy && !o.fade && performance.now() - o.lastSwap > PHOTO_EVERY) void this.showNext(o);
      this.shadow.position.x = o.g.position.x;
      (this.shadow.material as THREE.MeshBasicMaterial).opacity = this.mode === 'idle' ? 0.9 - o.g.position.y * 2 : 0.5;
      this.shadow.scale.x = 1 - Math.abs(Math.sin(o.g.rotation.y)) * 0.5;
    }
    for (const b of [o, ...this.leavers]) {
      if (!b) continue;
      const inc = b.heroes[1 - b.shown], out = b.heroes[b.shown];
      if (b.fade) {
        b.fade.t = Math.min(1, b.fade.t + dt * 2.4);
        (inc.material as HeroMat).opacity = ease(b.fade.t) * b.alpha;
        if (b.hasPhoto) (out.material as HeroMat).opacity = b.alpha;
        if (b.fade.t >= 1) { out.visible = false; b.shown = 1 - b.shown; b.hasPhoto = true; b.fade = null; }
      } else if (b.hasPhoto) (out.material as HeroMat).opacity = b.alpha;
    }
    for (const lv of this.leavers) {
      const L0 = lv.leaving!; L0.t += dt * 3.2; const e = ease(L0.t);
      lv.g.position.x = L0.from + (L0.to - L0.from) * e; lv.g.scale.setScalar(0.85 - 0.15 * e); lv.g.rotation.y = -(lv.g.position.x / this.spacing()) * 0.55;
      if (L0.t >= 1) { if (lv !== this.cur && lv !== this.peek) this.scene.remove(lv.g); lv.leaving = null; }
    }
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
