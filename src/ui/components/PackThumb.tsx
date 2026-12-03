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

async function render(def: PackDef): Promise<string> {
  const [{ drawFront, photoCanvas, packStyle, HERO, TX, TY }] = await Promise.all([import('../opening/packArt'), document.fonts?.ready]);
  const c = document.createElement('canvas'); c.width = TX; c.height = TY;
  const g = c.getContext('2d')!;
  drawFront(g, def, 174, 77, TY - 77);
  const src = await photoFor(def.kind);
  if (src) {
    try {
      const img = await loadImg(src);
      g.drawImage(photoCanvas(img, packStyle(def.kind).shape, 1), HERO.x, HERO.y, HERO.w, HERO.h);
    } catch { /* the emblem stays in the window */ }
  }
  // foil sheen across the pack
  const sh = g.createLinearGradient(0, 0, TX, TY);
  sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,255,255,.22)'); sh.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.fillRect(0, 0, TX, TY);
  const out = document.createElement('canvas'); out.width = 256; out.height = 400;
  const o = out.getContext('2d')!; o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, 256, 400);
  try { return out.toDataURL('image/webp', 0.86); } catch { return ''; }
}

export function PackThumb({ def }: { def: PackDef }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let p = made.get(def.kind);
    if (!p) { p = render(def); made.set(def.kind, p); }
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
