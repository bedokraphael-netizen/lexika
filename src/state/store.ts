/** Game state: one persisted save behind a signal, plus every rule that changes it. */
import { signal, computed } from '@preact/signals';
import type { Auction, Note, OwnedCard, PackDef, PackKind, PulledCard, Rarity } from '../domain/types';
import { RECYCLE_VALUE, rollRarity } from '../domain/rarity';
import { fillPools, fillTheme, takeCard, takeThemeCard } from '../wiki/pools';
import { THEMES } from '../domain/themes';
import { getCard, pin } from '../wiki/cache';

export const RESERVE_MAX = 8;
export const RESERVE_EVERY = 15 * 60 * 1000;
export const FORGE_COST = 10;

export const PACKS: PackDef[] = [
  { kind: 'classique', name: 'Classique', size: 5, price: 0, tagline: '5 cartes · tout Wikipédia', palette: { a: '#3b2a8f', b: '#0f0b2e', ink: '#8fd3ff' } },
  ...THEMES.map((t): PackDef => ({ kind: t.id, theme: t.id, name: t.name, size: 5, price: 0, tagline: `5 cartes · ${t.name}`, palette: t.palette })),
  { kind: 'rare', name: 'Rare', size: 5, price: 300, guarantee: 3, tagline: '5 cartes · une Épique minimum', palette: { a: '#7d2fd0', b: '#1c0b3a', ink: '#ff9be0' } },
  { kind: 'dore', name: 'Doré', size: 6, price: 1500, guarantee: 4, tagline: '6 cartes · une Légendaire minimum', palette: { a: '#c98a12', b: '#2a1703', ink: '#ffe7a3' } },
];

export interface Stats { packs: number; cards: number; byR: number[]; recycled: number; forged: number; shiny: number; bids: number; won: number; sold: number; searches: number; daily: number }
export interface Listing { key: string; cardId: number; shiny: boolean; price: number; endsAt: number }
export interface Save {
  v: 3; name: string; avatar: string; created: number; coins: number;
  reserve: { n: number; at: number };
  col: Record<number, OwnedCard>;
  folders: string[]; vitrine: number[]; vstyle: Record<string, string>;
  st: Stats; missions: Record<string, 1>; milestones: Record<string, 1>; ach: Record<string, number>;
  daily: { day: string; streak: number };
  pity: { sr: number; l: number };
  notes: Note[];
  market: { auctions: Auction[]; listings: Listing[]; seq: number; sales: Record<number, number[]> };
  settings: { reduceMotion: boolean; admin: boolean };
}

const KEY = 'lexika:v3';
const fresh = (): Save => ({
  v: 3, name: '', avatar: '', created: Date.now(), coins: 600,
  reserve: { n: RESERVE_MAX, at: Date.now() },
  col: {}, folders: [], vitrine: [], vstyle: {},
  st: { packs: 0, cards: 0, byR: [0, 0, 0, 0, 0, 0], recycled: 0, forged: 0, shiny: 0, bids: 0, won: 0, sold: 0, searches: 0, daily: 0 },
  missions: {}, milestones: {}, ach: {},
  daily: { day: '', streak: 0 }, pity: { sr: 0, l: 0 }, notes: [],
  market: { auctions: [], listings: [], seq: 0, sales: {} },
  settings: { reduceMotion: false, admin: false },
});

function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw) as Partial<Save>;
      const base = fresh();
      return { ...base, ...j, st: { ...base.st, ...j.st }, reserve: { ...base.reserve, ...j.reserve }, market: { ...base.market, ...j.market }, settings: { ...base.settings, ...j.settings } } as Save;
    }
  } catch { /* corrupted or unavailable storage: start fresh */ }
  return fresh();
}

export const save = signal<Save>(load());
pin(Object.keys(save.value.col).map(Number));

let timer: ReturnType<typeof setTimeout> | undefined;
function persist() {
  clearTimeout(timer);
  timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(save.value)); } catch { /* quota: keep playing in memory */ } }, 300);
}
/** Writes the save to the device right now (used after cards cross between players). */
export function flush() { clearTimeout(timer); try { localStorage.setItem(KEY, JSON.stringify(save.value)); } catch { /* ignore */ } }

/** Takes one copy of a card out of the collection (to give, trade or sell it). */
export function takeOne(s: Save, id: number): { shiny: boolean } | string {
  const x = s.col[id];
  if (!x || x.n <= 0) return 'Tu n’as pas cette carte';
  if (x.locked) return 'Cette carte est verrouillée';
  const shiny = x.shiny > 0 && x.shiny >= x.n;
  x.n--; if (shiny) x.shiny--;
  x.shiny = Math.min(x.shiny, x.n);
  if (x.n <= 0) { delete s.col[id]; s.vitrine = s.vitrine.filter((v) => v !== id); }
  return { shiny };
}
/** Puts one copy of a card into the collection. */
export function giveOne(s: Save, id: number, shiny: boolean) {
  const o = s.col[id];
  s.col[id] = o ? { ...o, n: o.n + 1, shiny: o.shiny + (shiny ? 1 : 0) } : { n: 1, shiny: shiny ? 1 : 0, firstAt: Date.now(), locked: false, fav: false, folder: '' };
}

