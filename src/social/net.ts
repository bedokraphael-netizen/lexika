/**
 * Social layer: friends, gifts, trades and player-to-player sales through the shared server.
 * Each player signs in anonymously (no e-mail, no password): the account lives on the phone.
 * Cards and coins that cross between players always travel through the server's "deliveries"
 * mailbox, which hands each of them to its new owner exactly once.
 */
import { signal } from '@preact/signals';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { flush, giveOne, notify, save, takeOne, toast, update } from '../state/store';
import { scoreOf } from '../state/score';
import { ensureCards, getCard, pin } from '../wiki/cache';

export interface Profile { id: string; name: string; code: string; avatar: string | null; score: number; uniques: number; showcase: number[] | { ids: number[]; style: Record<string, string> }; col: Record<string, number>; seen_at: string }
export interface Trade { id: number; from_id: string; to_id: string; give_card: number; give_shiny: boolean; want_card: number; status: 'pending' | 'accepted' | 'declined' | 'cancelled'; created_at: string; decided_at: string | null }
export interface PlayerListing { id: number; seller: string; card_id: number; shiny: boolean; price: number; status: 'open' | 'sold' | 'cancelled'; created_at: string }
interface Delivery { id: number; from_id: string | null; card_id: number | null; shiny: boolean; coins: number; reason: string; note: string | null }

export const socialEnabled = !!(SUPABASE_URL && SUPABASE_KEY);
export const online = signal<'off' | 'connecting' | 'on' | 'error'>('off');
export const me = signal<Profile | null>(null);
export const friends = signal<Profile[]>([]);
export const trades = signal<Trade[]>([]);
export const playerListings = signal<PlayerListing[]>([]);
export const sellers = signal<Record<string, Pick<Profile, 'id' | 'name' | 'avatar'>>>({});

let client: SupabaseClient | null = null;
async function sb(): Promise<SupabaseClient> {
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'lexika:auth' } });
  }
  return client;
}
const msg = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return /fetch|network|Failed/i.test(m) ? 'Pas de connexion internet' : m;
};
async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await (await sb()).rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** A friend's showcase cards (older profiles stored a bare list). */
export function showcaseIds(p: Pick<Profile, 'showcase'>): number[] {
  const v = p.showcase as unknown;
  return Array.isArray(v) ? v : Array.isArray((v as { ids?: unknown })?.ids) ? (v as { ids: number[] }).ids : [];
}
export function showcaseStyle(p: Pick<Profile, 'showcase'>): unknown {
  const v = p.showcase as unknown;
  return v && !Array.isArray(v) ? (v as { style?: unknown }).style : undefined;
}

/** Polling returns the same data most of the time: only a real change re-renders the screens. */
function setIfChanged<T>(sig: { value: T }, next: T) { if (JSON.stringify(sig.value) !== JSON.stringify(next)) sig.value = next; }

/* ---------------- connection + sync loop ---------------- */
let loop: ReturnType<typeof setInterval> | undefined;
let connecting: Promise<void> | null = null;
export function connect(): Promise<void> {
  if (!socialEnabled) return Promise.resolve();
  if (online.value === 'on') return Promise.resolve();
  connecting ??= (async () => {
    online.value = 'connecting';
    try {
      const c = await sb();
      const { data } = await c.auth.getSession();
      if (!data.session) { const r = await c.auth.signInAnonymously(); if (r.error) throw r.error; }
      me.value = await rpc<Profile>('ensure_profile', { p_name: save.value.name || 'Joueur' });
      online.value = 'on';
      await Promise.all([pushProfile(true), refresh()]);
      clearInterval(loop);
      loop = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 15000);
      void acceptInviteFromLink();
    } catch (e) {
      console.warn('social', e);
      online.value = 'error';
    } finally { connecting = null; }
  })();
  return connecting;
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && online.value === 'on') void refresh(); });
  addEventListener('online', () => { if (online.value !== 'on') void connect(); });
}

