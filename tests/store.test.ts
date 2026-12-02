import { beforeEach, describe, expect, it } from 'vitest';
import type { CardData, Rarity } from '../src/domain/types';
import { __seed, __seedTheme, poolSizes } from '../src/wiki/pools';
import { getCard } from '../src/wiki/cache';
import {
  ACHIEVEMENTS, FORGE_COST, OpenError, RESERVE_EVERY, RESERVE_MAX, claimDaily, claimMission, forge, forgeCandidates, openPack, recycle,
  recycleDuplicates, reserveState, resetGame, save, setAdmin, update,
} from '../src/state/store';
import { placeBid, tickMarket } from '../src/state/market';

let nextId = 1;
const VIEWS = [10, 1000, 7000, 40000, 150000, 500000];
function card(r: Rarity): CardData {
  const id = nextId++;
  return { id, title: `Article ${id}`, label: 'test', extract: 'Un article de test suffisamment long pour une carte.', image: 'https://upload.wikimedia.org/x/500px-a.jpg', imageW: 500, imageH: 400, views: VIEWS[r], rarity: r, attack: 1, defense: 1, hp: 1, fetchedAt: Date.now() };
}
const seedPools = (per = 40) => __seed(([0, 1, 2, 3, 4, 5] as Rarity[]).flatMap((r) => Array.from({ length: per }, () => card(r))));

beforeEach(() => { localStorage.clear(); resetGame(); });

describe('boosters', () => {
  it('opens a classic booster from the reserve', () => {
    seedPools();
    const got = openPack('classique', () => 0.5);
    expect(got).toHaveLength(5);
    expect(got.every((p) => p.isNew)).toBe(true);
    expect(reserveState().n).toBe(RESERVE_MAX - 1);
    expect(Object.keys(save.value.col)).toHaveLength(5);
    expect(save.value.st.packs).toBe(1);
  });

  it('guarantees a Super rare in a Rare booster and charges its price', () => {
    seedPools();
    update((s) => { ACHIEVEMENTS.forEach(([k]) => { s.ach[k] = 1; }); }); // no reward coins in the way
    const coins = save.value.coins;
    const got = openPack('rare', () => 0.99);
    expect(Math.max(...got.map((p) => getCard(p.id)!.rarity))).toBeGreaterThanOrEqual(3);
    expect(save.value.coins).toBe(coins - 300);
  });

  it('refuses when the reserve is empty or coins are missing', () => {
    seedPools();
    update((s) => { s.reserve = { n: 0, at: Date.now() }; s.coins = 0; });
    expect(() => openPack('classique')).toThrow(OpenError);
    expect(() => openPack('dore')).toThrow(OpenError);
  });

  it('recharges one booster every interval, up to the cap', () => {
    const t0 = Date.now();
    update((s) => { s.reserve = { n: 2, at: t0 }; });
    expect(reserveState(t0 + RESERVE_EVERY * 3 + 5).n).toBe(5);
    expect(reserveState(t0 + RESERVE_EVERY * 100).n).toBe(RESERVE_MAX);
  });

  it('pity timer forces a Super rare after a dry streak', () => {
    seedPools();
    update((s) => { s.pity.sr = 9; });
    const got = openPack('classique', () => 0.99);
    expect(Math.max(...got.map((p) => getCard(p.id)!.rarity))).toBeGreaterThanOrEqual(3);
    expect(save.value.pity.sr).toBe(0);
    expect(poolSizes().every((n) => n >= 0)).toBe(true);
  });
});

describe('collection', () => {
  it('recycles copies for coins and keeps locked cards', () => {
    seedPools();
    const [p] = openPack('classique', () => 0.99);
    update((s) => { s.col[p.id].n = 3; });
    const coins = save.value.coins;
    expect(recycle(p.id)).toBe(5);
    expect(save.value.col[p.id].n).toBe(2);
    expect(save.value.coins).toBe(coins + 5);
    update((s) => { s.col[p.id].locked = true; });
    expect(recycle(p.id)).toBe(0);
    expect(recycleDuplicates().k).toBe(0);
  });

  it('forges ten duplicates into a card of the next rarity', () => {
    seedPools();
    const [p] = openPack('classique', () => 0.99); // commons
    update((s) => { s.col[p.id].n = FORGE_COST + 1; });
    expect(forgeCandidates(0).length).toBe(FORGE_COST);
    const r = forge(0)!;
    expect(getCard(r.id)!.rarity).toBe(1);
    expect(save.value.col[p.id].n).toBe(1);
  });
});

describe('daily booster and missions', () => {
  it('builds a streak over consecutive days and blocks a second claim', () => {
    const y = new Date(); y.setDate(y.getDate() - 1);
    update((s) => { s.daily = { day: `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`, streak: 3 }; });
    expect(claimDaily()).toBe('rare');
    expect(save.value.daily.streak).toBe(4);
    expect(claimDaily()).toBeNull();
  });

  it('pays a mission only once it is complete', () => {
    seedPools();
    expect(claimMission(0, 0)).toBe(false);
    for (let i = 0; i < 3; i++) openPack('classique', () => 0.5);
    const coins = save.value.coins;
    expect(claimMission(0, 0)).toBe(true);
    expect(save.value.coins).toBeGreaterThanOrEqual(coins + 100);
    expect(claimMission(0, 0)).toBe(false);
  });
});

describe('market', () => {
  it('holds bids in escrow and gives the card to the winner', () => {
    seedPools();
    tickMarket();
    const a = save.value.market.auctions[0];
    expect(a).toBeTruthy();
    update((s) => { s.coins = 100000; });
    const amount = a.bids ? Math.ceil(a.price * 1.08) + 1 : a.price;
    expect(placeBid(a.key, amount - 1)).not.toBeNull();
    expect(placeBid(a.key, amount)).toBeNull();
    expect(save.value.coins).toBe(100000 - amount);
    update((s) => { const x = s.market.auctions.find((y) => y.key === a.key)!; x.endsAt = Date.now() - 1; x.cap = 0; });
    tickMarket();
    expect(save.value.col[a.cardId]).toBeTruthy();
    expect(save.value.st.won).toBe(1);
  });
});

describe('themed boosters and admin mode', () => {
  it('a themed booster only contains cards of its theme', () => {
    seedPools();
    const sport = ([0, 0, 1, 1, 2, 2, 3] as Rarity[]).map(card);
    __seedTheme('sport', sport);
    const got = openPack('sport', () => 0.5);
    expect(got).toHaveLength(5);
    const ids = new Set(sport.map((c) => c.id));
    expect(got.every((p) => ids.has(p.id))).toBe(true);
    expect(reserveState().n).toBe(RESERVE_MAX - 1);
  });

  it('admin mode opens any booster for free, without limit', () => {
    seedPools(80);
    setAdmin(true);
    update((s) => { s.reserve = { n: 0, at: Date.now() }; s.coins = 0; });
    for (let i = 0; i < 6; i++) openPack(i % 2 ? 'dore' : 'classique', () => 0.5);
    expect(save.value.coins).toBeGreaterThanOrEqual(0);
    expect(reserveState().n).toBe(0);
    expect(save.value.st.packs).toBe(6);
  });
});