/** Mutate a draft of the save; subscribers re-render once. */
export function update(fn: (s: Save) => void) {
  const s = structuredClone(save.value);
  fn(s);
  save.value = s;
  persist();
  checkAchievements();
}

export const toastMsg = signal<{ text: string; id: number } | null>(null);
export function toast(text: string) { toastMsg.value = { text, id: Date.now() }; }
export function notify(s: Save, text: string) { s.notes.unshift({ text, at: Date.now(), read: false }); s.notes = s.notes.slice(0, 50); }

export const ownedIds = computed(() => Object.keys(save.value.col).map(Number));
export const unread = computed(() => save.value.notes.filter((n) => !n.read).length);

/* ---------------- booster reserve ---------------- */
export function reserveState(now = Date.now()) {
  const { n, at } = save.value.reserve;
  if (n >= RESERVE_MAX) return { n, nextIn: 0 };
  const gained = Math.floor((now - at) / RESERVE_EVERY);
  const total = Math.min(RESERVE_MAX, n + gained);
  return { n: total, nextIn: total >= RESERVE_MAX ? 0 : RESERVE_EVERY - ((now - at) % RESERVE_EVERY) };
}
/** Adds (or with k < 0, spends) boosters while keeping the recharge timer where it was. */
export function addReserve(s: Save, k: number, now = Date.now()) {
  const st = reserveState(now);
  const elapsed = st.n >= RESERVE_MAX ? 0 : (now - s.reserve.at) % RESERVE_EVERY;
  s.reserve = { n: Math.max(0, st.n + k), at: now - elapsed };
}

/* ---------------- opening ---------------- */
export class OpenError extends Error {}

export const isAdmin = () => save.value.settings.admin;

export function canOpen(kind: PackKind): string | null {
  const p = PACKS.find((x) => x.kind === kind)!;
  if (isAdmin()) return null;
  if (p.price === 0) return reserveState().n > 0 ? null : 'Ta réserve de boosters est vide';
  return save.value.coins >= p.price ? null : `Il te faut ${p.price.toLocaleString('fr-FR')} WikiPièces`;
}

/** Draws a booster from the pools; throws OpenError when the pools are still empty. */
export function openPack(kind: PackKind, rand: () => number = Math.random): PulledCard[] {
  const def = PACKS.find((x) => x.kind === kind)!;
  const err = canOpen(kind);
  if (err) throw new OpenError(err);
  const s0 = save.value;
  const rarities: Rarity[] = Array.from({ length: def.size }, () => rollRarity(rand));
  let guarantee = def.guarantee;
  if (s0.pity.l >= 119) guarantee = 5;
  else if (s0.pity.sr >= 9 && (guarantee ?? 0) < 3) guarantee = 3;
  if (guarantee != null && Math.max(...rarities) < guarantee) rarities[rarities.length - 1] = guarantee as Rarity;
  const take = (r: Rarity) => (def.theme ? takeThemeCard(def.theme, r, rand) : takeCard(r, rand));
  const cards = rarities.map(take).filter((c): c is NonNullable<typeof c> => !!c);
  if (cards.length < def.size) throw new OpenError('Les cartes arrivent de Wikipédia, réessaie dans un instant');
  cards.sort((a, b) => a.rarity - b.rarity);
  const pulled: PulledCard[] = [];
  const admin = isAdmin();
  update((s) => {
    if (!admin) { if (def.price === 0) addReserve(s, -1); else s.coins -= def.price; }
    const best = Math.max(...cards.map((c) => c.rarity));
    s.pity.sr = best >= 3 ? 0 : s.pity.sr + 1;
    s.pity.l = best >= 5 ? 0 : s.pity.l + 1;
    s.st.packs++;
    for (const c of cards) {
      const shiny = c.rarity >= 2 && rand() < 1 / 60;
      const o = s.col[c.id];
      const isNew = !o;
      s.col[c.id] = o ? { ...o, n: o.n + 1, shiny: o.shiny + (shiny ? 1 : 0) } : { n: 1, shiny: shiny ? 1 : 0, firstAt: Date.now(), locked: false, fav: false, folder: '' };
      s.st.cards++; s.st.byR[c.rarity]++; if (shiny) s.st.shiny++;
      pulled.push({ id: c.id, shiny, isNew });
    }
  });
  pin(cards.map((c) => c.id));
  if (def.theme) void fillTheme(def.theme); else void fillPools();
  return pulled;
}

