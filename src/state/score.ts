import { getCard } from '../wiki/cache';
import type { Save } from './store';

export const POINTS = [1, 3, 10, 40, 160, 600];
/** Collection score: rarer unique cards weigh more. */
export function scoreOf(s: Save): number {
  let p = 0;
  for (const id of Object.keys(s.col)) { const c = getCard(+id); if (c) p += POINTS[c.rarity]; }
  return p;
}