let refreshing = false;
export async function refresh() {
  if (online.value !== 'on' || refreshing) return;
  refreshing = true;
  try {
    const c = await sb();
    const uid = me.value!.id;
    const [del, fr, tr, li] = await Promise.all([
      rpc<Delivery[]>('claim_deliveries'),
      c.from('friends').select('b').eq('a', uid),
      c.from('trades').select('*').or(`from_id.eq.${uid},to_id.eq.${uid}`).order('created_at', { ascending: false }).limit(60),
      c.from('listings').select('*').eq('status', 'open').order('created_at', { ascending: false }).limit(80),
    ]);
    const ids = (fr.data ?? []).map((r: { b: string }) => r.b);
    const sellerIds = [...new Set((li.data ?? []).map((l: PlayerListing) => l.seller))].filter((s) => s !== uid && !ids.includes(s));
    const [pf, ps] = await Promise.all([
      ids.length ? c.from('profiles').select('*').in('id', ids) : Promise.resolve({ data: [] as Profile[] }),
      sellerIds.length ? c.rpc('seller_cards', { p_ids: sellerIds }) : Promise.resolve({ data: [] as Profile[] }),
    ]);
    setIfChanged(friends, ((pf.data ?? []) as Profile[]).sort((a, b) => b.score - a.score));
    setIfChanged(trades, (tr.data ?? []) as Trade[]);
    setIfChanged(playerListings, (li.data ?? []) as PlayerListing[]);
    const map: Record<string, Pick<Profile, 'id' | 'name' | 'avatar'>> = {};
    for (const p of [...friends.value, ...((ps.data ?? []) as Profile[])]) map[p.id] = { id: p.id, name: p.name, avatar: p.avatar };
    if (me.value) map[me.value.id] = me.value;
    setIfChanged(sellers, map);
    // cards we will show: make sure their data is here
    const show = [...trades.value.flatMap((t) => [t.give_card, t.want_card]), ...playerListings.value.map((l) => l.card_id), ...friends.value.flatMap((f) => showcaseIds(f))];
    pin(show);
    const missing = show.filter((id) => !getCard(id));
    if (missing.length) void ensureCards([...new Set(missing)]);
    if (del.length) {
      const ids = del.map((d) => d.card_id).filter((x): x is number => !!x && !getCard(x));
      if (ids.length) await Promise.race([ensureCards(ids), new Promise((r) => setTimeout(r, 2500))]);
      apply(del);
    }
    void pushProfile();
  } catch (e) {
    console.warn('social refresh', e);
  } finally { refreshing = false; }
}

const who = (id: string | null) => (id && (sellers.value[id]?.name || friends.value.find((f) => f.id === id)?.name)) || 'Un joueur';
function apply(rows: Delivery[]) {
  update((s) => {
    for (const d of rows) {
      const title = d.card_id ? getCard(d.card_id)?.title ?? 'une carte' : '';
      if (d.reason === 'sale') {
        s.coins += d.coins; s.st.sold++;
        notify(s, `${who(d.from_id)} a acheté ${title} : +${d.coins.toLocaleString('fr-FR')} WikiPièces`);
        continue;
      }
      if (d.card_id) giveOne(s, d.card_id, d.shiny);
      if (d.coins) s.coins += d.coins;
      const text = d.reason === 'gift' ? `${who(d.from_id)} t’offre ${title}${d.note ? ` : « ${d.note} »` : ''}`
        : d.reason === 'trade' ? `Échange conclu avec ${who(d.from_id)} : tu reçois ${title}`
        : d.reason === 'trade-back' ? `Échange refusé ou annulé : ${title} revient dans ta collection`
        : d.reason === 'buy' ? `Achat réussi : ${title} rejoint ta collection`
        : `${title} revient dans ta collection`;
      notify(s, text);
    }
  });
  flush();
  const ids = rows.map((d) => d.card_id).filter((x): x is number => !!x);
  pin(ids); void ensureCards(ids);
  const first = rows.find((d) => d.reason === 'gift' || d.reason === 'trade' || d.reason === 'sale');
  if (first) toast(first.reason === 'gift' ? `${who(first.from_id)} t’a offert une carte !` : first.reason === 'sale' ? 'Une de tes cartes a été vendue !' : 'Échange conclu !');
}

