import { beforeEach, describe, expect, it, vi } from 'vitest';

// a tiny in-memory stand-in for the server functions
const server = { deliveries: [] as Record<string, unknown>[], fail: '' as string, calls: [] as string[] };
vi.mock('../src/social/config', () => ({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_KEY: 'k' }));
vi.mock('@supabase/supabase-js', () => {
  const q = (data: unknown) => { const o: Record<string, unknown> = {}; for (const m of ['select', 'eq', 'or', 'order', 'limit', 'in', 'update']) o[m] = () => o; o.then = (r: (v: unknown) => void) => r({ data, error: null }); return o; };
  return {
    createClient: () => ({
      auth: { getSession: async () => ({ data: { session: { user: {} } } }), signInAnonymously: async () => ({ error: null }) },
      from: () => q([]),
      rpc: async (fn: string) => {
        server.calls.push(fn);
        if (server.fail && fn === server.fail) return { data: null, error: { message: 'Refusé' } };
        if (fn === 'ensure_profile') return { data: { id: 'me', name: 'Moi', code: 'ABC234', avatar: null, score: 0, uniques: 0, showcase: [], col: {}, seen_at: new Date().toISOString() }, error: null };
        if (fn === 'claim_deliveries') { const d = server.deliveries; server.deliveries = []; return { data: d, error: null }; }
        if (fn === 'buy_listing') return { data: 300, error: null };
        return { data: 1, error: null };
      },
    }),
  };
});

import { acceptTrade, buyListing, connect, giftCard, refresh, type Trade } from '../src/social/net';
import { giveOne, resetGame, save, update } from '../src/state/store';

beforeEach(async () => {
  localStorage.clear(); resetGame(); server.deliveries = []; server.fail = ''; server.calls = [];
  await connect();
});

describe('social transfers', () => {
  it('a gift leaves the collection, and comes back if the server refuses', async () => {
    update((s) => { giveOne(s, 10, false); giveOne(s, 10, false); });
    expect(await giftCard('friend', 10)).toBeNull();
    expect(save.value.col[10].n).toBe(1);
    server.fail = 'send_gift';
    expect(await giftCard('friend', 10)).toBe('Refusé');
    expect(save.value.col[10].n).toBe(1);
  });
  it('locked cards cannot leave', async () => {
    update((s) => { giveOne(s, 11, false); s.col[11].locked = true; });
    expect(await giftCard('friend', 11)).toMatch(/verrouillée/);
    expect(save.value.col[11].n).toBe(1);
  });
  it('deliveries add cards and coins exactly once', async () => {
    const coins = save.value.coins;
    server.deliveries = [
      { id: 1, from_id: 'f', card_id: 77, shiny: true, coins: 0, reason: 'gift', note: 'yo' },
      { id: 2, from_id: 'f', card_id: 78, shiny: false, coins: 475, reason: 'sale', note: null },
    ];
    await refresh(); await refresh();
    expect(save.value.col[77]).toMatchObject({ n: 1, shiny: 1 });
    expect(save.value.col[78]).toBeUndefined();
    expect(save.value.coins).toBe(coins + 475);
  });
  it('accepting a trade gives away the wanted card; buying costs coins', async () => {
    update((s) => giveOne(s, 5, false));
    const t: Trade = { id: 3, from_id: 'f', to_id: 'me', give_card: 6, give_shiny: false, want_card: 5, status: 'pending', created_at: '', decided_at: null };
    expect(await acceptTrade(t)).toBeNull();
    expect(save.value.col[5]).toBeUndefined();
    const before = save.value.coins;
    expect(await buyListing({ id: 1, seller: 'f', card_id: 9, shiny: false, price: 300, status: 'open', created_at: '' })).toBeNull();
    expect(save.value.coins).toBe(before - 300);
  });
});
