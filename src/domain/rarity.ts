import type { Rarity } from './types';

export const RARITY_NAMES = ['Commune', 'Peu commune', 'Rare', 'Super rare', 'Ultra rare', 'Légendaire'] as const;
export const RARITY_SHORT = ['C', 'PC', 'R', 'SR', 'UR', 'L'] as const;
/** Accent colours used for glows, chips and labels. */
export const RARITY_COLORS = ['#b8c0cc', '#5fd6a4', '#5aa9ff', '#b57bff', '#ff6fb5', '#ffcf5a'] as const;
/** Drop rate per card slot, in percent (sums to 100). */
export const DROP_RATES = [62, 24, 9.5, 3.4, 0.9, 0.2] as const;
/** Lower bound of 60-day page views for each tier. */
export const VIEW_THRESHOLDS = [0, 900, 6000, 30000, 120000, 400000] as const;
/** Coins earned when recycling one copy. */
export const RECYCLE_VALUE = [5, 15, 50, 200, 800, 3000] as const;

export function rarityFromViews(views: number): Rarity {
  for (let r = 5; r > 0; r--) if (views >= VIEW_THRESHOLDS[r]) return r as Rarity;
  return 0;
}

/** Roll a rarity with the official drop rates; `rand` is injectable for tests. */
export function rollRarity(rand: () => number = Math.random): Rarity {
  let x = rand() * 100;
  for (let r = 5; r >= 0; r--) {
    if (x < DROP_RATES[r]) return r as Rarity;
    x -= DROP_RATES[r];
  }
  return 0;
}

/**
 * Battle stats derived from the article: attack grows with readership, defense with the
 * depth of the article (extract length as a proxy), HP with both. Deterministic per card.
 */
export function deriveStats(views: number, extractLength: number, id: number) {
  const v = Math.log10(Math.max(10, views));
  const jitter = ((id * 2654435761) >>> 0) % 17;
  const attack = Math.round(10 + v * 14 + jitter);
  const defense = Math.round(8 + Math.min(1, extractLength / 900) * 60 + ((jitter * 7) % 13));
  const hp = Math.round(40 + v * 18 + (jitter % 9) * 2);
  return { attack, defense, hp };
}

export function formatViews(n: number): string {
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' M';
  if (n >= 1e4) return Math.round(n / 1e3) + ' k';
  return n.toLocaleString('fr-FR');
}