/* ---------------- my public profile ---------------- */
let lastPush = '';
let pushTimer: ReturnType<typeof setTimeout> | undefined;
export async function pushProfile(now = false) {
  if (online.value !== 'on' || !me.value) return;
  // the body is built when the timer fires, not on every change of the save (it walks the collection)
  const go = async () => {
    if (online.value !== 'on' || !me.value) return;
    const s = save.value;
    const col: Record<string, number> = {};
    for (const [id, o] of Object.entries(s.col)) col[id] = o.n;
    const body = { name: s.name || me.value.name || 'Joueur', avatar: s.avatar || null, score: scoreOf(s), uniques: Object.keys(s.col).length, showcase: { ids: s.vitrine, style: s.vstyle }, col, seen_at: new Date().toISOString() };
    const sig = JSON.stringify({ ...body, seen_at: '' });
    if (sig === lastPush) return;
    lastPush = sig;
    const { error } = await (await sb()).from('profiles').update(body).eq('id', me.value.id);
    if (error) { lastPush = ''; return; }
    me.value = { ...me.value, ...body };
  };
  clearTimeout(pushTimer);
  if (now) await go(); else pushTimer = setTimeout(() => void go(), 5000);
}
// keep the public profile in step with the collection
save.subscribe(() => { if (online.value === 'on') void pushProfile(); });

/* ---------------- actions ---------------- */
/** Runs a server action after taking a card out locally; puts it back if the server refuses. */
async function withCard(id: number, action: (shiny: boolean) => Promise<unknown>): Promise<string | null> {
  if (online.value !== 'on') return 'Pas connecté au serveur';
  let taken: { shiny: boolean } | string = 'Carte introuvable';
  update((s) => { taken = takeOne(s, id); });
  if (typeof taken === 'string') return taken;
  const shiny = (taken as { shiny: boolean }).shiny;
  flush();
  try { await action(shiny); void refresh(); return null; }
  catch (e) { update((s) => giveOne(s, id, shiny)); flush(); return msg(e); }
}

export async function addFriend(code: string): Promise<string | null> {
  try { const p = await rpc<Profile>('add_friend', { p_code: code }); toast(`${p.name} est maintenant ton ami`); await refresh(); return null; }
  catch (e) { return msg(e); }
}
export async function removeFriend(id: string): Promise<string | null> {
  try { await rpc('remove_friend', { p_id: id }); await refresh(); return null; } catch (e) { return msg(e); }
}
export const giftCard = (to: string, id: number, note?: string) => withCard(id, (shiny) => rpc('send_gift', { p_to: to, p_card: id, p_shiny: shiny, p_note: note ?? null }));
export const proposeTrade = (to: string, give: number, want: number) => withCard(give, (shiny) => rpc('propose_trade', { p_to: to, p_give: give, p_give_shiny: shiny, p_want: want }));
export const sellToPlayers = (id: number, price: number) => withCard(id, (shiny) => rpc('create_listing', { p_card: id, p_shiny: shiny, p_price: Math.floor(price) }));
export const acceptTrade = (t: Trade) => withCard(t.want_card, (shiny) => rpc('accept_trade', { p_id: t.id, p_want_shiny: shiny }));
export async function closeTrade(t: Trade): Promise<string | null> {
  try { await rpc('close_trade', { p_id: t.id }); await refresh(); return null; } catch (e) { return msg(e); }
}
export async function cancelListing(l: PlayerListing): Promise<string | null> {
  try { await rpc('cancel_listing', { p_id: l.id }); await refresh(); return null; } catch (e) { return msg(e); }
}
export async function buyListing(l: PlayerListing): Promise<string | null> {
  if (save.value.coins < l.price) return 'Pas assez de WikiPièces';
  try {
    const price = await rpc<number>('buy_listing', { p_id: l.id });
    update((s) => { s.coins -= price; }); flush();
    await refresh();
    return null;
  } catch (e) { return msg(e); }
}

/* ---------------- invites ---------------- */
export function inviteLink(code: string) {
  return `${location.origin}${location.pathname}?ami=${encodeURIComponent(code)}`;
}
export async function shareInvite() {
  const code = me.value?.code; if (!code) return;
  const url = inviteLink(code);
  const text = `Viens jouer à Lexika avec moi ! Mon code ami : ${code}`;
  try {
    if (navigator.share) { await navigator.share({ title: 'Lexika', text, url }); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`); toast('Lien d’invitation copié');
  } catch { /* cancelled */ }
}
async function acceptInviteFromLink() {
  const p = new URLSearchParams(location.search);
  const code = p.get('ami');
  if (!code) return;
  p.delete('ami');
  history.replaceState(history.state, '', location.pathname + (p.toString() ? `?${p}` : '') + location.hash);
  if (code.toUpperCase() === me.value?.code) return;
  const err = await addFriend(code);
  if (err && !/déjà/.test(err)) toast(err);
}
