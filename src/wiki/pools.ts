/**
 * Draw pools: candidate cards bucketed by rarity, filled in the background so that opening a
 * booster never waits on the network. Low tiers come from random articles, high tiers from the
 * monthly most-read lists, and every card's tier is decided by its real 60-day page views.
 */
import type { CardData, Rarity } from '../domain/types';
import { getCardsByTitles, portalCards, randomCards, topTitles, topTitlesOfDay } from './api';
import { themeById } from '../domain/themes';
import { putCards } from './cache';
import { isSensitive } from './text';

const TARGET = [40, 30, 20, 14, 10, 6];
const pools: CardData[][] = [[], [], [], [], [], []];
const seen = new Set<number>();
let topQueue: string[] = [];
let midQueue: string[] = [];
let monthsLoaded = 0;
let daysLoaded = 0;
const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let filling: Promise<void> | null = null;

const usable = (c: CardData) => !!c.image && !isSensitive(c.title, c.label, c.extract) && c.extract.length > 40;
function add(cards: CardData[], into: CardData[][] = pools) {
  const ok = cards.filter((c) => !seen.has(c.id) && usable(c));
  ok.forEach((c) => { seen.add(c.id); into[c.rarity].push(c); });
  putCards(ok);
}

async function loadTopMonth() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1 - monthsLoaded * 2);
  monthsLoaded++;
  topQueue.push(...shuffle(await topTitles(d.getFullYear(), d.getMonth() + 1)));
}
/** Ranks 300–1000 of a random past day: mostly Rare and Super rare articles. */
async function loadMidDay() {
  const d = new Date(); d.setDate(d.getDate() - 3 - Math.floor(Math.random() * 700));
  daysLoaded++;
  midQueue.push(...shuffle(await topTitlesOfDay(d, 300, 1000)));
}

const hungry = () => pools.some((p, r) => p.length < TARGET[r]);

async function fillOnce() {
  const jobs: Promise<unknown>[] = [];
  if (pools[0].length < TARGET[0] || pools[1].length < TARGET[1]) jobs.push(randomCards().then(add).catch(() => {}));
  if (pools[2].length < TARGET[2] || pools[3].length < TARGET[3]) {
    if (midQueue.length < 20 && daysLoaded < 30) await loadMidDay().catch(() => {});
    const batch = midQueue.splice(0, 40);
    if (batch.length) jobs.push(getCardsByTitles(batch).then(add).catch(() => {}));
  }
  if (pools[4].length < TARGET[4] || pools[5].length < TARGET[5]) {
    if (topQueue.length < 20 && monthsLoaded < 12) await loadTopMonth().catch(() => {});
    const batch = topQueue.splice(0, 40);
    if (batch.length) jobs.push(getCardsByTitles(batch).then(add).catch(() => {}));
  }
  await Promise.all(jobs);
}

/** Tops up the pools; concurrent callers share the same run. */
export function fillPools(rounds = 3): Promise<void> {
  if (filling) return filling;
  filling = (async () => {
    try {
      for (let i = 0; i < rounds && hungry(); i++) await fillOnce();
    } finally {
      filling = null;
    }
  })();
  return filling;
}

export function poolSizes() { return pools.map((p) => p.length); }
export const poolsReady = () => pools[0].length + pools[1].length >= 8;

/** Takes one card of the wanted rarity, or the closest tier below that has stock. */
export function takeCard(r: Rarity, rand: () => number = Math.random): CardData | null {
  for (let t = r; t >= 0; t--) {
    const p = pools[t];
    if (p.length) return p.splice(Math.floor(rand() * p.length), 1)[0];
  }
  for (let t = r + 1; t < 6; t++) if (pools[t].length) return pools[t].splice(0, 1)[0];
  return null;
}

/** Test hook: seed pools without network. */
export function __seed(cards: CardData[]) { add(cards); }

/** A card of rarity `r` or the closest tier that has one (without drawing it), to illustrate packs. */
export function peek(r: Rarity): CardData | null {
  const order = [r, ...[1, 2, 3, 4, 5].flatMap((d) => [r + d, r - d])].filter((t) => t >= 0 && t <= 5);
  for (const t of order) {
    const p = pools[t].filter((c) => c.imageW >= 300 && c.imageH >= 200);
    if (p.length) return p[Math.floor(Math.random() * p.length)];
  }
  return null;
}
export const poolTotal = () => pools.reduce((a, p) => a + p.length, 0);

/* ---------------- themed pools ---------------- */
const themePools = new Map<string, CardData[][]>();
const themeFilling = new Map<string, Promise<void>>();
const THEME_TARGET = 30;
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const themePool = (id: string) => { let p = themePools.get(id); if (!p) { p = [[], [], [], [], [], []]; themePools.set(id, p); } return p; };
export const themeTotal = (id: string) => themePool(id).reduce((a, p) => a + p.length, 0);

/** Tops up one theme: a random sample (mostly commons) plus a slice of its most famous articles. */
export function fillTheme(id: string, rounds = 2): Promise<void> {
  const running = themeFilling.get(id);
  if (running) return running;
  const theme = themeById(id);
  if (!theme) return Promise.resolve();
  const p = (async () => {
    try {
      for (let i = 0; i < rounds && themeTotal(id) < THEME_TARGET; i++) {
        await Promise.all([
          portalCards(pick(theme.templates), 'random').then((c) => add(c, themePool(id))).catch(() => {}),
          portalCards(pick(theme.templates), 'popular', Math.floor(Math.random() * 60) * 20).then((c) => add(c, themePool(id))).catch(() => {}),
        ]);
      }
    } finally { themeFilling.delete(id); }
  })();
  themeFilling.set(id, p);
  return p;
}

/** Draws from a theme: the wanted tier, else the nearest tier of the same theme. */
export function takeThemeCard(id: string, r: Rarity, rand: () => number = Math.random): CardData | null {
  const pool = themePool(id);
  for (const t of [r, ...[1, 2, 3, 4, 5].flatMap((d) => [r - d, r + d])]) {
    if (t < 0 || t > 5 || !pool[t].length) continue;
    return pool[t].splice(Math.floor(rand() * pool[t].length), 1)[0];
  }
  return null;
}

/** The best-known picture of a theme, to print on its booster. */
export function peekTheme(id: string): CardData | null {
  const pool = themePool(id);
  for (let t = 5; t >= 0; t--) {
    const ok = pool[t].filter((c) => c.imageW >= 300 && c.imageH >= 200);
    if (ok.length) return pick(ok);
  }
  return null;
}

/** Test hook. */
export function __seedTheme(id: string, cards: CardData[]) { add(cards, themePool(id)); }

/** Pictures to feature on a pack: the best-known articles of its pool, varied on every call. */
export function packPhotos(theme: string | undefined, minRarity: Rarity, n = 6): CardData[] {
  const src = theme ? themePool(theme) : pools;
  const out: CardData[] = [];
  for (let t = 5; t >= 0 && out.length < n; t--) {
    if (!theme && t < minRarity && out.length >= 2) break;
    const ok = src[t].filter((c) => c.imageW >= 300 && c.imageH >= 200);
    for (let i = ok.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ok[i], ok[j]] = [ok[j], ok[i]]; }
    out.push(...ok.slice(0, n - out.length));
  }
  return out;
}
