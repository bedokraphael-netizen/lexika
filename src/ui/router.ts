/** Navigation: one active tab plus a stack of sheets, mirrored into browser history so Back closes sheets. */
import { signal } from '@preact/signals';

export type Tab = 'collection' | 'market' | 'boosters' | 'social' | 'shop';
export type Sheet =
  | { kind: 'card'; id: number; from?: 'pack' | 'search'; rect?: { x: number; y: number; w: number; h: number } }
  | { kind: 'missions' } | { kind: 'profile' } | { kind: 'notes' } | { kind: 'search'; q?: string } | { kind: 'forge' } | { kind: 'friend'; id: string };

const TABS: Tab[] = ['collection', 'market', 'boosters', 'social', 'shop'];
const initial = (location.hash.slice(1) as Tab) || 'boosters';
export const tab = signal<Tab>(TABS.includes(initial) ? initial : 'boosters');
export const sheets = signal<Sheet[]>([]);

export function go(t: Tab) {
  if (tab.value === t) return;
  tab.value = t;
  history.replaceState({ depth: 0 }, '', '#' + t);
}

export function openSheet(s: Sheet) {
  sheets.value = [...sheets.value, s];
  history.pushState({ depth: sheets.value.length }, '', location.hash);
}

/** Closes the top sheet (through history, so the Back button and the close button agree). */
export function closeSheet() {
  if (!sheets.value.length) return;
  history.back();
}

window.addEventListener('popstate', (e) => {
  const depth = (e.state as { depth?: number } | null)?.depth ?? 0;
  if (sheets.value.length > depth) sheets.value = sheets.value.slice(0, depth);
});
history.replaceState({ depth: 0 }, '', '#' + tab.value);
