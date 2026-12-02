/** Bridges the card cache into the signal world: components read `cacheTick` to re-render on arrivals. */
import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { CardData } from '../domain/types';
import { ensureCards, getCard, onCacheChange } from '../wiki/cache';

export const cacheTick = signal(0);
let frame = 0;
onCacheChange(() => {
  if (frame) return;
  frame = requestAnimationFrame(() => { frame = 0; cacheTick.value++; });
});

/** Subscribes the calling component to cache updates and returns the card if known. */
export function useCard(id: number | undefined): CardData | undefined {
  void cacheTick.value;
  useEffect(() => { if (id != null && !getCard(id)) void ensureCards([id]); }, [id]);
  return id == null ? undefined : getCard(id);
}

export function cardOf(id: number): CardData | undefined {
  void cacheTick.value;
  return getCard(id);
}
