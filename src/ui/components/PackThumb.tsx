import { useEffect, useState } from 'preact/hooks';
import type { PackDef } from '../../domain/types';
import { PACK_REFERENCES } from '../../domain/references';
import { pictureUrls } from '../../wiki/api';

/**
 * The real booster, as a still picture: the same front the 3D pack uses (drawn once per kind,
 * shrunk, kept in memory) with one of its reference photos in the window. Used in the shop.
 */
const made = new Map<string, Promise<string>>();
const ART_KEY = 'lexika:art:v2';

function loadImg(src: string) {
  return new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = ko; i.src = src; });
}
async function photoFor(kind: string): Promise<string | undefined> {
  try { const c = JSON.parse(localStorage.getItem(ART_KEY) ?? '{}')[kind] as string[] | undefined; if (c?.length) return c[0]; } catch { /* ignore */ }
  const refs = PACK_REFERENCES[kind];
  if (!refs?.length) return undefined;
  const urls = await pictureUrls(refs.slice(0, 3), 500).catch(() => [] as string[]);
  return urls[0];
}

/** One pack at a time, between frames: the shop never freezes while its pictures are drawn. */
let queue: Promise<unknown> = Promise.resolve();
const nextIdle = () => new Promise<void>((r) => {
  const ric = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (ric) ric(() => r(), { timeout: 300 }); else setTimeout(r, 16);
});

async function render(def: PackDef): Promise<string> {
  const [{ drawFront, photoCanvas, packStyle, HERO, TX, TY }] = await Promise.all([import('../opening/packArt'), document.fonts?.ready]);
  // drawn straight at thumbnail size (the pack art is scaled, not shrunk afterwards): 1/16 of the pixels
  const W = 256, Hh = 400, k = W / TX;
  const c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const g = c.getContext('2d')!;
  g.scale(k, Hh / TY);
  drawFront(g, def, 174, 77, TY - 77);
  const src = await photoFor(def.kind);
  if (src) {
    try {
      const img = await loadImg(src);
      g.drawImage(photoCanvas(img, packStyle(def.kind).shape, 0.4), HERO.x, HERO.y, HERO.w, HERO.h);
    } catch { /* the emblem stays in the window */ }
  }
  const sh = g.createLinearGradient(0, 0, TX, TY);
  sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,255,255,.22)'); sh.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.fillRect(0, 0, TX, TY);
  // encoded off the main thread
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.86));
  return blob ? URL.createObjectURL(blob) : '';
}
const queued = (def: PackDef) => { const p = queue.then(nextIdle).then(() => render(def)); queue = p.catch(() => {}); return p; };

/** Starts drawing a pack picture ahead of time (e.g. while the player tears the pack open). */
export function warmPackThumb(def: PackDef) { if (!made.has(def.kind)) made.set(def.kind, queued(def)); }

export function PackThumb({ def }: { def: PackDef }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let p = made.get(def.kind);
    if (!p) { p = queued(def); made.set(def.kind, p); }
    let live = true;
    void p.then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
  }, [def.kind]);
  return (
    <div class="pack-thumb" style={{ '--a': def.palette.a, '--b': def.palette.b }}>
      {url && <img src={url} alt={`Booster ${def.name}`} draggable={false} />}
    </div>
  );
}