/* ---------------- collection actions ---------------- */
export function recycle(id: number, copies = 1) {
  const o = save.value.col[id]; const c = getCard(id);
  if (!o || !c || o.locked) return 0;
  const k = Math.min(copies, o.n);
  const gain = k * RECYCLE_VALUE[c.rarity];
  update((s) => {
    const x = s.col[id];
    x.n -= k; x.shiny = Math.min(x.shiny, x.n);
    if (x.n <= 0) { delete s.col[id]; s.vitrine = s.vitrine.filter((v) => v !== id); }
    s.coins += gain; s.st.recycled += k;
  });
  return gain;
}

/** Recycles every extra copy of unlocked cards, keeping one of each. */
export function recycleDuplicates(ids?: number[]) {
  let gain = 0, k = 0;
  update((s) => {
    for (const key of ids ?? Object.keys(s.col).map(Number)) {
      const o = s.col[key]; const c = getCard(key);
      if (!o || !c || o.locked || o.n < 2) continue;
      const extra = o.n - 1; gain += extra * RECYCLE_VALUE[c.rarity]; k += extra;
      o.n = 1; o.shiny = Math.min(o.shiny, 1);
    }
    s.coins += gain; s.st.recycled += k;
  });
  return { gain, k };
}

export function setOwned(id: number, patch: Partial<OwnedCard>) { update((s) => { if (s.col[id]) Object.assign(s.col[id], patch); }); }
export function toggleVitrine(id: number) {
  update((s) => { s.vitrine = s.vitrine.includes(id) ? s.vitrine.filter((v) => v !== id) : [...s.vitrine, id].slice(-6); });
}

/** La Forge : 10 unlocked copies of one rarity → one card of the next rarity, guaranteed. */
export function forgeCandidates(r: Rarity): number[] {
  const out: number[] = [];
  for (const [k, o] of Object.entries(save.value.col)) {
    const c = getCard(+k);
    if (!c || c.rarity !== r || o.locked || o.fav || save.value.vitrine.includes(+k)) continue;
    for (let i = 0; i < o.n - 1; i++) out.push(+k);
  }
  return out;
}
export function forge(r: Rarity): PulledCard | null {
  if (r >= 5) return null;
  const pool = forgeCandidates(r);
  if (pool.length < FORGE_COST) return null;
  const card = takeCard((r + 1) as Rarity);
  if (!card) throw new OpenError('Les cartes arrivent de Wikipédia, réessaie dans un instant');
  let result: PulledCard | null = null;
  update((s) => {
    for (const id of pool.slice(0, FORGE_COST)) { const o = s.col[id]; o.n--; o.shiny = Math.min(o.shiny, o.n); }
    const o = s.col[card.id];
    s.col[card.id] = o ? { ...o, n: o.n + 1 } : { n: 1, shiny: 0, firstAt: Date.now(), locked: false, fav: false, folder: '' };
    s.st.forged++;
    result = { id: card.id, shiny: false, isNew: !o };
  });
  pin([card.id]);
  void fillPools();
  return result;
}

/* ---------------- daily free booster (Boutique) ---------------- */
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const dailyAvailable = computed(() => save.value.daily.day !== dayKey());
export function claimDaily(): PackKind | null {
  if (!dailyAvailable.value) return null;
  const y = new Date(); y.setDate(y.getDate() - 1);
  let kind: PackKind = 'classique';
  update((s) => {
    s.daily.streak = s.daily.day === dayKey(y) ? (s.daily.streak % 7) + 1 : 1;
    s.daily.day = dayKey();
    s.st.daily++;
    kind = s.daily.streak === 7 ? 'dore' : s.daily.streak >= 4 ? 'rare' : 'classique';
    if (kind === 'classique') addReserve(s, 1);
    else s.coins += PACKS.find((p) => p.kind === kind)!.price;
  });
  return kind;
}

