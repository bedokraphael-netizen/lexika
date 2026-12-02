import { memo } from 'preact/compat';
import { useEffect, useRef } from 'preact/hooks';

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r: () => number) => (r() + r() + r() + r() - 2) / 2;

/**
 * Painted once per viewport size: a Milky-Way band with dust lanes, coloured nebulae, a few
 * thousand stars of different temperatures and a handful of bright stars with diffraction spikes.
 * Motion is a slow CSS drift of the whole canvas plus a few twinkling dots (compositor only).
 */
function paint(c: HTMLCanvasElement) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
  if (!W || !H) return;
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const r = rng(20261202);
  const D = Math.hypot(W, H);
  g.fillStyle = '#03040b'; g.fillRect(0, 0, W, H);
  const base = g.createRadialGradient(W * 0.55, H * 0.4, 0, W * 0.5, H * 0.5, D * 0.7);
  base.addColorStop(0, '#0d1033'); base.addColorStop(0.6, '#060821'); base.addColorStop(1, '#020309');
  g.fillStyle = base; g.fillRect(0, 0, W, H);

  // the galactic band runs diagonally across the screen
  const ang = -0.55, cx = W * 0.5, cy = H * 0.5, ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
  const band = (t: number, off: number) => [cx + ux * t * D * 0.6 + nx * off, cy + uy * t * D * 0.6 + ny * off] as const;
  g.globalCompositeOperation = 'lighter';
  const blob = (x: number, y: number, rad: number, col: string, a: number) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, col.replace('A', String(a))); gr.addColorStop(1, col.replace('A', '0'));
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  };
  for (let i = 0; i < 70; i++) {
    const [x, y] = band((r() - 0.5) * 2, gauss(r) * D * 0.06);
    blob(x, y, D * (0.05 + r() * 0.09), i % 3 ? 'rgba(150,160,255,A)' : 'rgba(255,200,230,A)', 0.05 + r() * 0.05);
  }
  // core glow
  { const [x, y] = band(0.12, 0); blob(x, y, D * 0.22, 'rgba(255,214,170,A)', 0.12); blob(x, y, D * 0.1, 'rgba(255,236,210,A)', 0.12); }
  // nebulae
  const neb = [[0.82, 0.16, 'rgba(255,80,190,A)'], [0.12, 0.82, 'rgba(60,170,255,A)'], [0.2, 0.18, 'rgba(140,90,255,A)'], [0.9, 0.78, 'rgba(70,230,210,A)']] as const;
  for (const [fx, fy, col] of neb) for (let k = 0; k < 18; k++) blob(W * fx + gauss(r) * D * 0.1, H * fy + gauss(r) * D * 0.08, D * (0.04 + r() * 0.1), col, 0.025 + r() * 0.035);

  // dust lanes darken the band
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 55; i++) {
    const [x, y] = band((r() - 0.5) * 1.8, gauss(r) * D * 0.025);
    const rad = D * (0.015 + r() * 0.04);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(2,3,10,.35)'); gr.addColorStop(1, 'rgba(2,3,10,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // stars: more of them inside the band, colours from blue-white to amber
  g.globalCompositeOperation = 'lighter';
  const COL = ['#ffffff', '#cfe0ff', '#aecbff', '#fff1d6', '#ffd9a8'];
  const n = Math.round((W * H) / (1400 * dpr));
  for (let i = 0; i < n; i++) {
    let x: number, y: number;
    if (r() < 0.55) { [x, y] = band((r() - 0.5) * 2.2, gauss(r) * D * 0.09); } else { x = r() * W; y = r() * H; }
    const m = Math.pow(r(), 3.2);
    g.globalAlpha = 0.25 + m * 0.75; g.fillStyle = COL[Math.floor(r() * COL.length)];
    g.beginPath(); g.arc(x, y, (0.35 + m * 1.3) * dpr, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < Math.max(6, Math.round((W * H) / (90000 * dpr * dpr))); i++) {
    const x = r() * W, y = r() * H, s = (6 + r() * 14) * dpr;
    blob(x, y, s * 2.2, 'rgba(190,210,255,A)', 0.35);
    g.strokeStyle = 'rgba(220,230,255,.55)'; g.lineWidth = 0.8 * dpr;
    g.beginPath(); g.moveTo(x - s * 2, y); g.lineTo(x + s * 2, y); g.moveTo(x, y - s * 2); g.lineTo(x, y + s * 2); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 1.4 * dpr, 0, 7); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

const TWINKLES = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 37.7) % 100}%`, top: `${(i * 61.3 + 7) % 100}%`, d: `${2.4 + (i % 5) * 0.9}s`, dl: `${(i % 7) * 0.6}s`,
}));

export const Galaxy = memo(function Galaxy() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    let t = 0;
    let lastW = 0, lastH = 0;
    const redraw = () => {
      // only repaint when the size really changes (mobile toolbars resize the viewport constantly)
      if (Math.abs(c.clientWidth - lastW) < 80 && Math.abs(c.clientHeight - lastH) < 160 && lastW) return;
      lastW = c.clientWidth; lastH = c.clientHeight; paint(c);
    };
    const idle = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(redraw, { timeout: 250 }); else setTimeout(redraw, 0);
    const onResize = () => { clearTimeout(t); t = window.setTimeout(redraw, 250); };
    addEventListener('resize', onResize);
    return () => { removeEventListener('resize', onResize); clearTimeout(t); };
  }, []);
  return (
    <div class="galaxy" aria-hidden="true">
      <canvas ref={ref} />
      {TWINKLES.map((s) => <i class="tw" style={{ left: s.left, top: s.top, '--d': s.d, '--dl': s.dl }} />)}
    </div>
  );
});
