/**
 * One requestAnimationFrame loop drives every tilting card. Each card is a critically damped
 * spring toward the pointer; the loop only writes CSS custom properties (transform + gradients,
 * all compositor-friendly) and goes to sleep as soon as every spring is at rest.
 */
export interface TiltOptions { max?: number; idle?: boolean; scale?: number }

interface Spring { rest?: boolean; el: HTMLElement; x: number; y: number; vx: number; vy: number; tx: number; ty: number; g: number; vg: number; tg: number; max: number; idle: boolean; t0: number }

const springs = new Set<Spring>();
let gyroOn = false;
let raf = 0;
let last = 0;
const reduced = () => document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;

function step(now: number) {
  const dt = Math.min(0.033, (now - (last || now)) / 1000);
  last = now;
  let awake = false;
  for (const s of springs) {
    if (s.idle && s.tg === 0 && !gyroOn) {
      const t = (now - s.t0) / 1000;
      s.tx = Math.sin(t * 0.7) * 0.35;
      s.ty = Math.cos(t * 0.55) * 0.25;
    }
    const k = 120, c = 2 * Math.sqrt(k) * 0.82;
    s.vx += ((s.tx - s.x) * k - s.vx * c) * dt; s.x += s.vx * dt;
    s.vy += ((s.ty - s.y) * k - s.vy * c) * dt; s.y += s.vy * dt;
    const tg = s.tg || (gyroOn ? 0.6 : 0);
    s.vg += ((tg - s.g) * k - s.vg * c) * dt; s.g += s.vg * dt;
    const moving = s.idle || Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(tg - s.g) > 0.001 || Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vg) > 0.001;
    if (!moving) {
      if (s.rest) continue; // already written at rest: touch nothing, no style recalc
      s.x = s.tx; s.y = s.ty; s.g = tg; s.rest = true;
    } else { s.rest = false; awake = true; }
    const st = s.el.style;
    st.setProperty('--rx', `${(-s.y * s.max).toFixed(2)}deg`);
    st.setProperty('--ry', `${(s.x * s.max).toFixed(2)}deg`);
    const px = 50 + s.x * 50, py = 50 + s.y * 50;
    st.setProperty('--mx', `${px.toFixed(1)}%`);
    st.setProperty('--my', `${py.toFixed(1)}%`);
    st.setProperty('--px', px.toFixed(1));
    st.setProperty('--py', py.toFixed(1));
    st.setProperty('--fr', `${Math.round(Math.max(0, Math.min(100, px)) / 12.5) * 12.5}%`); // 3D badge sprite frame (9 angles)
    st.setProperty('--hyp', Math.min(1, Math.hypot(s.x, s.y)).toFixed(3));
    st.setProperty('--gl', Math.max(0, Math.min(1, s.g)).toFixed(3));
  }
  raf = awake ? requestAnimationFrame(step) : 0;
  if (!awake) last = 0;
}
const wake = () => { if (!raf) raf = requestAnimationFrame(step); };

/** Makes `el` follow the pointer in 3D. Returns a cleanup function. */
export function attachTilt(el: HTMLElement, opts: TiltOptions = {}): () => void {
  const s: Spring = { el, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, g: 0, vg: 0, tg: 0, max: opts.max ?? 14, idle: !!opts.idle && !reduced(), t0: performance.now() };
  if (reduced()) s.max = 0;
  springs.add(s);
  let rect: DOMRect | null = null; // measured when the finger/pointer arrives, not on every move
  const move = (e: PointerEvent) => {
    const b = (rect ??= el.getBoundingClientRect());
    s.tx = Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width) * 2 - 1));
    s.ty = Math.max(-1, Math.min(1, ((e.clientY - b.top) / b.height) * 2 - 1));
    s.tg = 1;
    wake();
  };
  const leave = () => { s.tx = 0; s.ty = 0; s.tg = 0; rect = null; wake(); };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerdown', (e) => { rect = null; move(e); });
  el.addEventListener('pointerleave', leave);
  el.addEventListener('pointercancel', leave);
  const up = (e: PointerEvent) => { if (e.pointerType !== 'mouse') { leave(); enableGyro(); } };
  el.addEventListener('pointerup', up);
  wake();
  return () => {
    springs.delete(s);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerdown', move);
    el.removeEventListener('pointerleave', leave);
    el.removeEventListener('pointercancel', leave);
    el.removeEventListener('pointerup', up);
  };
}

/** Device orientation drives the same springs on phones (when the browser allows it). */
export function nudgeAll(x: number, y: number) {
  for (const s of springs) { if (s.tg === 0) { s.tx = x; s.ty = y; } }
  wake();
}

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));
let asked = false;
/**
 * Phones: tilting the phone tilts the cards (light, reflections and 3D badges follow). iOS only
 * allows it after a tap, so it is requested the first time the player touches a card.
 */
export function enableGyro() {
  if (asked || typeof DeviceOrientationEvent === 'undefined' || !matchMedia('(pointer: coarse)').matches || reduced()) return;
  asked = true;
  const start = () => {
    let b0: number | null = null, g0: number | null = null, lastT = 0;
    addEventListener('deviceorientation', (e) => {
      if (e.beta == null || e.gamma == null) return;
      const now = performance.now(); if (now - lastT < 14) return; lastT = now;
      b0 ??= e.beta; g0 ??= e.gamma;
      b0 += (e.beta - b0) * 0.02; g0 += (e.gamma - g0) * 0.02; // the rest pose slowly follows how the phone is held
      gyroOn = true;
      nudgeAll(clamp1((e.gamma - g0) / 18), clamp1((e.beta - b0) / 18));
    }, { passive: true });
  };
  const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
  if (typeof ask === 'function') ask.call(DeviceOrientationEvent).then((r) => { if (r === 'granted') start(); }).catch(() => {});
  else start();
}