/* ---------------- missions: welcome week (7 days × 3) ---------------- */
type Probe = (s: Save) => number;
export const MISSIONS: { day: string; list: [string, Probe, number][] }[] = [
  { day: 'Premiers pas', list: [['Ouvre 3 boosters', (s) => s.st.packs, 3], ['Ouvre une carte de Wikipédia', (s) => Object.keys(s.col).length, 1], ['Cherche un article dans l’encyclopédie', (s) => s.st.searches, 1]] },
  { day: 'Le marché', list: [['Ouvre 10 boosters', (s) => s.st.packs, 10], ['Pose une enchère', (s) => s.st.bids, 1], ['Recycle 5 doublons', (s) => s.st.recycled, 5]] },
  { day: 'La collection', list: [['Possède 40 cartes uniques', (s) => Object.keys(s.col).length, 40], ['Range une carte dans un dossier', (s) => Object.values(s.col).filter((o) => o.folder).length, 1], ['Mets une carte en vitrine', (s) => s.vitrine.length, 1]] },
  { day: 'La forge', list: [['Forge une carte', (s) => s.st.forged, 1], ['Obtiens une Rare', (s) => s.st.byR[2] + s.st.byR[3] + s.st.byR[4] + s.st.byR[5], 1], ['Ouvre 20 boosters', (s) => s.st.packs, 20]] },
  { day: 'Les raretés', list: [['Obtiens une Épique', (s) => s.st.byR[3] + s.st.byR[4] + s.st.byR[5], 1], ['Récupère ton booster du jour', (s) => s.st.daily, 1], ['Recycle 30 doublons', (s) => s.st.recycled, 30]] },
  { day: 'Les enchères', list: [['Remporte une enchère', (s) => s.st.won, 1], ['Possède 100 cartes uniques', (s) => Object.keys(s.col).length, 100], ['Ouvre 40 boosters', (s) => s.st.packs, 40]] },
  { day: 'Le grand final', list: [['Obtiens une Légendaire', (s) => s.st.byR[4] + s.st.byR[5], 1], ['Ouvre 60 boosters', (s) => s.st.packs, 60], ['Forge 3 cartes', (s) => s.st.forged, 3]] },
];
export const MILESTONES: [number, string, (s: Save) => void][] = [
  [7, '3 boosters', (s) => { addReserve(s, 3); }],
  [14, '1 000 WikiPièces', (s) => { s.coins += 1000; }],
  [21, 'Un booster Doré', (s) => { s.coins += 1500; }],
];
export const missionDay = computed(() => Math.min(6, Math.floor((Date.now() - save.value.created) / 864e5)));
export const missionsDone = computed(() => Object.keys(save.value.missions).length);
export function claimMission(d: number, i: number) {
  const m = MISSIONS[d]?.list[i]; const key = `${d}-${i}`;
  if (!m || save.value.missions[key] || d > missionDay.value || m[1](save.value) < m[2]) return false;
  update((s) => { s.missions[key] = 1; s.coins += 100; });
  return true;
}
export function claimMilestone(at: number) {
  const ms = MILESTONES.find((m) => m[0] === at);
  if (!ms || save.value.milestones[at] || missionsDone.value < at) return false;
  update((s) => { s.milestones[at] = 1; ms[2](s); });
  return true;
}

/* ---------------- achievements (succès) ---------------- */
export const ACHIEVEMENTS: [string, string, (s: Save) => boolean, number][] = [
  ['first', 'Premier booster', (s) => s.st.packs >= 1, 50],
  ['p50', '50 boosters', (s) => s.st.packs >= 50, 300],
  ['p250', '250 boosters', (s) => s.st.packs >= 250, 1000],
  ['u100', '100 cartes uniques', (s) => Object.keys(s.col).length >= 100, 300],
  ['u500', '500 cartes uniques', (s) => Object.keys(s.col).length >= 500, 1000],
  ['sr', 'Première Épique', (s) => s.st.byR[3] + s.st.byR[4] + s.st.byR[5] > 0, 150],
  ['ur', 'Première Légendaire', (s) => s.st.byR[4] + s.st.byR[5] > 0, 400],
  ['l', 'Première Mythique', (s) => s.st.byR[5] > 0, 1000],
  ['shiny', 'Éclat brillant', (s) => s.st.shiny > 0, 300],
  ['forge', 'Forgeron', (s) => s.st.forged > 0, 150],
  ['rec', 'Recycleur', (s) => s.st.recycled >= 100, 200],
  ['bid', 'Commissaire-priseur', (s) => s.st.won > 0, 200],
  ['vit', 'Galeriste', (s) => s.vitrine.length >= 6, 100],
  ['streak', 'Assidu', (s) => s.daily.streak >= 7, 500],
];
function checkAchievements() {
  const s = save.value; const fresh = ACHIEVEMENTS.filter(([k, , test]) => !s.ach[k] && test(s));
  if (!fresh.length) return;
  const s2 = structuredClone(s);
  for (const [k, name, , reward] of fresh) { s2.ach[k] = Date.now(); s2.coins += reward; notify(s2, `Succès débloqué : ${name} (+${reward} WikiPièces)`); }
  save.value = s2; persist();
  toast(`Succès : ${fresh[0][1]}`);
}

export function setAdmin(on: boolean) { update((s) => { s.settings.admin = on; }); }
export function setName(name: string) { update((s) => { s.name = name; }); }
export function resetGame() { save.value = fresh(); persist(); }
