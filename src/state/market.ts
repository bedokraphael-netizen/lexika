/**
 * Solo marketplace: NPC auctions and NPC buyers. Coins bid are held in escrow and refunded the
 * moment another bidder takes the lead, so the player can never lose coins without getting a card.
 */
import type { Rarity } from '../domain/types';
import { getCard, pin } from '../wiki/cache';
import { takeCard, fillPools } from '../wiki/pools';
import { notify, save, update, type Save } from './store';

export const MARKET_VALUE = [20, 60, 200, 800, 3200, 12000] as const;
export const FEE = 0.05;
const NPC = ['Encyclo_Pat', 'Margaux.lit', 'Hypatie42', 'Le_Savant', 'Zoé_Archive', 'Diderot75', 'Mona_Liza', 'Ptolémée', 'Clio_Muse', 'Alexandrie', 'Marco_Polo', 'Ada_Lovelace', 'Atlas_Jr', 'Voltaire_fan', 'Curie_us'];
const TARGET = 10;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

export function avgPrice(r: Rarity) { return MARKET_VALUE[r]; }
export function minBid(price: number, bids: number) { return bids === 0 ? price : Math.ceil(price * 1.08) + 1; }

function marketRarity(): Rarity {
  const x = Math.random();
  return (x < 0.3 ? 1 : x < 0.62 ? 2 : x < 0.86 ? 3 : x < 0.97 ? 4 : 5) as Rarity;
}

/** Resolves finished auctions/listings, lets NPCs bid, and tops the board up. */
export function tickMarket(now = Date.now()) {
  const s0 = save.value;
  const due = s0.market.auctions.some((a) => a.endsAt <= now || (a.leader === 'me' && Math.random() < 0.12 && a.price < a.cap))
    || s0.market.listings.some((l) => l.endsAt <= now) || s0.market.auctions.length < TARGET;
  if (!due) return;
  const fresh: number[] = [];
  update((s) => {
    for (const a of s.market.auctions) {
      if (a.endsAt <= now) {
        if (a.leader === 'me') {
          const o = s.col[a.cardId];
          s.col[a.cardId] = o ? { ...o, n: o.n + 1 } : { n: 1, shiny: 0, firstAt: now, locked: false, fav: false, folder: '' };
          s.st.won++;
          notify(s, `Enchère remportée : ${getCard(a.cardId)?.title ?? 'une carte'} pour ${a.price.toLocaleString('fr-FR')} WikiPièces`);
          record(s, a.cardId, a.price);
        }
        continue;
      }
      if (a.leader === 'me' && a.price < a.cap && Math.random() < 0.12) {
        s.coins += a.myBid;
        notify(s, `Surenchère sur ${getCard(a.cardId)?.title ?? 'une carte'} : tes ${a.myBid.toLocaleString('fr-FR')} WikiPièces te sont rendues`);
        a.myBid = 0;
        a.price = Math.min(a.cap, Math.ceil(a.price * rnd(1.08, 1.2)));
        a.bids++;
        a.leader = pick(NPC);
        a.endsAt = Math.max(a.endsAt, now + 60_000);
      }
    }
    s.market.auctions = s.market.auctions.filter((a) => a.endsAt > now);

    for (const l of s.market.listings) {
      if (l.endsAt > now) continue;
      const c = getCard(l.cardId);
      const ratio = c ? l.price / MARKET_VALUE[c.rarity] : 9;
      if (Math.random() < Math.max(0, Math.min(1, 1.6 - ratio))) {
        const net = Math.floor(l.price * (1 - FEE));
        s.coins += net; s.st.sold++;
        notify(s, `Vendu : ${c?.title ?? 'une carte'} pour ${l.price.toLocaleString('fr-FR')} (${net.toLocaleString('fr-FR')} après commission)`);
        record(s, l.cardId, l.price);
      } else {
        const o = s.col[l.cardId];
        s.col[l.cardId] = o ? { ...o, n: o.n + 1, shiny: o.shiny + (l.shiny ? 1 : 0) } : { n: 1, shiny: l.shiny ? 1 : 0, firstAt: now, locked: false, fav: false, folder: '' };
        notify(s, `Invendu : ${c?.title ?? 'une carte'} revient dans ta collection`);
      }
    }
    s.market.listings = s.market.listings.filter((l) => l.endsAt > now);

    while (s.market.auctions.length < TARGET) {
      const card = takeCard(marketRarity());
      if (!card) break;
      const v = MARKET_VALUE[card.rarity];
      const bids = Math.random() < 0.5 ? 0 : Math.floor(rnd(1, 6));
      s.market.auctions.push({
        key: `a${++s.market.seq}`, cardId: card.id, seller: pick(NPC),
        price: Math.ceil(v * rnd(0.45, 0.9) * (1 + bids * 0.06)), bids, leader: bids ? pick(NPC) : '',
        endsAt: now + rnd(4, 150) * 60_000, myBid: 0, cap: Math.ceil(v * rnd(1.1, 1.8)),
      });
      fresh.push(card.id);
    }
  });
  if (fresh.length) { pin(fresh); void fillPools(); }
}

function record(s: Save, id: number, price: number) {
  const list = s.market.sales[id] ?? [];
  s.market.sales[id] = [price, ...list].slice(0, 5);
}

export function placeBid(key: string, amount: number): string | null {
  const a = save.value.market.auctions.find((x) => x.key === key);
  if (!a || a.endsAt <= Date.now()) return 'Cette enchère est terminée';
  if (a.leader === 'me') return 'Tu as déjà la meilleure offre';
  const min = minBid(a.price, a.bids);
  if (amount < min) return `Offre minimale : ${min.toLocaleString('fr-FR')}`;
  if (save.value.coins < amount) return 'Pas assez de WikiPièces';
  update((s) => {
    const x = s.market.auctions.find((y) => y.key === key)!;
    s.coins -= amount; x.myBid = amount; x.price = amount; x.bids++; x.leader = 'me'; s.st.bids++;
    x.endsAt = Math.max(x.endsAt, Date.now() + 45_000);
  });
  return null;
}

export function listCard(id: number, price: number): string | null {
  const o = save.value.col[id];
  if (!o) return 'Carte introuvable';
  if (o.locked) return 'Cette carte est verrouillée';
  if (price < 1) return 'Prix invalide';
  update((s) => {
    const x = s.col[id];
    const shiny = x.shiny > 0 && x.shiny >= x.n;
    x.n--; if (shiny) x.shiny--;
    x.shiny = Math.min(x.shiny, x.n);
    if (x.n <= 0) { delete s.col[id]; s.vitrine = s.vitrine.filter((v) => v !== id); }
    s.market.listings.push({ key: `l${++s.market.seq}`, cardId: id, shiny, price, endsAt: Date.now() + 20 * 60_000 });
  });
  return null;
}
